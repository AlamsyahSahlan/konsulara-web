import "server-only";
import { requireAdminReason, assertAdmin } from "@/server/platform/admin-policy";
import { z } from "zod";

import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";
import { ACTIVE_STATUSES, canTransition, formatDateLabel, isSlotTaken, parseSlot, validateDraft, type BookingDraft, type BookingStatus, type SlotRef } from "@/features/sinara/booking";
import { CHANNEL_LABEL, findConsultant, SESSION_DURATION_MINUTES, type Channel } from "@/features/sinara/consultants";
import { apiLimiter } from "@/server/http/rate-limit";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { confirmEscrowRelease, escrowFor, openEscrowDispute, resolveEscrowDispute, startEscrowGracePeriod, type EscrowView } from "@/server/platform/escrow";
import { conflict, forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { closeConversation, consultantName, consultantRecipients, consultantSide, openConversation } from "@/server/platform/chat";
import { createInvoice, expireStale, cancelUnpaidInvoice, invoiceFor, refundInvoice, type InvoiceView } from "@/server/platform/invoices";
import { getByOwner, getRecord, resolveBookable } from "@/server/platform/consultants";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";

type BookingRow = {
  id: string; user_id: string; consultant_id: string; category_id: string | null; contact_name: string; topic: string; channel: Channel;
  date: string; time: string; price_idr: number; status: BookingStatus; created_at: string;
};

type BookingDetailRow = {
  booking_id: string;
  meeting_info: string | null;
  summary_note: string | null;
  proposed_date: string | null;
  proposed_time: string | null;
  reschedule_reason: string | null;
};

export type ProposedScheduleView = {
  date: string;
  time: string;
  reason: string;
};

export type BookingView = {
  id: string; consultantId: string; consultantName: string; consultantTitle: string; consultantReal: boolean; categoryId: CategoryId | null;
  contactName: string; topic: string; channel: Channel; date: string; time: string; priceIdr: number; status: BookingStatus; createdAt: string;
  invoice: InvoiceView | null; conversationId: string | null; canReview: boolean; reviewed: boolean; cancelRefund: "penuh" | "tidak" | null;
  meetingInfo: string | null; summaryNote: string | null; proposedSchedule: ProposedScheduleView | null;
  escrow: EscrowView | null; consultantNoShow: boolean;
};

const CATEGORY_IDS = CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]];

export const bookingCreateSchema = z.strictObject({
  consultantId: z.string().min(1).max(80),
  categoryId: z.enum(CATEGORY_IDS).nullable().optional(),
  contactName: z.string().max(100),
  topic: z.string().max(2000),
  channel: z.enum(["chat", "video", "telepon", "tatap-muka"]),
  date: z.string().max(10),
  time: z.string().max(5),
});

export const bookingActionSchema = z.strictObject({
  action: z.enum([
    "confirm", "reject", "complete", "cancel",
    "propose_reschedule", "accept_reschedule", "decline_reschedule",
    "confirm_complete", "dispute", "resolve_dispute_refund", "resolve_dispute_release",
  ]),
  reason: z.string().trim().max(500, "Alasan maksimal 500 karakter.").optional(),
  meetingInfo: z.string().trim().max(300, "Info pertemuan maksimal 300 karakter.").optional(),
  summaryNote: z.string().trim().max(1500, "Catatan hasil sesi maksimal 1500 karakter.").optional(),
  proposedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal pengganti harus berformat YYYY-MM-DD.").optional(),
  proposedTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam pengganti harus berformat HH:MM.").optional(),
});

function describe(consultantId: string): { name: string; title: string; real: boolean } {
  const demo = findConsultant(consultantId);
  if (demo) return { name: demo.name, title: demo.title, real: false };
  const record = getRecord(consultantId);
  return { name: record?.name ?? "Konsultan", title: record?.title ?? "", real: true };
}

function consultantMessageCount(bookingId: string): number {
  const found = row<{ n: number }>(
    getDb().prepare(
      `SELECT COUNT(*) AS n FROM messages m
       JOIN conversations c ON c.id=m.conversation_id
       WHERE c.booking_id=? AND m.sender_role IN ('consultant','operator')`,
    ).get(bookingId),
  );
  return Number(found?.n ?? 0);
}

function checkConsultantNoShow(booking: BookingRow, detail: BookingDetailRow | undefined, now = new Date()): boolean {
  if (booking.status !== "dikonfirmasi") return false;
  const start = parseSlot(booking.date, booking.time);
  if (!start) return false;
  if (now.getTime() < start.getTime() + 30 * 60000) return false;
  return consultantMessageCount(booking.id) === 0 && !detail?.summary_note;
}

function toView(value: BookingRow, viewer: SessionUser): BookingView {
  const db = getDb();
  const info = describe(value.consultant_id);
  const conversation = row<{ id: string }>(db.prepare("SELECT id FROM conversations WHERE booking_id=?").get(value.id));
  const detail = row<BookingDetailRow>(db.prepare("SELECT * FROM booking_details WHERE booking_id=?").get(value.id));
  const reviewed = Boolean(db.prepare("SELECT 1 FROM reviews WHERE booking_id=?").get(value.id));
  const invoice = invoiceFor("booking", value.id);
  const refundable = invoice?.status === "dibayar";
  const noShow = checkConsultantNoShow(value, detail);
  const canSeePrivate = value.user_id === viewer.id || Boolean(consultantSide(viewer, value.consultant_id)) || viewer.role === "admin";
  return {
    id: value.id, consultantId: value.consultant_id, consultantName: info.name, consultantTitle: info.title, consultantReal: info.real,
    categoryId: (value.category_id as CategoryId | null) ?? null, contactName: value.contact_name, topic: value.topic, channel: value.channel, date: value.date,
    time: value.time, priceIdr: value.price_idr, status: value.status, createdAt: value.created_at, invoice,
    conversationId: conversation && (value.user_id === viewer.id || consultantSide(viewer, value.consultant_id)) ? conversation.id : null,
    canReview: value.user_id === viewer.id && value.status === "selesai" && info.real && !reviewed, reviewed,
    cancelRefund: value.user_id === viewer.id && ["menunggu_pembayaran", "menunggu", "dikonfirmasi"].includes(value.status)
      ? (value.status === "dikonfirmasi" ? (noShow ? "penuh" : "tidak") : refundable ? "penuh" : null) : null,
    meetingInfo: canSeePrivate ? (detail?.meeting_info ?? null) : null,
    summaryNote: canSeePrivate ? (detail?.summary_note ?? null) : null,
    proposedSchedule: detail?.proposed_date && detail?.proposed_time
      ? { date: detail.proposed_date, time: detail.proposed_time, reason: detail.reschedule_reason ?? "" }
      : null,
    escrow: canSeePrivate ? escrowFor("booking", value.id, viewer) : null,
    consultantNoShow: noShow,
  };
}

function activeSlots(consultantId: string): SlotRef[] {
  return rows<{ date: string; time: string; status: BookingStatus }>(getDb().prepare(
    "SELECT date, time, status FROM bookings WHERE consultant_id=? AND status IN ('menunggu_pembayaran','menunggu','dikonfirmasi')",
  ).all(consultantId)).map((item) => ({ consultantId, ...item }));
}

// Slot yang sudah terisi, tanpa data pribadi, untuk ditampilkan di halaman profil.
export function takenSlots(consultantId: string): { date: string; time: string }[] {
  expireStale();
  return activeSlots(consultantId).map(({ date, time }) => ({ date, time }));
}

export function createBooking(user: SessionUser, input: z.infer<typeof bookingCreateSchema>, now = new Date()): BookingView {
  if (user.role === "admin") throw forbidden("Akun admin tidak dapat memesan sesi.");
  try { apiLimiter.consume(`booking:${user.id}`, 10, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak pemesanan dalam satu jam. Coba lagi nanti.", 600); }
  expireStale(now);
  const consultant = resolveBookable(input.consultantId);
  if (!consultant) throw notFound("Konsultan");
  if (getByOwner(user.id)?.id === consultant.id) throw forbidden("Kamu tidak dapat memesan sesi dengan dirimu sendiri.");
  const draft: BookingDraft = { ...input, categoryId: input.categoryId ?? null };
  const problem = validateDraft(draft, activeSlots(consultant.id), now, resolveBookable);
  if (problem) throw invalid(problem);
  const pending = Number((getDb().prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id=? AND status IN ('menunggu','menunggu_pembayaran')").get(user.id) as { n: number }).n);
  if (pending >= 3) throw conflict("Kamu masih punya tiga permintaan janji yang menunggu persetujuan atau belum dibayar. Selesaikan atau batalkan dulu.");
  const id = newId();
  try {
    transaction((db) => {
      if (!resolveBookable(consultant.id)) throw notFound("Konsultan yang tersedia");
      db.prepare("INSERT INTO bookings (id,user_id,consultant_id,category_id,contact_name,topic,channel,date,time,price_idr,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,'menunggu',?,?)")
        .run(id, user.id, consultant.id, draft.categoryId ?? null, input.contactName.trim(), input.topic.trim(), input.channel, input.date, input.time, consultant.priceIdr, now.toISOString(), now.toISOString());
      audit(user.id, "booking.create", id, consultant.id);
    });
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: bookings\.consultant_id/.test(error.message)) throw conflict("Jadwal tersebut baru saja dipesan orang lain. Pilih jadwal lain.");
    throw error;
  }
  const when = `${formatDateLabel(input.date)} pukul ${input.time}`;
  for (const recipient of consultantRecipients(consultant.id)) {
    notify({
      userId: recipient,
      event: "booking.new",
      title: "Permintaan sesi baru menunggu persetujuan",
      body: `${input.contactName.trim()} meminta sesi ${CHANNEL_LABEL[input.channel]} (${SESSION_DURATION_MINUTES} menit) pada ${when}. Klien baru membayar setelah kamu menyetujui.`,
      link: "/portal-konsultan",
      whatsapp: true,
    });
  }
  return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
}

export function listMine(user: SessionUser): BookingView[] {
  expireStale();
  return rows<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE user_id=? ORDER BY created_at DESC, rowid DESC").all(user.id)).map((item) => toView(item, user));
}

export function listBookingsForAdmin(user: SessionUser): BookingView[] {
  assertAdmin(user);
  expireStale();
  return rows<BookingRow>(getDb().prepare("SELECT * FROM bookings ORDER BY created_at DESC, rowid DESC").all()).map((item) => toView(item, user));
}

export function getBooking(user: SessionUser, id: string): BookingView {
  const found = row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id));
  if (!found) throw notFound("Janji");
  if (found.user_id !== user.id && !consultantSide(user, found.consultant_id)) throw forbidden();
  return toView(found, user);
}

// Permintaan masuk untuk konsultan: menampilkan janji yang menunggu persetujuan, menunggu pembayaran, atau sudah berjalan.
export function listForConsultant(user: SessionUser, consultantId?: string): BookingView[] {
  expireStale();
  let ids: string[];
  if (user.role === "admin") ids = consultantId ? [consultantId] : [];
  else { const own = getByOwner(user.id); ids = own ? [own.id] : []; }
  const rowsOut: BookingRow[] = [];
  for (const id of ids) {
    if (user.role === "admin" && !findConsultant(id)) continue;
    rowsOut.push(...rows<BookingRow>(getDb().prepare(
      `SELECT b.* FROM bookings b WHERE b.consultant_id=? AND b.status != 'kedaluwarsa'
       AND NOT (b.status='dibatalkan' AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.kind='booking' AND i.ref_id=b.id))
       ORDER BY b.date, b.time`).all(id)));
  }
  return rowsOut.map((item) => toView(item, user));
}

function upsertBookingDetail(
  db: ReturnType<typeof getDb>,
  bookingId: string,
  patch: Partial<{ meeting_info: string | null; summary_note: string | null; proposed_date: string | null; proposed_time: string | null; reschedule_reason: string | null }>,
) {
  const existing = row<BookingDetailRow>(db.prepare("SELECT * FROM booking_details WHERE booking_id=?").get(bookingId));
  const merged = {
    meeting_info: patch.meeting_info !== undefined ? patch.meeting_info : existing?.meeting_info ?? null,
    summary_note: patch.summary_note !== undefined ? patch.summary_note : existing?.summary_note ?? null,
    proposed_date: patch.proposed_date !== undefined ? patch.proposed_date : existing?.proposed_date ?? null,
    proposed_time: patch.proposed_time !== undefined ? patch.proposed_time : existing?.proposed_time ?? null,
    reschedule_reason: patch.reschedule_reason !== undefined ? patch.reschedule_reason : existing?.reschedule_reason ?? null,
  };
  db.prepare(
    `INSERT INTO booking_details (booking_id,meeting_info,summary_note,proposed_date,proposed_time,reschedule_reason,updated_at)
     VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(booking_id) DO UPDATE SET
       meeting_info=excluded.meeting_info,
       summary_note=excluded.summary_note,
       proposed_date=excluded.proposed_date,
       proposed_time=excluded.proposed_time,
       reschedule_reason=excluded.reschedule_reason,
       updated_at=excluded.updated_at`,
  ).run(bookingId, merged.meeting_info, merged.summary_note, merged.proposed_date, merged.proposed_time, merged.reschedule_reason, nowIso());
}

export function actOnBooking(user: SessionUser, id: string, input: z.infer<typeof bookingActionSchema>): BookingView {
  expireStale();
  const found = row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id));
  if (!found) throw notFound("Janji");
  const isCustomer = found.user_id === user.id;
  const side = consultantSide(user, found.consultant_id);
  const reason = input.reason?.trim() || undefined;
  const consultant = describe(found.consultant_id);

  // Tindakan perlindungan dana (escrow) dan konfirmasi dua arah dari pelanggan atau admin.
  if (input.action === "confirm_complete") {
    if (!isCustomer) throw forbidden("Hanya pemesan yang dapat mengonfirmasi pelepasan dana.");
    confirmEscrowRelease(user, "booking", id);
    return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
  }
  if (input.action === "dispute") {
    if (!isCustomer) throw forbidden("Hanya pemesan yang dapat mengajukan komplain sesi.");
    openEscrowDispute(user, "booking", id, reason ?? "");
    return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
  }
  if (input.action === "resolve_dispute_refund" || input.action === "resolve_dispute_release") {
    resolveEscrowDispute(
      user,
      "booking",
      id,
      input.action === "resolve_dispute_refund" ? "refund" : "release",
      reason ?? "",
      (db, userId, note) => {
        if (found.status !== "dibatalkan") db.prepare("UPDATE bookings SET status='dibatalkan', updated_at=? WHERE id=?").run(nowIso(), id);
        closeConversation(db, id);
        refundInvoice(db, "booking", id, userId, note);
      },
    );
    return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
  }

  // Alur penawaran jadwal pengganti (reschedule) agar konsultan tidak harus menolak total.
  if (input.action === "propose_reschedule") {
    if (!side) throw forbidden("Hanya konsultan yang menangani sesi ini yang dapat mengusulkan jadwal pengganti.");
    if (!["menunggu", "dikonfirmasi"].includes(found.status)) throw conflict("Jadwal pengganti hanya dapat diajukan untuk sesi yang menunggu atau dikonfirmasi.");
    if (!input.proposedDate || !input.proposedTime) throw invalid("Pilih tanggal dan jam pengganti.");
    if (!reason || reason.length < 5) throw invalid("Tulis alasan perubahan jadwal minimal 5 karakter.");
    const start = parseSlot(input.proposedDate, input.proposedTime);
    if (!start || start.getTime() <= Date.now()) throw invalid("Jadwal pengganti harus berada di waktu mendatang.");
    const others = activeSlots(found.consultant_id).filter((slot) => !(slot.date === found.date && slot.time === found.time));
    if (isSlotTaken(others, found.consultant_id, input.proposedDate, input.proposedTime)) {
      throw conflict("Jadwal pengganti tersebut sudah terisi. Pilih jam lain.");
    }
    transaction((db) => {
      upsertBookingDetail(db, id, { proposed_date: input.proposedDate!, proposed_time: input.proposedTime!, reschedule_reason: reason });
      audit(user.id, "booking.propose_reschedule", id, `${input.proposedDate} ${input.proposedTime}`);
    });
    notify({
      userId: found.user_id,
      event: "booking.reschedule_proposed",
      title: "Konsultan mengusulkan jadwal baru",
      body: `${consultant.name} mengusulkan pindah jadwal ke ${formatDateLabel(input.proposedDate)} pukul ${input.proposedTime}. Alasan: ${reason}. ${found.status === "menunggu" ? "Setujui untuk lanjut ke pembayaran, atau tolak untuk membatalkan." : "Setujui atau tolak untuk pengembalian dana penuh."}`,
      link: "/janji",
      whatsapp: true,
    });
    return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
  }

  if (input.action === "accept_reschedule" || input.action === "decline_reschedule") {
    if (!isCustomer) throw forbidden("Hanya pemesan sesi yang dapat menanggapi usulan jadwal baru.");
    const detail = row<BookingDetailRow>(getDb().prepare("SELECT * FROM booking_details WHERE booking_id=?").get(id));
    if (!detail?.proposed_date || !detail?.proposed_time) throw conflict("Tidak ada usulan jadwal baru pada janji ini.");
    if (!["menunggu", "dikonfirmasi"].includes(found.status)) throw conflict("Janji ini sudah tidak aktif.");
    if (input.action === "accept_reschedule") {
      const others = activeSlots(found.consultant_id).filter((slot) => !(slot.date === found.date && slot.time === found.time));
      if (isSlotTaken(others, found.consultant_id, detail.proposed_date, detail.proposed_time)) {
        throw conflict("Jadwal pengganti tersebut baru saja terisi. Minta jadwal lain atau batalkan.");
      }
      const nextStatus: BookingStatus = found.status === "menunggu" ? "menunggu_pembayaran" : "dikonfirmasi";
      let createdInvoiceId: string | null = null;
      transaction((db) => {
        db.prepare("UPDATE bookings SET date=?, time=?, status=?, updated_at=? WHERE id=?")
          .run(detail.proposed_date, detail.proposed_time, nextStatus, nowIso(), id);
        upsertBookingDetail(db, id, { proposed_date: null, proposed_time: null, reschedule_reason: null });
        if (nextStatus === "menunggu_pembayaran") {
          const inv = createInvoice(db, {
            userId: found.user_id, kind: "booking", refId: id, amountIdr: found.price_idr,
            description: `Konsultasi ${CHANNEL_LABEL[found.channel]} (${SESSION_DURATION_MINUTES} menit) dengan ${consultant.name}, ${formatDateLabel(detail.proposed_date!)} pukul ${detail.proposed_time!}`,
            maxExpiresAt: parseSlot(detail.proposed_date!, detail.proposed_time!)?.toISOString() ?? null,
          });
          createdInvoiceId = inv.id;
        } else {
          openConversation(db, found);
        }
        audit(user.id, "booking.accept_reschedule", id, `${detail.proposed_date} ${detail.proposed_time}`);
      });
      if (createdInvoiceId) {
        notify({
          userId: found.user_id,
          event: "booking.invoice_ready",
          title: "Jadwal baru disetujui — silakan bayar dalam 1 jam",
          body: `Tagihan konsultasi dengan ${consultant.name} untuk ${formatDateLabel(detail.proposed_date)} pukul ${detail.proposed_time} sudah siap dibayar (batas bayar 1 jam).`,
          link: `/invoice/${createdInvoiceId}`,
          whatsapp: true,
        });
      }
      for (const recipient of consultantRecipients(found.consultant_id)) {
        notify({
          userId: recipient,
          event: "booking.reschedule_accepted",
          title: "Jadwal baru disetujui pebisnis",
          body: `${found.contact_name} menyetujui jadwal baru ${formatDateLabel(detail.proposed_date)} pukul ${detail.proposed_time}.${nextStatus === "menunggu_pembayaran" ? " Menunggu pembayaran klien (maksimal 1 jam)." : ""}`,
          link: "/portal-konsultan",
        });
      }
    } else {
      transaction((db) => {
        db.prepare("UPDATE bookings SET status='dibatalkan', updated_at=? WHERE id=?").run(nowIso(), id);
        upsertBookingDetail(db, id, { proposed_date: null, proposed_time: null, reschedule_reason: null });
        closeConversation(db, id);
        if (found.status === "dikonfirmasi") {
          refundInvoice(db, "booking", id, found.user_id, "Pemesan tidak cocok dengan jadwal pengganti dari konsultan.");
        }
        audit(user.id, "booking.decline_reschedule", id);
      });
      for (const recipient of consultantRecipients(found.consultant_id)) {
        notify({
          userId: recipient,
          event: "booking.reschedule_declined",
          title: "Jadwal pengganti ditolak",
          body: `${found.contact_name} menolak jadwal pengganti sehingga sesi dibatalkan${found.status === "dikonfirmasi" ? " dan dana dikembalikan penuh." : "."}`,
          link: "/portal-konsultan",
        });
      }
    }
    return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
  }

  const target: Record<"confirm" | "reject" | "complete" | "cancel", BookingStatus> = {
    confirm: "menunggu_pembayaran",
    reject: "ditolak",
    complete: "selesai",
    cancel: "dibatalkan",
  };
  const to = target[input.action];
  if (input.action === "cancel" ? !(isCustomer || side || user.role === "admin") : !side) throw forbidden("Tindakan ini tidak tersedia untukmu.");
  if (user.role === "admin" && input.action === "cancel") requireAdminReason(reason);
  if (!canTransition(found.status, to)) throw conflict(`Janji berstatus "${found.status}" tidak dapat diubah dengan tindakan ini.`);
  if ((input.action === "reject" || (input.action === "cancel" && !isCustomer)) && !reason) throw invalid("Tulis alasan singkat agar pihak lain mengerti.");

  // Cegah konsultan sungguhan yang nakal langsung klik "Terima" lalu "Tandai selesai" tanpa percakapan dan tanpa catatan hasil.
  const summaryNote = input.summaryNote?.trim() || undefined;
  if (input.action === "complete" && consultant.real) {
    const messagesSent = consultantMessageCount(id);
    if (messagesSent === 0 && (!summaryNote || summaryNote.length < 20)) {
      throw conflict("Sesi belum dapat ditandai selesai sebelum kamu mengirim pesan konsultasi di Ruang Chat atau menulis catatan hasil sesi (minimal 20 karakter).");
    }
  }

  const meetingInfo = input.meetingInfo?.trim() || undefined;
  const existingDetail = row<BookingDetailRow>(getDb().prepare("SELECT * FROM booking_details WHERE booking_id=?").get(id));
  const noShowRefund = isCustomer && input.action === "cancel" && checkConsultantNoShow(found, existingDetail);

  const cancellationActor = user.role === "admin" ? "Admin Konsulara" : consultant.name;
  let createdInvoiceId: string | null = null;
  transaction((db) => {
    if (row<{ status: BookingStatus }>(db.prepare("SELECT status FROM bookings WHERE id=?").get(id))?.status !== found.status) throw conflict("Status janji baru saja berubah. Muat ulang sebelum mencoba lagi.");
    db.prepare("UPDATE bookings SET status=?, updated_at=? WHERE id=?").run(to, nowIso(), id);
    audit(user.id, `booking.${input.action}`, id, reason ?? summaryNote?.slice(0, 120));
    if (input.action === "confirm") {
      const createdInv = createInvoice(db, {
        userId: found.user_id, kind: "booking", refId: id, amountIdr: found.price_idr,
        description: `Konsultasi ${CHANNEL_LABEL[found.channel]} (${SESSION_DURATION_MINUTES} menit) dengan ${consultant.name}, ${formatDateLabel(found.date)} pukul ${found.time}`,
        maxExpiresAt: parseSlot(found.date, found.time)?.toISOString() ?? null,
      });
      createdInvoiceId = createdInv.id;
      if (meetingInfo) upsertBookingDetail(db, id, { meeting_info: meetingInfo });
    }
    if (input.action === "complete") {
      closeConversation(db, id);
      if (summaryNote) upsertBookingDetail(db, id, { summary_note: summaryNote, proposed_date: null, proposed_time: null, reschedule_reason: null });
      startEscrowGracePeriod(db, "booking", id);
    }
    if (input.action === "cancel") {
      closeConversation(db, id);
      if (found.status === "menunggu_pembayaran") cancelUnpaidInvoice(db, "booking", id);
      else if (found.status === "dikonfirmasi" && (!isCustomer || noShowRefund)) {
        const refundNote = noShowRefund
          ? "Konsultan tidak hadir hingga 30 menit lewat dari jadwal sesi."
          : `${cancellationActor} membatalkan sesi.`;
        refundInvoice(db, "booking", id, found.user_id, refundNote);
      }
    }
  });
  const when = `${formatDateLabel(found.date)} pukul ${found.time}`;
  const link = input.action === "confirm" && createdInvoiceId ? `/invoice/${createdInvoiceId}` : "/janji";
  if (!isCustomer) {
    const cancelSuffix = found.status === "dikonfirmasi" ? " Dana dikembalikan penuh (simulasi)." : found.status === "menunggu_pembayaran" ? " Tagihan belum dibayar dibatalkan." : " Tidak ada dana yang terpotong.";
    const messages: Record<string, [string, string]> = {
      confirm: ["Konsultan menyetujui janjimu — silakan bayar", `${consultant.name} menyetujui sesi ${when}. Selesaikan pembayaran dalam 1 jam agar jadwal terkunci dan Ruang Chat terbuka.${meetingInfo ? ` Info pertemuan: ${meetingInfo}` : ""}`],
      reject: ["Permintaan sesi ditolak konsultan", `${consultant.name} belum dapat menerima sesi ${when}. Alasan: ${reason}. Karena belum membayar, tidak ada dana yang terpotong.`],
      complete: ["Sesi selesai — konfirmasi pencairan dana", `Sesi dengan ${consultant.name} ditandai selesai. Periksa catatan hasil di Janji Saya, lalu konfirmasi selesai atau ajukan komplain dalam 24 jam.${consultant.real ? " Beri ulasan untuk membantu pebisnis lain." : ""}`],
      cancel: [user.role === "admin" ? "Sesi dibatalkan admin" : "Sesi dibatalkan konsultan", `${cancellationActor} membatalkan sesi ${when}. Alasan: ${reason}.${cancelSuffix}`],
    };
    notify({ userId: found.user_id, event: `booking.${input.action}`, title: messages[input.action][0], body: messages[input.action][1], link, whatsapp: true });
  } else if (input.action === "cancel") {
    for (const recipient of consultantRecipients(found.consultant_id)) {
      notify({ userId: recipient, event: "booking.cancel", title: "Sesi dibatalkan pebisnis", body: `${found.contact_name} membatalkan sesi ${when}.`, link: "/portal-konsultan" });
    }
  }
  if (input.action === "cancel" && user.role === "admin" && !side) {
    for (const recipient of consultantRecipients(found.consultant_id)) notify({ userId: recipient, event: "booking.cancel", title: "Sesi dibatalkan admin", body: `Admin membatalkan sesi ${when}. Alasan: ${reason}`, link: "/portal-konsultan" });
  }
  void consultantName;
  return toView(row<BookingRow>(getDb().prepare("SELECT * FROM bookings WHERE id=?").get(id))!, user);
}

export { ACTIVE_STATUSES };
