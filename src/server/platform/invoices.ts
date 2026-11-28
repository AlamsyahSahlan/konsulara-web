import "server-only";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";

import { parseSlot } from "@/features/sinara/booking";
import { platformConfig } from "@/server/platform/config";
import { getRecord } from "@/server/platform/consultants";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { holdEscrow, markEscrowRefunded, refundProductEscrow } from "@/server/platform/escrow";
import { conflict, forbidden, notFound, PlatformError } from "@/server/platform/errors";
import { notify } from "@/server/platform/notify";
import { getGateway, PAYMENT_METHOD_LABEL, type PaymentInstructions, type PaymentMethod } from "@/server/platform/payments";
import { consultantName, consultantRecipients, openConversation } from "@/server/platform/chat";
import type { SessionUser } from "@/server/platform/auth";

export type InvoiceStatus = "belum_dibayar" | "dibayar" | "kedaluwarsa" | "dikembalikan" | "dibatalkan";
export type InvoiceKind = "booking" | "order" | "product" | "subscription";

const REF_TABLE: Record<InvoiceKind, string> = {
  booking: "bookings",
  order: "orders",
  product: "product_orders",
  subscription: "subscriptions",
};

type InvoiceRow = {
  id: string; number: string; user_id: string; kind: InvoiceKind; ref_id: string; description: string; amount_idr: number; status: InvoiceStatus;
  method: PaymentMethod | null; gateway: string; gateway_reference: string | null; created_at: string; expires_at: string; paid_at: string | null; refunded_at: string | null;
};

export type InvoiceView = {
  id: string; number: string; kind: InvoiceKind; refId: string; description: string; amountIdr: number; status: InvoiceStatus; method: PaymentMethod | null;
  methodLabel: string | null; gatewayReference: string | null; simulated: boolean; createdAt: string; expiresAt: string; paidAt: string | null; refundedAt: string | null;
};

export const toInvoiceView = (value: InvoiceRow): InvoiceView => ({
  id: value.id, number: value.number, kind: value.kind, refId: value.ref_id, description: value.description, amountIdr: value.amount_idr, status: value.status,
  method: value.method, methodLabel: value.method ? PAYMENT_METHOD_LABEL[value.method] : null, gatewayReference: value.gateway_reference,
  simulated: value.gateway === "simulasi", createdAt: value.created_at, expiresAt: value.expires_at, paidAt: value.paid_at, refundedAt: value.refunded_at,
});

export function invoiceFor(kind: InvoiceKind, refId: string): InvoiceView | null {
  const found = row<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE kind=? AND ref_id=?").get(kind, refId));
  return found ? toInvoiceView(found) : null;
}

function nextNumber(db: DatabaseSync, now: Date): string {
  const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const count = Number((db.prepare("SELECT COUNT(*) AS n FROM invoices WHERE number LIKE ?").get(`INV-${day}-%`) as { n: number }).n);
  return `INV-${day}-${String(count + 1).padStart(4, "0")}`;
}

export function createInvoice(
  db: DatabaseSync,
  input: { userId: string; kind: InvoiceKind; refId: string; description: string; amountIdr: number; maxExpiresAt?: string | null },
  now = new Date(),
): InvoiceView {
  const gateway = getGateway();
  if (!gateway) throw new PlatformError("UNAVAILABLE", "Pembayaran sedang tidak tersedia, jadi pemesanan belum dapat dibuat.");
  const id = newId();
  let expiresMs = now.getTime() + platformConfig().BOOKING_PAYMENT_MINUTES * 60000;
  if (input.maxExpiresAt) {
    const capMs = new Date(input.maxExpiresAt).getTime();
    if (Number.isFinite(capMs) && capMs > now.getTime() && capMs < expiresMs) {
      expiresMs = capMs;
    }
  }
  const expires = new Date(expiresMs).toISOString();
  db.prepare("INSERT INTO invoices (id,number,user_id,kind,ref_id,description,amount_idr,status,gateway,created_at,expires_at) VALUES (?,?,?,?,?,?,?,'belum_dibayar',?,?,?)")
    .run(id, nextNumber(db, now), input.userId, input.kind, input.refId, input.description, input.amountIdr, gateway.name, now.toISOString(), expires);
  return toInvoiceView(row<InvoiceRow>(db.prepare("SELECT * FROM invoices WHERE id=?").get(id))!);
}

// Menandai pemesanan belum dibayar yang lewat batas sebagai kedaluwarsa, sesi berbayar yang diabaikan konsultan, dan langganan yang habis masa aktifnya.
export function expireStale(now = new Date()): number {
  const stamp = now.toISOString();
  const stale = rows<{ id: string; kind: InvoiceKind; ref_id: string }>(getDb().prepare("SELECT id, kind, ref_id FROM invoices WHERE status='belum_dibayar' AND expires_at < ?").all(stamp));
  const ignoredBookings = rows<{ id: string; user_id: string; date: string; time: string }>(
    getDb().prepare("SELECT id, user_id, date, time FROM bookings WHERE status='menunggu'").all(),
  ).filter((item) => {
    const slotTime = parseSlot(item.date, item.time);
    return slotTime !== null && slotTime.getTime() <= now.getTime();
  });
  const expiredSubs = rows<{ id: string }>(
    getDb().prepare("SELECT id FROM subscriptions WHERE status='aktif' AND ends_at IS NOT NULL AND ends_at <= ?").all(stamp),
  );
  if (stale.length === 0 && ignoredBookings.length === 0 && expiredSubs.length === 0) return 0;
  transaction((db) => {
    for (const item of stale) {
      db.prepare("UPDATE invoices SET status='kedaluwarsa' WHERE id=? AND status='belum_dibayar'").run(item.id);
      db.prepare(`UPDATE ${REF_TABLE[item.kind]} SET status='kedaluwarsa', updated_at=? WHERE id=? AND status='menunggu_pembayaran'`).run(stamp, item.ref_id);
    }
    for (const booking of ignoredBookings) {
      db.prepare("UPDATE bookings SET status='dibatalkan', updated_at=? WHERE id=? AND status='menunggu'").run(stamp, booking.id);
      refundInvoice(db, "booking", booking.id, booking.user_id, "Konsultan tidak menanggapi permintaan sesi sampai waktu jadwal tiba.");
      notify({
        userId: booking.user_id,
        event: "booking.timeout",
        title: "Permintaan janji dibatalkan otomatis",
        body: "Konsultan belum menanggapi permintaan sesimu sampai waktu jadwal tiba. Karena kamu belum membayar, tidak ada dana yang terpotong.",
        link: "/janji",
      });
      audit(null, "booking.timeout_cancel", booking.id);
    }
    for (const sub of expiredSubs) {
      db.prepare("UPDATE subscriptions SET status='kedaluwarsa', updated_at=? WHERE id=? AND status='aktif'").run(stamp, sub.id);
    }
  });
  return stale.length + ignoredBookings.length + expiredSubs.length;
}

export function refundInvoice(db: DatabaseSync, kind: InvoiceKind, refId: string, userId: string, note: string) {
  const found = row<InvoiceRow>(db.prepare("SELECT * FROM invoices WHERE kind=? AND ref_id=?").get(kind, refId));
  if (!found || found.status !== "dibayar") return;
  db.prepare("UPDATE invoices SET status='dikembalikan', refunded_at=? WHERE id=?").run(nowIso(), found.id);
  if (kind === "booking" || kind === "order") markEscrowRefunded(db, kind, refId, note);
  else if (kind === "product") refundProductEscrow(db, refId, note);
  const modeNote = found.gateway === "simulasi" ? " Pengembalian ini bersifat simulasi karena pembayaran juga simulasi." : "";
  notify({ userId, event: "invoice.refunded", title: "Dana dikembalikan", body: `Invoice ${found.number}: ${note}${modeNote}`, link: `/invoice/${found.id}`, whatsapp: true });
}

export function cancelUnpaidInvoice(db: DatabaseSync, kind: InvoiceKind, refId: string) {
  db.prepare("UPDATE invoices SET status='dibatalkan' WHERE kind=? AND ref_id=? AND status='belum_dibayar'").run(kind, refId);
}

function loadOwned(user: SessionUser, id: string): InvoiceRow {
  const found = row<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE id=?").get(id));
  if (!found) throw notFound("Invoice");
  if (found.user_id !== user.id && user.role !== "admin") throw forbidden();
  return found;
}

export function getInvoice(user: SessionUser, id: string): InvoiceView {
  expireStale();
  return toInvoiceView(loadOwned(user, id));
}

export function getInvoiceForPdf(user: SessionUser, id: string): { invoice: InvoiceView; buyerName: string; buyerEmail: string } {
  expireStale();
  const found = loadOwned(user, id);
  const buyer = row<{ name: string; email: string }>(getDb().prepare("SELECT name, email FROM users WHERE id=?").get(found.user_id));
  return {
    invoice: toInvoiceView(found),
    buyerName: buyer?.name ?? "Pengguna Konsulara",
    buyerEmail: buyer?.email ?? "-",
  };
}

export function listInvoices(user: SessionUser): InvoiceView[] {
  expireStale();
  return rows<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE user_id=? ORDER BY created_at DESC, rowid DESC").all(user.id)).map(toInvoiceView);
}

export const paySchema = z.strictObject({ method: z.enum(["qris", "transfer", "ewallet"]) });

export async function startPayment(user: SessionUser, id: string, method: PaymentMethod): Promise<{ invoice: InvoiceView; instructions: PaymentInstructions }> {
  expireStale();
  const gateway = getGateway();
  if (!gateway) throw new PlatformError("UNAVAILABLE", "Pembayaran sedang tidak tersedia.");
  const found = loadOwned(user, id);
  if (found.user_id !== user.id) throw forbidden("Hanya pemilik invoice yang dapat membayar.");
  if (found.status !== "belum_dibayar") throw conflict(found.status === "dibayar" ? "Invoice ini sudah dibayar." : "Invoice ini tidak dapat dibayar lagi.");
  const instructions = await gateway.createCharge({
    invoiceNumber: found.number,
    amountIdr: found.amount_idr,
    method,
    expiresAt: found.expires_at,
    description: found.description,
  });
  getDb().prepare("UPDATE invoices SET method=?, gateway=?, gateway_reference=? WHERE id=?").run(method, gateway.name, instructions.reference, id);
  return { invoice: toInvoiceView({ ...found, method, gateway: gateway.name, gateway_reference: instructions.reference }), instructions };
}

type RefRow = { id: string; consultant_id: string; user_id: string; contact_name: string };

export const CONSULTANT_BOOK_SHARE = 0.9;

// Pesanan produk: barang digital langsung selesai dan bisa diunduh, pesanan berisi barang fisik masuk tahap dikemas.
function payProductInvoice(actorId: string | null, found: InvoiceRow, sourceLabel: string): InvoiceView {
  const ref = row<{ id: string; contact_name: string; has_physical: number; subtotal_idr: number }>(
    getDb().prepare("SELECT id, contact_name, has_physical, subtotal_idr FROM product_orders WHERE id=?").get(found.ref_id),
  );
  if (!ref) throw notFound("Pesanan produk");
  const consultantShares = new Map<string, number>();
  transaction((db) => {
    db.prepare("UPDATE invoices SET status='dibayar', paid_at=? WHERE id=? AND status='belum_dibayar'").run(nowIso(), found.id);
    db.prepare("UPDATE product_orders SET status=?, updated_at=? WHERE id=? AND status='menunggu_pembayaran'").run(ref.has_physical ? "diproses" : "selesai", nowIso(), found.ref_id);
    const items = rows<{ product_id: string; qty: number; unit_price_idr: number; consultant_id: string | null }>(
      db.prepare(`SELECT i.product_id, i.qty, i.unit_price_idr, p.consultant_id
                  FROM product_order_items i LEFT JOIN shop_products p ON p.id = i.product_id
                  WHERE i.order_id = ?`).all(found.ref_id),
    );
    const rawSubtotal = items.reduce((acc, item) => acc + item.qty * item.unit_price_idr, 0);
    const discountRatio = rawSubtotal > 0 ? Math.min(1, ref.subtotal_idr / rawSubtotal) : 1;
    for (const item of items) {
      if (!item.consultant_id) continue;
      const lineNet = Math.round(item.qty * item.unit_price_idr * discountRatio * CONSULTANT_BOOK_SHARE);
      if (lineNet > 0) consultantShares.set(item.consultant_id, (consultantShares.get(item.consultant_id) ?? 0) + lineNet);
    }
    for (const [consultantId, shareIdr] of consultantShares.entries()) {
      holdEscrow(db, {
        invoiceId: found.id,
        consultantId,
        userId: found.user_id,
        kind: "product",
        refId: `${found.ref_id}:${consultantId}`,
        amountIdr: shareIdr,
        initialStatus: ref.has_physical ? "ditahan" : "siap_cair",
      });
    }
    audit(actorId, "invoice.paid", found.id, sourceLabel);
  });
  const suffix = sourceLabel === "simulasi" ? " (simulasi)" : "";
  notify({
    userId: found.user_id, event: "invoice.paid", title: "Pembayaran diterima", link: "/janji",
    body: ref.has_physical ? `Invoice ${found.number} berhasil dibayar${suffix}. Pesananmu mulai dikemas.` : `Invoice ${found.number} berhasil dibayar${suffix}. Berkas digitalmu siap diunduh di Janji Saya.`,
  });
  for (const [consultantId, shareIdr] of consultantShares.entries()) {
    const owner = getRecord(consultantId)?.ownerUserId;
    if (owner) {
      notify({
        userId: owner,
        event: "product.sold",
        title: "Bukumu terjual di Toko Konsulara",
        body: ref.has_physical
          ? `Bukumu terjual! Bagi hasil 90% (Rp${shareIdr.toLocaleString("id-ID")}) ditahan aman sampai buku diterima pembeli.`
          : `Bukumu terjual! Bagi hasil 90% (Rp${shareIdr.toLocaleString("id-ID")}) langsung masuk ke Saldo Siap Cair.`,
        link: "/portal-konsultan",
        whatsapp: true,
      });
    }
  }
  if (ref.has_physical) {
    const admins = rows<{ id: string }>(getDb().prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all());
    for (const admin of admins) notify({ userId: admin.id, event: "product.new", title: "Pesanan produk baru", body: `${ref.contact_name} memesan barang fisik: ${found.description}. Mohon kemas dan kirim.`, link: "/admin", whatsapp: true });
  }
  return toInvoiceView(row<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE id=?").get(found.id))!);
}

function paySubscriptionInvoice(actorId: string | null, found: InvoiceRow, sourceLabel: string): InvoiceView {
  const sub = row<{ id: string }>(getDb().prepare("SELECT id FROM subscriptions WHERE id=?").get(found.ref_id));
  if (!sub) throw notFound("Langganan");
  const now = new Date();
  const startsAt = now.toISOString();
  const endsAt = new Date(now.getTime() + 30 * 86400000).toISOString();
  transaction((db) => {
    db.prepare("UPDATE invoices SET status='dibayar', paid_at=? WHERE id=? AND status='belum_dibayar'").run(startsAt, found.id);
    db.prepare("UPDATE subscriptions SET status='aktif', starts_at=?, ends_at=?, updated_at=? WHERE id=? AND status='menunggu_pembayaran'")
      .run(startsAt, endsAt, startsAt, found.ref_id);
    audit(actorId, "subscription.activated", found.ref_id, `konsulara_plus:${sourceLabel}`);
  });
  const suffix = sourceLabel === "simulasi" ? " (simulasi)" : "";
  notify({
    userId: found.user_id,
    event: "subscription.active",
    title: "Konsulara Plus aktif selama 30 hari",
    body: `Invoice ${found.number} berhasil dibayar${suffix}. Diskon 10% Toko Konsulara dan manfaat anggota aktif sekarang.`,
    link: "/langganan",
  });
  return toInvoiceView(row<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE id=?").get(found.id))!);
}

export function markInvoicePaidInternal(found: InvoiceRow, actorId: string | null, sourceLabel: string): InvoiceView {
  if (found.status === "dibayar") return toInvoiceView(found);
  if (found.status !== "belum_dibayar") throw conflict("Invoice ini tidak dapat dibayar lagi.");
  if (found.kind === "product") return payProductInvoice(actorId, found, sourceLabel);
  if (found.kind === "subscription") return paySubscriptionInvoice(actorId, found, sourceLabel);
  const table = REF_TABLE[found.kind];
  const ref = row<RefRow>(getDb().prepare(`SELECT id, consultant_id, user_id, contact_name FROM ${table} WHERE id=?`).get(found.ref_id));
  if (!ref) throw notFound("Pemesanan");
  const isBooking = found.kind === "booking";
  const nextStatus = isBooking ? "dikonfirmasi" : "menunggu";
  transaction((db) => {
    db.prepare("UPDATE invoices SET status='dibayar', paid_at=? WHERE id=? AND status='belum_dibayar'").run(nowIso(), found.id);
    db.prepare(`UPDATE ${table} SET status=?, updated_at=? WHERE id=? AND status='menunggu_pembayaran'`).run(nextStatus, nowIso(), found.ref_id);
    holdEscrow(db, {
      invoiceId: found.id,
      consultantId: ref.consultant_id,
      userId: found.user_id,
      kind: found.kind as "booking" | "order",
      refId: found.ref_id,
      amountIdr: found.amount_idr,
    });
    if (isBooking) openConversation(db, ref);
    audit(actorId, "invoice.paid", found.id, sourceLabel);
  });
  const suffix = sourceLabel === "simulasi" ? " (simulasi)" : "";
  notify({
    userId: found.user_id,
    event: "invoice.paid",
    title: isBooking ? "Pembayaran diterima — Ruang Chat terbuka" : "Pembayaran diterima (Dana ditahan Konsulara)",
    body: isBooking
      ? `Invoice ${found.number} berhasil dibayar${suffix}. Sesi terkonfirmasi dan Ruang Chat sudah dibuka di Janji Saya. Dana ditahan aman sampai sesi selesai.`
      : `Invoice ${found.number} berhasil dibayar${suffix}. Dana ditahan aman oleh Konsulara sampai pesanan selesai.`,
    link: "/janji",
  });
  for (const recipient of consultantRecipients(ref.consultant_id)) {
    notify({
      userId: recipient, event: isBooking ? "booking.paid" : "order.new", whatsapp: true, link: "/portal-konsultan",
      title: isBooking ? "Klien sudah membayar — Ruang Chat terbuka" : "Pesanan jasa baru",
      body: isBooking
        ? `${ref.contact_name} telah melunasi ${found.description}. Ruang Chat kini terbuka dan sesi siap dilaksanakan.`
        : `${ref.contact_name} memesan: ${found.description}. Mohon tanggapi.`,
    });
  }
  void consultantName;
  return toInvoiceView(row<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE id=?").get(found.id))!);
}

export function findInvoiceByNumber(invoiceNumber: string): InvoiceRow | undefined {
  return row<InvoiceRow>(getDb().prepare("SELECT * FROM invoices WHERE number=?").get(invoiceNumber));
}

// Pembayaran diterima: pemesanan berpindah ke "menunggu konfirmasi" dan konsultan diberi tahu.
export function simulatePaid(user: SessionUser, id: string): InvoiceView {
  expireStale();
  const gateway = getGateway();
  if (!gateway?.simulated) throw new PlatformError("UNAVAILABLE", "Konfirmasi simulasi hanya tersedia pada mode pembayaran simulasi.");
  const found = loadOwned(user, id);
  if (found.user_id !== user.id) throw forbidden("Hanya pemilik invoice yang dapat menyimulasikan pembayaran.");
  if (found.status !== "belum_dibayar") throw conflict(found.status === "dibayar" ? "Invoice ini sudah dibayar." : "Invoice ini tidak dapat dibayar lagi.");
  if (!found.method) throw conflict("Pilih metode pembayaran terlebih dahulu.");
  return markInvoicePaidInternal(found, user.id, "simulasi");
}
