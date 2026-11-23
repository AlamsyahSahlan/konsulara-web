import "server-only";
import { z } from "zod";

import { getService } from "@/server/platform/services";
import { canTransitionOrder, validateOrder, type OrderStatus } from "@/features/sinara/orders";
import { apiLimiter } from "@/server/http/rate-limit";
import { openPrivateBytes, sealPrivateBytes } from "@/server/platform/crypto-envelope";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { confirmEscrowRelease, escrowFor, openEscrowDispute, resolveEscrowDispute, startEscrowGracePeriod, type EscrowView } from "@/server/platform/escrow";
import { conflict, forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { consultantName, consultantRecipients, consultantSide } from "@/server/platform/chat";
import { getByOwner, sniffDocument } from "@/server/platform/consultants";
import { requireAdminReason, assertAdmin } from "@/server/platform/admin-policy";
import { cancelUnpaidInvoice, createInvoice, expireStale, invoiceFor, refundInvoice, type InvoiceView } from "@/server/platform/invoices";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";

type OrderRow = { id: string; user_id: string; service_id: string; service_title: string | null; consultant_id: string; contact_name: string; notes: string; price_idr: number; status: OrderStatus; created_at: string };

export type OrderDeliverableView = {
  id: string;
  senderRole: "user" | "consultant" | "operator";
  senderName: string;
  note: string;
  filename: string | null;
  mime: string | null;
  sizeBytes: number | null;
  createdAt: string;
};

export type OrderView = {
  id: string; serviceId: string; serviceTitle: string; consultantId: string; consultantName: string; contactName: string; notes: string;
  priceIdr: number; status: OrderStatus; createdAt: string; invoice: InvoiceView | null;
  escrow: EscrowView | null;
  deliverables: OrderDeliverableView[];
};

export const orderCreateSchema = z.strictObject({ serviceId: z.string().min(1).max(80), contactName: z.string().max(100), notes: z.string().max(2000) });
export const orderActionSchema = z.strictObject({
  action: z.enum([
    "accept", "reject", "complete", "cancel",
    "confirm_complete", "dispute", "resolve_dispute_refund", "resolve_dispute_release",
  ]),
  reason: z.string().trim().max(500, "Alasan maksimal 500 karakter.").optional(),
  deliverableNote: z.string().trim().max(1500, "Catatan hasil pekerjaan maksimal 1500 karakter.").optional(),
});

function listDeliverablesFor(order: OrderRow): OrderDeliverableView[] {
  const cName = consultantName(order.consultant_id);
  return rows<{
    id: string; sender_role: "user" | "consultant" | "operator"; note: string;
    filename: string | null; mime: string | null; size_bytes: number | null; created_at: string;
  }>(
    getDb().prepare("SELECT id, sender_role, note, filename, mime, size_bytes, created_at FROM order_deliverables WHERE order_id=? ORDER BY created_at ASC, rowid ASC").all(order.id),
  ).map((item) => ({
    id: item.id,
    senderRole: item.sender_role,
    senderName: item.sender_role === "user" ? order.contact_name : item.sender_role === "operator" ? "Operator Konsulara" : cName,
    note: item.note,
    filename: item.filename,
    mime: item.mime,
    sizeBytes: item.size_bytes,
    createdAt: item.created_at,
  }));
}

function toView(value: OrderRow, viewer?: SessionUser): OrderView {
  const canSeePrivate = viewer ? (value.user_id === viewer.id || Boolean(consultantSide(viewer, value.consultant_id)) || viewer.role === "admin") : false;
  return {
    id: value.id, serviceId: value.service_id, serviceTitle: value.service_title ?? getService(value.service_id, true)?.title ?? "Jasa", consultantId: value.consultant_id,
    consultantName: consultantName(value.consultant_id), contactName: value.contact_name, notes: value.notes,
    priceIdr: value.price_idr, status: value.status, createdAt: value.created_at, invoice: invoiceFor("order", value.id),
    escrow: viewer && canSeePrivate ? escrowFor("order", value.id, viewer) : null,
    deliverables: canSeePrivate ? listDeliverablesFor(value) : [],
  };
}

export function createOrder(user: SessionUser, input: z.infer<typeof orderCreateSchema>, now = new Date()): OrderView {
  if (user.role === "admin") throw forbidden("Akun admin tidak dapat memesan jasa.");
  try { apiLimiter.consume(`order:${user.id}`, 10, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak pemesanan dalam satu jam. Coba lagi nanti.", 600); }
  expireStale(now);
  const problem = validateOrder(input, getService);
  if (problem) throw invalid(problem);
  const id = newId();
  try {
    transaction((db) => {
      const service = getService(input.serviceId);
      if (!service) throw notFound("Jasa yang tersedia");
      if (getByOwner(user.id)?.id === service.consultantId) throw forbidden("Kamu tidak dapat memesan jasamu sendiri.");
      db.prepare("INSERT INTO orders (id,user_id,service_id,service_title,consultant_id,contact_name,notes,price_idr,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'menunggu_pembayaran',?,?)")
        .run(id, user.id, service.id, service.title, service.consultantId, input.contactName.trim(), input.notes.trim(), service.priceIdr, now.toISOString(), now.toISOString());
      createInvoice(db, { userId: user.id, kind: "order", refId: id, amountIdr: service.priceIdr, description: `Jasa: ${service.title}` }, now);
      audit(user.id, "order.create", id, service.id);
    });
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: orders\.user_id/.test(error.message)) throw conflict("Kamu masih punya pesanan berjalan untuk jasa ini. Pantau di Janji Saya.");
    throw error;
  }
  return toView(row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(id))!, user);
}

export function listMine(user: SessionUser): OrderView[] {
  expireStale();
  return rows<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC, rowid DESC").all(user.id)).map((item) => toView(item, user));
}

export function listForOperator(user: SessionUser, consultantId?: string): OrderView[] {
  expireStale();
  if (user.role !== "admin") {
    const own = getByOwner(user.id);
    if (!own) return [];
    consultantId = own.id;
  }
  const list = consultantId
    ? rows<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE consultant_id=? AND status NOT IN ('menunggu_pembayaran','kedaluwarsa') ORDER BY created_at DESC").all(consultantId))
    : rows<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE status NOT IN ('menunggu_pembayaran','kedaluwarsa') ORDER BY created_at DESC").all());
  return list.map((item) => toView(item, user));
}

export function listOrdersForAdmin(user: SessionUser): OrderView[] {
  assertAdmin(user);
  expireStale();
  return rows<OrderRow>(getDb().prepare("SELECT * FROM orders ORDER BY created_at DESC, rowid DESC").all()).map((item) => toView(item, user));
}

export function actOnOrder(user: SessionUser, id: string, input: z.infer<typeof orderActionSchema>): OrderView {
  expireStale();
  const found = row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(id));
  if (!found) throw notFound("Pesanan");
  const isCustomer = found.user_id === user.id;
  const side = consultantSide(user, found.consultant_id);
  const reason = input.reason?.trim() || undefined;

  if (input.action === "confirm_complete") {
    if (!isCustomer) throw forbidden("Hanya pemesan yang dapat mengonfirmasi pelepasan dana.");
    confirmEscrowRelease(user, "order", id);
    return toView(row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(id))!, user);
  }
  if (input.action === "dispute") {
    if (!isCustomer) throw forbidden("Hanya pemesan yang dapat mengajukan komplain pesanan.");
    openEscrowDispute(user, "order", id, reason ?? "");
    return toView(row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(id))!, user);
  }
  if (input.action === "resolve_dispute_refund" || input.action === "resolve_dispute_release") {
    resolveEscrowDispute(
      user,
      "order",
      id,
      input.action === "resolve_dispute_refund" ? "refund" : "release",
      reason ?? "",
      (db, userId, note) => {
        if (found.status !== "dibatalkan") db.prepare("UPDATE orders SET status='dibatalkan', updated_at=? WHERE id=?").run(nowIso(), id);
        refundInvoice(db, "order", id, userId, note);
      },
    );
    return toView(row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(id))!, user);
  }

  const target: Record<"accept" | "reject" | "complete" | "cancel", OrderStatus> = {
    accept: "diproses",
    reject: "ditolak",
    complete: "selesai",
    cancel: "dibatalkan",
  };
  const to = target[input.action];
  if (input.action === "cancel" ? !(isCustomer || side || user.role === "admin") : !side) throw forbidden("Tindakan ini tidak tersedia untukmu.");
  if (user.role === "admin" && input.action === "cancel") requireAdminReason(reason);
  if (!canTransitionOrder(found.status, to)) throw conflict(`Pesanan berstatus "${found.status}" tidak dapat diubah dengan tindakan ini.`);
  if ((input.action === "reject" || (input.action === "cancel" && !isCustomer)) && !reason) throw invalid("Tulis alasan singkat agar pihak lain mengerti.");
  const deliverableNote = input.deliverableNote?.trim() || undefined;
  const cancellationActor = user.role === "admin" ? "Admin Konsulara" : "Konsultan";
  transaction((db) => {
    if (row<{ status: OrderStatus }>(db.prepare("SELECT status FROM orders WHERE id=?").get(id))?.status !== found.status) throw conflict("Status pesanan baru saja berubah. Muat ulang sebelum mencoba lagi.");
    db.prepare("UPDATE orders SET status=?, updated_at=? WHERE id=?").run(to, nowIso(), id);
    audit(user.id, `order.${input.action}`, id, reason ?? deliverableNote?.slice(0, 120));
    if (input.action === "complete") {
      if (deliverableNote && side) {
        db.prepare("INSERT INTO order_deliverables (id,order_id,sender_user_id,sender_role,note,created_at) VALUES (?,?,?,?,?,?)")
          .run(newId(), id, user.id, side, deliverableNote, nowIso());
      }
      startEscrowGracePeriod(db, "order", id);
    }
    if (input.action === "reject") refundInvoice(db, "order", id, found.user_id, "Konsultan menolak pesanan.");
    if (input.action === "cancel") {
      if (found.status === "menunggu_pembayaran") cancelUnpaidInvoice(db, "order", id);
      else if (!isCustomer || found.status === "menunggu") refundInvoice(db, "order", id, found.user_id, isCustomer ? "Pesanan dibatalkan sebelum diterima." : `${cancellationActor} membatalkan pesanan.`);
    }
  });
  const title = found.service_title ?? getService(found.service_id, true)?.title ?? "Jasa";
  if (!isCustomer) {
    const messages: Record<string, [string, string]> = {
      accept: ["Pesanan jasa diproses", `Pesananmu "${title}" mulai dikerjakan.`],
      reject: ["Pesanan jasa ditolak", `Pesanan "${title}" ditolak. Alasan: ${reason}. Dana dikembalikan (simulasi).`],
      complete: ["Pesanan jasa selesai — periksa hasil & konfirmasi dana", `Pesanan "${title}" ditandai selesai. Periksa hasil pekerjaan konsultan di Janji Saya, lalu konfirmasi selesai atau ajukan komplain dalam 24 jam.`],
      cancel: ["Pesanan jasa dibatalkan", `Pesanan "${title}" dibatalkan oleh ${cancellationActor}. Alasan: ${reason}.${found.status === "menunggu_pembayaran" ? " Invoice belum dibayar dibatalkan." : " Dana dikembalikan (simulasi)."}`],
    };
    notify({ userId: found.user_id, event: `order.${input.action}`, title: messages[input.action][0], body: messages[input.action][1], link: "/janji", whatsapp: true });
  } else if (input.action === "cancel" && found.status !== "menunggu_pembayaran") {
    for (const recipient of consultantRecipients(found.consultant_id)) notify({ userId: recipient, event: "order.cancel", title: "Pesanan jasa dibatalkan", body: `${found.contact_name} membatalkan pesanan "${title}".`, link: "/portal-konsultan" });
  }
  if (input.action === "cancel" && user.role === "admin" && !side) {
    for (const recipient of consultantRecipients(found.consultant_id)) notify({ userId: recipient, event: "order.cancel", title: "Pesanan jasa dibatalkan admin", body: `Admin membatalkan pesanan "${title}". Alasan: ${reason}`, link: "/portal-konsultan" });
  }
  return toView(row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(id))!, user);
}

const MAX_DELIVERABLE_BYTES = 1024 * 1024;

export const orderNoteSchema = z.strictObject({
  note: z.string().trim().min(2, "Pesan minimal 2 karakter.").max(1500, "Pesan maksimal 1500 karakter."),
});

export const orderFileQuerySchema = z.strictObject({
  note: z.string().trim().min(2, "Catatan hasil minimal 2 karakter.").max(500, "Catatan maksimal 500 karakter."),
  filename: z.string().trim().min(1).max(80),
});

function sniffDeliverable(bytes: Uint8Array, declaredType: string): string | null {
  const doc = sniffDocument(bytes);
  if (doc) return doc;
  if (declaredType === "text/csv" && bytes.length > 0 && bytes.length <= MAX_DELIVERABLE_BYTES) {
    return "text/csv; charset=utf-8";
  }
  return null;
}

export function postOrderDeliverable(
  user: SessionUser,
  orderId: string,
  note: string,
  file?: { filename: string; declaredType: string; bytes: Uint8Array },
): OrderDeliverableView {
  const order = row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(orderId));
  if (!order) throw notFound("Pesanan");
  const role: "user" | "consultant" | "operator" | null = order.user_id === user.id ? "user" : consultantSide(user, order.consultant_id);
  if (!role) throw forbidden("Kamu bukan peserta pesanan jasa ini.");
  if (!["menunggu", "diproses", "selesai"].includes(order.status)) {
    throw conflict("Ruang kerja pesanan ini tidak dapat menerima kiriman baru.");
  }
  let mime: string | null = null;
  let safeFilename: string | null = null;
  if (file) {
    if (file.bytes.length === 0 || file.bytes.length > MAX_DELIVERABLE_BYTES) {
      throw invalid(`Lampiran hasil kerja maksimal ${MAX_DELIVERABLE_BYTES / 1024} KB.`);
    }
    mime = sniffDeliverable(file.bytes, file.declaredType);
    if (!mime) throw invalid("Lampiran harus berformat PDF, CSV, PNG, JPEG, atau WebP.");
    safeFilename = file.filename.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80) || "hasil-kerja";
  }
  const sealedFileBytes = file ? sealPrivateBytes(file.bytes) : null;
  const id = `dlv-${newId()}`;
  const stamp = nowIso();
  transaction((db) => {
    db.prepare(
      "INSERT INTO order_deliverables (id,order_id,sender_user_id,sender_role,note,filename,mime,bytes,size_bytes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    ).run(id, orderId, user.id, role, note.trim(), safeFilename, mime, sealedFileBytes, file?.bytes.length ?? null, stamp);
    audit(user.id, "order.deliverable", orderId, safeFilename ?? "catatan");
  });
  const recipients = role === "user" ? consultantRecipients(order.consultant_id) : [order.user_id];
  for (const recipient of recipients) {
    if (recipient === user.id) continue;
    notify({
      userId: recipient,
      event: "order.deliverable",
      title: safeFilename ? "Berkas hasil kerja dikirim" : "Catatan baru pada pesanan jasa",
      body: `${role === "user" ? order.contact_name : consultantName(order.consultant_id)}: ${note.trim().slice(0, 120)}`,
      link: role === "user" ? "/portal-konsultan" : "/janji",
      email: false,
    });
  }
  return listDeliverablesFor(order).find((item) => item.id === id)!;
}

export function downloadOrderDeliverable(
  user: SessionUser,
  orderId: string,
  itemId: string,
): { bytes: Uint8Array; mime: string; filename: string } {
  const order = row<OrderRow>(getDb().prepare("SELECT * FROM orders WHERE id=?").get(orderId));
  if (!order) throw notFound("Pesanan");
  const canRead = order.user_id === user.id || Boolean(consultantSide(user, order.consultant_id)) || user.role === "admin";
  if (!canRead) throw forbidden("Kamu tidak berhak mengunduh berkas pesanan ini.");
  const item = row<{ filename: string | null; mime: string | null; bytes: Uint8Array | null }>(
    getDb().prepare("SELECT filename, mime, bytes FROM order_deliverables WHERE id=? AND order_id=?").get(itemId, orderId),
  );
  if (!item?.bytes || !item.mime) throw notFound("Berkas hasil kerja");
  return { bytes: openPrivateBytes(new Uint8Array(item.bytes)), mime: item.mime, filename: item.filename ?? "hasil-kerja" };
}
