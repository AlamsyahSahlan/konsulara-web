import "server-only";
import { z } from "zod";

import { apiLimiter } from "@/server/http/rate-limit";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { conflict, forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { closeConversation } from "@/server/platform/chat";
import { getByOwner, getRecord } from "@/server/platform/consultants";
import { refundInvoice } from "@/server/platform/invoices";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";
import { adminReasonSchema, assertAdmin } from "@/server/platform/admin-policy";

export const TARGET_TYPES = ["question", "answer", "message", "review", "consultant"] as const;
export type TargetType = (typeof TARGET_TYPES)[number];

export const reportSchema = z.strictObject({
  targetType: z.enum(TARGET_TYPES),
  targetId: z.string().min(1).max(80),
  reason: z.string().trim().min(10, "Jelaskan alasan laporan minimal 10 karakter.").max(500, "Alasan laporan maksimal 500 karakter."),
});

export const reportDecisionSchema = z.strictObject({
  action: z.enum(["hide", "hide_and_suspend", "dismiss"]),
  note: adminReasonSchema,
});

// Pemilik konten yang dilaporkan, sekaligus memastikan targetnya ada.
function ownerOf(type: TargetType, id: string): string | undefined {
  const db = getDb();
  switch (type) {
    case "question": return row<{ user_id: string }>(db.prepare("SELECT user_id FROM questions WHERE id=?").get(id))?.user_id;
    case "answer": return row<{ user_id: string }>(db.prepare("SELECT user_id FROM answers WHERE id=?").get(id))?.user_id;
    case "message": return row<{ sender_user_id: string }>(db.prepare("SELECT sender_user_id FROM messages WHERE id=?").get(Number(id) || -1))?.sender_user_id;
    case "review": return row<{ user_id: string }>(db.prepare("SELECT user_id FROM reviews WHERE id=?").get(id))?.user_id;
    case "consultant": return getRecord(id)?.ownerUserId;
  }
}

function isMessageParticipant(user: SessionUser, messageId: string): boolean {
  const found = row<{ user_id: string; consultant_id: string }>(getDb().prepare(
    "SELECT c.user_id, c.consultant_id FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE m.id=?",
  ).get(Number(messageId) || -1));
  if (!found) return false;
  return found.user_id === user.id || getRecord(found.consultant_id)?.ownerUserId === user.id;
}

export function createReport(user: SessionUser, input: z.infer<typeof reportSchema>): { id: string } {
  try { apiLimiter.consume(`report:${user.id}`, 10, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak laporan dalam satu jam.", 900); }
  if (user.role === "admin") throw forbidden("Admin menindak langsung dari dashboard.");
  const owner = ownerOf(input.targetType, input.targetId);
  if (!owner) throw notFound("Konten yang dilaporkan");
  if (owner === user.id) throw invalid("Kamu tidak dapat melaporkan konten milikmu sendiri.");
  if (input.targetType === "message" && !isMessageParticipant(user, input.targetId)) throw forbidden("Hanya peserta percakapan yang dapat melaporkan pesan.");
  const id = newId();
  try {
    transaction((db) => {
      db.prepare("INSERT INTO reports (id,reporter_user_id,target_type,target_id,reason,created_at) VALUES (?,?,?,?,?,?)").run(id, user.id, input.targetType, input.targetId, input.reason, nowIso());
      audit(user.id, "report.create", `${input.targetType}:${input.targetId}`);
    });
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed/.test(error.message)) throw conflict("Kamu sudah melaporkan konten ini dan laporannya sedang ditinjau.");
    throw error;
  }
  return { id };
}

export type ReportView = {
  id: string; targetType: TargetType; targetId: string; reason: string; status: string; resolution: string | null;
  reporterEmail: string; createdAt: string; resolvedAt: string | null; excerpt: string;
};

function excerptOf(type: TargetType, id: string): string {
  const db = getDb();
  const text = (() => {
    switch (type) {
      case "question": return row<{ title: string }>(db.prepare("SELECT title FROM questions WHERE id=?").get(id))?.title;
      case "answer": return row<{ text: string }>(db.prepare("SELECT text FROM answers WHERE id=?").get(id))?.text;
      case "message": return row<{ text: string }>(db.prepare("SELECT text FROM messages WHERE id=?").get(Number(id) || -1))?.text;
      case "review": return row<{ text: string }>(db.prepare("SELECT text FROM reviews WHERE id=?").get(id))?.text;
      case "consultant": return getRecord(id)?.name;
    }
  })();
  return (text ?? "(konten sudah tidak ada)").slice(0, 200);
}

export function listReports(status?: "open" | "resolved" | "dismissed"): ReportView[] {
  const list = status
    ? getDb().prepare("SELECT r.*, u.email AS reporter_email FROM reports r JOIN users u ON u.id=r.reporter_user_id WHERE r.status=? ORDER BY r.created_at DESC LIMIT 200").all(status)
    : getDb().prepare("SELECT r.*, u.email AS reporter_email FROM reports r JOIN users u ON u.id=r.reporter_user_id ORDER BY r.created_at DESC LIMIT 200").all();
  return rows<{ id: string; target_type: TargetType; target_id: string; reason: string; status: string; resolution: string | null; reporter_email: string; created_at: string; resolved_at: string | null }>(list)
    .map((item) => ({
      id: item.id, targetType: item.target_type, targetId: item.target_id, reason: item.reason, status: item.status, resolution: item.resolution,
      reporterEmail: item.reporter_email, createdAt: item.created_at, resolvedAt: item.resolved_at, excerpt: excerptOf(item.target_type, item.target_id),
    }));
}

function hideTarget(db: ReturnType<typeof getDb>, type: TargetType, id: string, reason: string) {
  switch (type) {
    case "question": db.prepare("UPDATE questions SET hidden=1 WHERE id=?").run(id); break;
    case "answer": db.prepare("UPDATE answers SET hidden=1 WHERE id=?").run(id); break;
    case "message": db.prepare("UPDATE messages SET hidden=1 WHERE id=?").run(Number(id) || -1); break;
    case "review": db.prepare("UPDATE reviews SET hidden=1 WHERE id=?").run(id); break;
    case "consultant": db.prepare("UPDATE consultants SET status='suspended', rejection_reason=?, updated_at=? WHERE id=?").run(reason, nowIso(), id); break;
  }
}

export function suspendUser(db: ReturnType<typeof getDb>, userId: string, refundActiveForRogueConsultant?: string) {
  db.prepare("UPDATE users SET status='suspended' WHERE id=? AND role!='admin'").run(userId);
  db.prepare("DELETE FROM sessions WHERE user_id=? AND user_id IN (SELECT id FROM users WHERE role!='admin')").run(userId);
  if (!refundActiveForRogueConsultant) return;
  const consultant = getByOwner(userId);
  if (!consultant) return;
  const stamp = nowIso();
  db.prepare("UPDATE consultants SET status='suspended', rejection_reason=?, updated_at=? WHERE id=?").run(refundActiveForRogueConsultant, stamp, consultant.id);
  const activeBookings = rows<{ id: string; user_id: string }>(
    db.prepare("SELECT id, user_id FROM bookings WHERE consultant_id=? AND status IN ('menunggu','dikonfirmasi')").all(consultant.id),
  );
  for (const item of activeBookings) {
    db.prepare("UPDATE bookings SET status='dibatalkan', updated_at=? WHERE id=?").run(stamp, item.id);
    closeConversation(db, item.id);
    refundInvoice(db, "booking", item.id, item.user_id, `Konsultan ditangguhkan karena pelanggaran: ${refundActiveForRogueConsultant}`);
  }
  const activeOrders = rows<{ id: string; user_id: string }>(
    db.prepare("SELECT id, user_id FROM orders WHERE consultant_id=? AND status IN ('menunggu','diproses')").all(consultant.id),
  );
  for (const item of activeOrders) {
    db.prepare("UPDATE orders SET status='dibatalkan', updated_at=? WHERE id=?").run(stamp, item.id);
    refundInvoice(db, "order", item.id, item.user_id, `Konsultan ditangguhkan karena pelanggaran: ${refundActiveForRogueConsultant}`);
  }
  const disputedHolds = rows<{ kind: "booking" | "order"; ref_id: string; user_id: string }>(
    db.prepare("SELECT kind, ref_id, user_id FROM escrow_holds WHERE consultant_id=? AND status IN ('sengketa','masa_sanggah')").all(consultant.id),
  );
  for (const hold of disputedHolds) {
    refundInvoice(db, hold.kind, hold.ref_id, hold.user_id, `Konsultan ditangguhkan karena pelanggaran: ${refundActiveForRogueConsultant}`);
  }
}

export function decideReport(admin: SessionUser, id: string, input: z.infer<typeof reportDecisionSchema>): ReportView {
  assertAdmin(admin);
  const report = row<{ id: string; reporter_user_id: string; target_type: TargetType; target_id: string; status: string }>(getDb().prepare("SELECT id, reporter_user_id, target_type, target_id, status FROM reports WHERE id=?").get(id));
  if (!report) throw notFound("Laporan");
  if (report.status !== "open") throw conflict("Laporan ini sudah ditangani.");
  const owner = ownerOf(report.target_type, report.target_id);
  transaction((db) => {
    if (input.action !== "dismiss" && !owner) throw notFound("Konten yang dilaporkan");
    if (input.action !== "dismiss") hideTarget(db, report.target_type, report.target_id, input.note);
    if (input.action === "hide_and_suspend" && owner) suspendUser(db, owner, input.note);
    db.prepare("UPDATE reports SET status=?, resolution=?, resolved_by=?, resolved_at=? WHERE id=?")
      .run(input.action === "dismiss" ? "dismissed" : "resolved", input.note, admin.id, nowIso(), id);
    audit(admin.id, `report.${input.action}`, `${report.target_type}:${report.target_id}`, input.note);
  });
  notify({
    userId: report.reporter_user_id, event: "report.handled", title: "Laporanmu sudah ditinjau",
    body: input.action === "dismiss" ? "Tim kami menilai konten tersebut tidak melanggar aturan." : "Terima kasih, konten tersebut sudah ditindak.", link: "/akun", email: false,
  });
  return listReports().find((item) => item.id === id)!;
}
