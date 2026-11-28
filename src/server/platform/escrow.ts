import "server-only";
import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";

import { apiLimiter } from "@/server/http/rate-limit";
import { requireAdminReason } from "@/server/platform/admin-policy";
import type { SessionUser } from "@/server/platform/auth";
import { platformConfig } from "@/server/platform/config";
import { getByOwner, getConsultantSettings, getRecord } from "@/server/platform/consultants";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { conflict, forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { notify } from "@/server/platform/notify";

export type EscrowStatus = "ditahan" | "masa_sanggah" | "sengketa" | "siap_cair" | "dicairkan" | "dikembalikan";
export type EscrowKind = "booking" | "order" | "product";
export type PayoutStatus = "diproses" | "terkirim" | "ditolak";
export type PayoutMode = "manual" | "otomatis";

export const ESCROW_GRACE_HOURS = 24;

export const ESCROW_STATUS_LABEL: Record<EscrowStatus, string> = {
  ditahan: "Dana ditahan Konsulara",
  masa_sanggah: "Masa konfirmasi pelanggan (24 jam)",
  sengketa: "Dana dibekukan (sengketa)",
  siap_cair: "Dana dilepas ke konsultan",
  dicairkan: "Dana telah dicairkan",
  dikembalikan: "Dana dikembalikan ke pemesan",
};

type EscrowRow = {
  invoice_id: string;
  consultant_id: string;
  user_id: string;
  kind: EscrowKind;
  ref_id: string;
  amount_idr: number;
  status: EscrowStatus;
  dispute_reason: string | null;
  resolution_note: string | null;
  release_after: string | null;
  released_at: string | null;
  payout_id: string | null;
  created_at: string;
  updated_at: string;
};

export type EscrowView = {
  status: EscrowStatus;
  label: string;
  amountIdr: number;
  disputeReason: string | null;
  resolutionNote: string | null;
  releaseAfter: string | null;
  releasedAt: string | null;
  canConfirmRelease: boolean;
  canDispute: boolean;
};

export type PayoutView = {
  id: string;
  amountIdr: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  status: PayoutStatus;
  payoutMode: PayoutMode;
  reference: string;
  adminNote: string | null;
  processedAt: string | null;
  createdAt: string;
};

export type AdminPayoutView = PayoutView & {
  consultantId: string;
  consultantName: string;
  legalName: string;
  identityNumberMasked: string;
};

export type ConsultantWalletView = {
  heldIdr: number;
  graceIdr: number;
  disputedIdr: number;
  availableIdr: number;
  withdrawnIdr: number;
  pendingPayoutIdr: number;
  transferredPayoutIdr: number;
  completedSessions: number;
  completedOrders: number;
  completedBookSales: number;
  autoPayoutEnabled: boolean;
  payoutSystemMode: "auto_simulated" | "manual";
  payouts: PayoutView[];
};

// Memproses pencairan otomatis langsung bila mode auto_simulated aktif, konsultan terverifikasi,
// mengaktifkan pencairan otomatis, dan nama rekening sama persis dengan nama KTP.
function tryAutoPayoutForConsultant(consultantId: string, now = new Date()): PayoutView | null {
  if (platformConfig().PAYOUT_MODE !== "auto_simulated") return null;
  const record = getRecord(consultantId);
  if (!record || record.status !== "verified" || record.archivedAt) return null;
  const settings = getConsultantSettings(consultantId);
  if (!settings.autoPayout) return null;
  if (!settings.legalName || !settings.bankName || !settings.bankAccountNumber || !settings.bankAccountHolder) return null;
  if (settings.legalName.trim().toLowerCase() !== settings.bankAccountHolder.trim().toLowerCase()) return null;

  const payoutId = newId();
  const reference = `AUTO-SIM-${randomBytes(4).toString("hex").toUpperCase()}`;
  const stamp = now.toISOString();
  const note = "Dicairkan otomatis langsung ke rekening terdaftar setelah dana dilepas (mode simulasi sampai penyedia pembayaran produksi terhubung).";
  let amount = 0;

  transaction((db) => {
    const ready = rows<{ kind: EscrowKind; ref_id: string; amount_idr: number }>(
      db.prepare("SELECT kind, ref_id, amount_idr FROM escrow_holds WHERE consultant_id=? AND status='siap_cair'").all(consultantId),
    );
    if (ready.length === 0) return;
    amount = ready.reduce((acc, item) => acc + item.amount_idr, 0);
    db.prepare(
      `INSERT INTO consultant_payouts (id,consultant_id,amount_idr,bank_name,bank_account_number,bank_account_holder,status,payout_mode,reference,admin_note,processed_at,processed_by,created_at)
       VALUES (?,?,?,?,?,?,'terkirim','otomatis',?,?,?,?,?)`,
    ).run(payoutId, consultantId, amount, settings.bankName, settings.bankAccountNumber, settings.bankAccountHolder, reference, note, stamp, "sistem-otomatis", stamp);
    for (const item of ready) {
      db.prepare("UPDATE escrow_holds SET status='dicairkan', payout_id=?, updated_at=? WHERE kind=? AND ref_id=? AND status='siap_cair'")
        .run(payoutId, stamp, item.kind, item.ref_id);
    }
    audit(record.ownerUserId, "consultant.payout_auto", payoutId, `${consultantId}:${amount}:${reference}`);
  });

  if (amount <= 0) return null;
  notify({
    userId: record.ownerUserId,
    event: "consultant.payout_auto",
    title: "Dana dicairkan otomatis ke rekening (simulasi)",
    body: `Saldo Rp${amount.toLocaleString("id-ID")} ke ${settings.bankName} (${settings.bankAccountNumber} a.n. ${settings.bankAccountHolder}) telah dicairkan otomatis dengan kode ${reference}.`,
    link: "/portal-konsultan",
  });
  return {
    id: payoutId,
    amountIdr: amount,
    bankName: settings.bankName,
    bankAccountNumber: settings.bankAccountNumber,
    bankAccountHolder: settings.bankAccountHolder,
    status: "terkirim",
    payoutMode: "otomatis",
    reference,
    adminNote: note,
    processedAt: stamp,
    createdAt: stamp,
  };
}

export function releaseMatureEscrow(now = new Date()): number {
  const stamp = now.toISOString();
  const mature = rows<{ kind: EscrowKind; ref_id: string; consultant_id: string }>(
    getDb().prepare("SELECT kind, ref_id, consultant_id FROM escrow_holds WHERE status='masa_sanggah' AND release_after IS NOT NULL AND release_after <= ?").all(stamp),
  );
  if (mature.length === 0) return 0;
  transaction((db) => {
    for (const item of mature) {
      db.prepare("UPDATE escrow_holds SET status='siap_cair', released_at=?, updated_at=? WHERE kind=? AND ref_id=? AND status='masa_sanggah'")
        .run(stamp, stamp, item.kind, item.ref_id);
    }
  });
  for (const consultantId of new Set(mature.map((item) => item.consultant_id))) {
    tryAutoPayoutForConsultant(consultantId, now);
  }
  return mature.length;
}

export function holdEscrow(
  db: DatabaseSync,
  input: { invoiceId: string; consultantId: string; userId: string; kind: EscrowKind; refId: string; amountIdr: number; initialStatus?: "ditahan" | "siap_cair" },
  now = new Date(),
) {
  const stamp = now.toISOString();
  const status = input.initialStatus ?? "ditahan";
  const releasedAt = status === "siap_cair" ? stamp : null;
  db.prepare(
    `INSERT OR REPLACE INTO escrow_holds
     (invoice_id,consultant_id,user_id,kind,ref_id,amount_idr,status,released_at,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
  ).run(input.invoiceId, input.consultantId, input.userId, input.kind, input.refId, input.amountIdr, status, releasedAt, stamp, stamp);
}

export function markEscrowRefunded(db: DatabaseSync, kind: EscrowKind, refId: string, note?: string) {
  const stamp = nowIso();
  db.prepare(
    `UPDATE escrow_holds SET status='dikembalikan', resolution_note=COALESCE(?, resolution_note), updated_at=?
     WHERE kind=? AND ref_id=? AND status!='dicairkan'`,
  ).run(note ?? null, stamp, kind, refId);
}

export function releaseProductEscrow(db: DatabaseSync, orderId: string) {
  const stamp = nowIso();
  const prefix = `${orderId}:%`;
  const pending = rows<{ consultant_id: string; amount_idr: number }>(
    db.prepare("SELECT consultant_id, amount_idr FROM escrow_holds WHERE kind='product' AND ref_id LIKE ? AND status='ditahan'").all(prefix),
  );
  if (pending.length === 0) return;
  db.prepare("UPDATE escrow_holds SET status='siap_cair', released_at=?, updated_at=? WHERE kind='product' AND ref_id LIKE ? AND status='ditahan'")
    .run(stamp, stamp, prefix);
  for (const item of pending) {
    const owner = getRecord(item.consultant_id)?.ownerUserId;
    if (owner) {
      notify({
        userId: owner,
        event: "escrow.released",
        title: "Hasil penjualan buku siap dicairkan",
        body: `Pesanan buku fisik telah diterima pembeli. Bagi hasil Rp${item.amount_idr.toLocaleString("id-ID")} masuk ke Saldo Siap Cair.`,
        link: "/portal-konsultan",
      });
    }
  }
}

export function refundProductEscrow(db: DatabaseSync, orderId: string, note?: string) {
  const stamp = nowIso();
  db.prepare(
    `UPDATE escrow_holds SET status='dikembalikan', resolution_note=COALESCE(?, resolution_note), updated_at=?
     WHERE kind='product' AND ref_id LIKE ? AND status!='dicairkan'`,
  ).run(note ?? null, stamp, `${orderId}:%`);
}

export function startEscrowGracePeriod(db: DatabaseSync, kind: EscrowKind, refId: string, now = new Date()) {
  const stamp = now.toISOString();
  const releaseAfter = new Date(now.getTime() + ESCROW_GRACE_HOURS * 3600000).toISOString();
  db.prepare(
    `UPDATE escrow_holds SET status='masa_sanggah', release_after=?, updated_at=?
     WHERE kind=? AND ref_id=? AND status='ditahan'`,
  ).run(releaseAfter, stamp, kind, refId);
}

export function escrowFor(kind: EscrowKind, refId: string, viewer: SessionUser): EscrowView | null {
  releaseMatureEscrow();
  const found = row<EscrowRow>(getDb().prepare("SELECT * FROM escrow_holds WHERE kind=? AND ref_id=?").get(kind, refId));
  if (!found) return null;
  const isOwner = found.user_id === viewer.id;
  return {
    status: found.status,
    label: ESCROW_STATUS_LABEL[found.status],
    amountIdr: found.amount_idr,
    disputeReason: found.dispute_reason,
    resolutionNote: found.resolution_note,
    releaseAfter: found.release_after,
    releasedAt: found.released_at,
    canConfirmRelease: isOwner && found.status === "masa_sanggah",
    canDispute: isOwner && (found.status === "ditahan" || found.status === "masa_sanggah"),
  };
}

export function confirmEscrowRelease(user: SessionUser, kind: EscrowKind, refId: string): EscrowView {
  releaseMatureEscrow();
  const found = row<EscrowRow>(getDb().prepare("SELECT * FROM escrow_holds WHERE kind=? AND ref_id=?").get(kind, refId));
  if (!found) throw notFound("Catatan dana");
  if (found.user_id !== user.id) throw forbidden("Hanya pemesan yang dapat menyetujui pencairan dana.");
  if (found.status === "siap_cair" || found.status === "dicairkan") return escrowFor(kind, refId, user)!;
  if (found.status !== "masa_sanggah") throw conflict("Dana baru dapat dilepas setelah konsultan menyelesaikan pekerjaan.");
  const stamp = nowIso();
  transaction((db) => {
    db.prepare("UPDATE escrow_holds SET status='siap_cair', released_at=?, updated_at=? WHERE kind=? AND ref_id=? AND status='masa_sanggah'")
      .run(stamp, stamp, kind, refId);
    audit(user.id, "escrow.release_confirmed", found.invoice_id, `${kind}:${refId}`);
  });
  const autoPaid = tryAutoPayoutForConsultant(found.consultant_id);
  const consultantOwner = getRecord(found.consultant_id)?.ownerUserId;
  if (!autoPaid && consultantOwner) {
    notify({
      userId: consultantOwner,
      event: "escrow.released",
      title: "Dana konsultasi siap dicairkan",
      body: "Pelanggan mengonfirmasi sesi/pesanan selesai. Dana sudah masuk ke Saldo Siap Cair di Portal Konsultan.",
      link: "/portal-konsultan",
    });
  }
  return escrowFor(kind, refId, user)!;
}

export function openEscrowDispute(user: SessionUser, kind: EscrowKind, refId: string, reason: string): EscrowView {
  releaseMatureEscrow();
  const trimmed = reason.trim();
  if (trimmed.length < 10 || trimmed.length > 500) throw invalid("Jelaskan alasan komplain minimal 10 sampai 500 karakter.");
  const found = row<EscrowRow>(getDb().prepare("SELECT * FROM escrow_holds WHERE kind=? AND ref_id=?").get(kind, refId));
  if (!found) throw notFound("Catatan dana");
  if (found.user_id !== user.id) throw forbidden("Hanya pemesan yang dapat mengajukan komplain perlindungan dana.");
  if (!["ditahan", "masa_sanggah"].includes(found.status)) {
    throw conflict("Dana untuk transaksi ini sudah diproses dan tidak dapat disengketakan lagi.");
  }
  const stamp = nowIso();
  transaction((db) => {
    db.prepare("UPDATE escrow_holds SET status='sengketa', dispute_reason=?, updated_at=? WHERE kind=? AND ref_id=?")
      .run(trimmed, stamp, kind, refId);
    // Buat juga laporan ke Admin bila konsultan nyata agar bisa langsung ditinjau di antrean laporan.
    if (getRecord(found.consultant_id)) {
      const existingReport = db.prepare("SELECT 1 FROM reports WHERE reporter_user_id=? AND target_type='consultant' AND target_id=? AND status='open'").get(user.id, found.consultant_id);
      if (!existingReport) {
        db.prepare("INSERT INTO reports (id,reporter_user_id,target_type,target_id,reason,created_at) VALUES (?,?,?,?,?,?)")
          .run(newId(), user.id, "consultant", found.consultant_id, `[Sengketa ${kind} ${refId}] ${trimmed}`.slice(0, 500), stamp);
      }
    }
    audit(user.id, "escrow.disputed", found.invoice_id, trimmed);
  });
  for (const admin of rows<{ id: string }>(getDb().prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all())) {
    notify({
      userId: admin.id,
      event: "escrow.disputed",
      title: "Sengketa dana pelanggan baru",
      body: `Pelanggan menahan pencairan dana (${kind}): ${trimmed}`,
      link: "/admin",
      whatsapp: true,
    });
  }
  const consultantOwner = getRecord(found.consultant_id)?.ownerUserId;
  if (consultantOwner) {
    notify({
      userId: consultantOwner,
      event: "escrow.disputed",
      title: "Pencairan dana ditahan karena komplain",
      body: `Pelanggan mengajukan komplain: ${trimmed}. Admin akan meninjau bukti percakapan dan hasil kerja.`,
      link: "/portal-konsultan",
    });
  }
  return escrowFor(kind, refId, user)!;
}

export function resolveEscrowDispute(
  admin: SessionUser,
  kind: EscrowKind,
  refId: string,
  decision: "refund" | "release",
  reason: string,
  onRefund: (db: DatabaseSync, userId: string, note: string) => void,
) {
  if (admin.role !== "admin") throw forbidden("Hanya admin yang dapat memutuskan sengketa dana.");
  requireAdminReason(reason);
  const found = row<EscrowRow>(getDb().prepare("SELECT * FROM escrow_holds WHERE kind=? AND ref_id=?").get(kind, refId));
  if (!found) throw notFound("Catatan dana");
  if (found.status !== "sengketa") throw conflict("Transaksi ini tidak sedang dalam status sengketa.");
  const stamp = nowIso();
  transaction((db) => {
    if (decision === "refund") {
      onRefund(db, found.user_id, `Sengketa disetujui Admin: ${reason.trim()}`);
      db.prepare("UPDATE escrow_holds SET status='dikembalikan', resolution_note=?, updated_at=? WHERE kind=? AND ref_id=?")
        .run(reason.trim(), stamp, kind, refId);
    } else {
      db.prepare("UPDATE escrow_holds SET status='siap_cair', resolution_note=?, released_at=?, updated_at=? WHERE kind=? AND ref_id=?")
        .run(reason.trim(), stamp, stamp, kind, refId);
    }
    audit(admin.id, `escrow.resolve_${decision}`, found.invoice_id, reason.trim());
  });
  notify({
    userId: found.user_id,
    event: `escrow.resolved_${decision}`,
    title: decision === "refund" ? "Sengketa disetujui: dana dikembalikan" : "Keputusan sengketa dari Admin",
    body: decision === "refund"
      ? `Admin mengembalikan dana penuh (simulasi). Catatan: ${reason.trim()}`
      : `Admin melepas dana ke konsultan setelah memeriksa bukti sesi/hasil kerja. Catatan: ${reason.trim()}`,
    link: "/janji",
    whatsapp: true,
  });
}

export function getConsultantWallet(user: SessionUser): ConsultantWalletView {
  releaseMatureEscrow();
  const own = getByOwner(user.id);
  if (!own) throw notFound("Profil konsultan");
  const db = getDb();
  const sum = (statuses: readonly EscrowStatus[]) => {
    const placeholders = statuses.map(() => "?").join(",");
    return Number((db.prepare(`SELECT COALESCE(SUM(amount_idr),0) AS n FROM escrow_holds WHERE consultant_id=? AND status IN (${placeholders})`).get(own.id, ...statuses) as { n: number }).n);
  };
  const completedSessions = Number((db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE consultant_id=? AND status='selesai'").get(own.id) as { n: number }).n);
  const completedOrders = Number((db.prepare("SELECT COUNT(*) AS n FROM orders WHERE consultant_id=? AND status='selesai'").get(own.id) as { n: number }).n);
  const completedBookSales = Number((db.prepare("SELECT COUNT(*) AS n FROM escrow_holds WHERE consultant_id=? AND kind='product' AND status IN ('siap_cair','dicairkan')").get(own.id) as { n: number }).n);
  const pendingPayoutIdr = Number((db.prepare("SELECT COALESCE(SUM(amount_idr),0) AS n FROM consultant_payouts WHERE consultant_id=? AND status='diproses'").get(own.id) as { n: number }).n);
  const transferredPayoutIdr = Number((db.prepare("SELECT COALESCE(SUM(amount_idr),0) AS n FROM consultant_payouts WHERE consultant_id=? AND status='terkirim'").get(own.id) as { n: number }).n);
  const settings = getConsultantSettings(own.id);
  const payouts = rows<{
    id: string; amount_idr: number; bank_name: string; bank_account_number: string; bank_account_holder: string;
    status: PayoutStatus; payout_mode?: PayoutMode; reference: string; admin_note: string | null; processed_at: string | null; created_at: string;
  }>(db.prepare("SELECT * FROM consultant_payouts WHERE consultant_id=? ORDER BY created_at DESC LIMIT 20").all(own.id)).map((item) => ({
    id: item.id,
    amountIdr: item.amount_idr,
    bankName: item.bank_name,
    bankAccountNumber: item.bank_account_number,
    bankAccountHolder: item.bank_account_holder,
    status: item.status,
    payoutMode: item.payout_mode ?? "manual",
    reference: item.reference,
    adminNote: item.admin_note ?? null,
    processedAt: item.processed_at ?? null,
    createdAt: item.created_at,
  }));
  return {
    heldIdr: sum(["ditahan"]),
    graceIdr: sum(["masa_sanggah"]),
    disputedIdr: sum(["sengketa"]),
    availableIdr: sum(["siap_cair"]),
    withdrawnIdr: sum(["dicairkan"]),
    pendingPayoutIdr,
    transferredPayoutIdr,
    completedSessions,
    completedOrders,
    completedBookSales,
    autoPayoutEnabled: settings.autoPayout,
    payoutSystemMode: platformConfig().PAYOUT_MODE,
    payouts,
  };
}

export const payoutRequestSchema = z.strictObject({});

export function requestConsultantPayout(user: SessionUser): { payout: PayoutView; wallet: ConsultantWalletView } {
  try { apiLimiter.consume(`payout:${user.id}`, 5, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak permintaan pencairan dalam satu jam.", 600); }
  releaseMatureEscrow();
  const own = getByOwner(user.id);
  if (!own) throw notFound("Profil konsultan");
  if (own.status !== "verified") {
    throw forbidden("Pencairan dana hanya tersedia untuk konsultan berstatus Terverifikasi aktif.");
  }
  const settings = getConsultantSettings(own.id);
  if (!settings.legalName || !settings.bankName || !settings.bankAccountNumber || !settings.bankAccountHolder) {
    throw invalid("Lengkapi nama sesuai KTP dan data rekening bank di Pengaturan Identitas & Pencairan terlebih dahulu.");
  }
  if (settings.legalName.trim().toLowerCase() !== settings.bankAccountHolder.trim().toLowerCase()) {
    throw invalid("Nama pemilik rekening bank harus sama persis dengan nama lengkap sesuai KTP untuk mencegah akun palsu.");
  }
  const useAuto = platformConfig().PAYOUT_MODE === "auto_simulated" && settings.autoPayout;
  const payoutId = newId();
  const reference = `${useAuto ? "AUTO-SIM" : "REQ"}-${randomBytes(4).toString("hex").toUpperCase()}`;
  const stamp = nowIso();
  const autoNote = useAuto ? "Dicairkan otomatis ke rekening terdaftar (mode simulasi sampai penyedia pembayaran produksi terhubung)." : null;
  let total = 0;
  transaction((db) => {
    const ready = rows<{ kind: EscrowKind; ref_id: string; amount_idr: number }>(
      db.prepare("SELECT kind, ref_id, amount_idr FROM escrow_holds WHERE consultant_id=? AND status='siap_cair'").all(own.id),
    );
    if (ready.length === 0) throw conflict("Belum ada saldo siap cair. Dana sesi berjalan atau dalam masa konfirmasi belum dapat ditarik.");
    total = ready.reduce((acc, item) => acc + item.amount_idr, 0);
    db.prepare(
      `INSERT INTO consultant_payouts (id,consultant_id,amount_idr,bank_name,bank_account_number,bank_account_holder,status,payout_mode,reference,admin_note,processed_at,processed_by,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      payoutId, own.id, total, settings.bankName, settings.bankAccountNumber, settings.bankAccountHolder,
      useAuto ? "terkirim" : "diproses", useAuto ? "otomatis" : "manual", reference, autoNote,
      useAuto ? stamp : null, useAuto ? "sistem-otomatis" : null, stamp,
    );
    for (const item of ready) {
      db.prepare("UPDATE escrow_holds SET status='dicairkan', payout_id=?, updated_at=? WHERE kind=? AND ref_id=? AND status='siap_cair'")
        .run(payoutId, stamp, item.kind, item.ref_id);
    }
    audit(user.id, useAuto ? "consultant.payout_auto" : "consultant.payout_request", payoutId, `${total}:${reference}`);
  });
  if (useAuto) {
    notify({
      userId: user.id,
      event: "consultant.payout_auto",
      title: "Dana dicairkan otomatis (simulasi)",
      body: `Saldo Rp${total.toLocaleString("id-ID")} ke ${settings.bankName} (${settings.bankAccountNumber}) telah diproses otomatis dengan kode ${reference} (mode simulasi).`,
      link: "/portal-konsultan",
    });
  } else {
    notify({
      userId: user.id,
      event: "consultant.payout_request",
      title: "Permintaan pencairan dana menunggu pemeriksaan Admin",
      body: `Permintaan pencairan Rp${total.toLocaleString("id-ID")} ke ${settings.bankName} (${settings.bankAccountNumber}) tercatat dengan kode ${reference} dan menunggu pemeriksaan Admin.`,
      link: "/portal-konsultan",
    });
    for (const admin of rows<{ id: string }>(getDb().prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all())) {
      notify({
        userId: admin.id,
        event: "admin.payout_pending",
        title: "Permintaan pencairan saldo konsultan",
        body: `${own.name} mengajukan pencairan Rp${total.toLocaleString("id-ID")} ke ${settings.bankName} (${settings.bankAccountNumber}).`,
        link: "/admin",
        whatsapp: true,
      });
    }
  }
  const wallet = getConsultantWallet(user);
  return { payout: wallet.payouts[0], wallet };
}

export type AutoPayoutBatchResult = {
  processed: number;
  totalIdr: number;
  skipped: Array<{ consultantId: string; consultantName: string; reason: string }>;
  payouts: PayoutView[];
};

export function processScheduledAutoPayouts(actor: SessionUser, now = new Date()): AutoPayoutBatchResult {
  if (actor.role !== "admin") throw forbidden("Hanya admin yang dapat menjalankan proses pencairan otomatis.");
  if (platformConfig().PAYOUT_MODE !== "auto_simulated") {
    throw conflict("Mode pencairan otomatis sedang nonaktif (PAYOUT_MODE=manual).");
  }
  releaseMatureEscrow(now);
  const stamp = now.toISOString();
  const candidates = rows<{ consultant_id: string; name: string; owner_user_id: string }>(
    getDb().prepare(
      `SELECT DISTINCT e.consultant_id, c.name, c.owner_user_id
       FROM escrow_holds e
       JOIN consultants c ON c.id = e.consultant_id
       WHERE e.status='siap_cair' AND c.status='verified' AND c.archived_at IS NULL`,
    ).all(),
  );

  const skipped: AutoPayoutBatchResult["skipped"] = [];
  const payouts: PayoutView[] = [];
  let totalIdr = 0;

  for (const candidate of candidates) {
    const settings = getConsultantSettings(candidate.consultant_id);
    if (!settings.autoPayout) {
      skipped.push({ consultantId: candidate.consultant_id, consultantName: candidate.name, reason: "Konsultan menonaktifkan pencairan otomatis." });
      continue;
    }
    if (!settings.legalName || !settings.bankName || !settings.bankAccountNumber || !settings.bankAccountHolder) {
      skipped.push({ consultantId: candidate.consultant_id, consultantName: candidate.name, reason: "Data rekening bank atau nama KTP belum lengkap." });
      continue;
    }
    if (settings.legalName.trim().toLowerCase() !== settings.bankAccountHolder.trim().toLowerCase()) {
      skipped.push({ consultantId: candidate.consultant_id, consultantName: candidate.name, reason: "Nama pemilik rekening tidak sama dengan nama KTP." });
      continue;
    }
    const payoutId = newId();
    const reference = `AUTO-SIM-${randomBytes(4).toString("hex").toUpperCase()}`;
    const note = "Diproses otomatis terjadwal (mode simulasi sampai penyedia pembayaran produksi terhubung).";
    let amount = 0;
    transaction((db) => {
      const ready = rows<{ kind: EscrowKind; ref_id: string; amount_idr: number }>(
        db.prepare("SELECT kind, ref_id, amount_idr FROM escrow_holds WHERE consultant_id=? AND status='siap_cair'").all(candidate.consultant_id),
      );
      if (ready.length === 0) return;
      amount = ready.reduce((acc, item) => acc + item.amount_idr, 0);
      db.prepare(
        `INSERT INTO consultant_payouts (id,consultant_id,amount_idr,bank_name,bank_account_number,bank_account_holder,status,payout_mode,reference,admin_note,processed_at,processed_by,created_at)
         VALUES (?,?,?,?,?,?,'terkirim','otomatis',?,?,?,?,?)`,
      ).run(payoutId, candidate.consultant_id, amount, settings.bankName, settings.bankAccountNumber, settings.bankAccountHolder, reference, note, stamp, "sistem-otomatis", stamp);
      for (const item of ready) {
        db.prepare("UPDATE escrow_holds SET status='dicairkan', payout_id=?, updated_at=? WHERE kind=? AND ref_id=? AND status='siap_cair'")
          .run(payoutId, stamp, item.kind, item.ref_id);
      }
      audit(actor.id, "consultant.payout_auto_batch", payoutId, `${candidate.consultant_id}:${amount}:${reference}`);
    });
    if (amount > 0) {
      totalIdr += amount;
      payouts.push({
        id: payoutId,
        amountIdr: amount,
        bankName: settings.bankName,
        bankAccountNumber: settings.bankAccountNumber,
        bankAccountHolder: settings.bankAccountHolder,
        status: "terkirim",
        payoutMode: "otomatis",
        reference,
        adminNote: note,
        processedAt: stamp,
        createdAt: stamp,
      });
      notify({
        userId: candidate.owner_user_id,
        event: "consultant.payout_auto",
        title: "Dana dicairkan otomatis (simulasi)",
        body: `Saldo Rp${amount.toLocaleString("id-ID")} ke ${settings.bankName} (${settings.bankAccountNumber}) telah dicairkan otomatis dengan kode ${reference} (mode simulasi).`,
        link: "/portal-konsultan",
      });
    }
  }

  return { processed: payouts.length, totalIdr, skipped, payouts };
}

export const payoutDecisionSchema = z.strictObject({
  action: z.enum(["approve", "reject"]),
  transferReference: z.string().trim().max(60, "Nomor referensi transfer maksimal 60 karakter.").optional(),
  reason: z.string().trim().max(300, "Catatan/alasan maksimal 300 karakter.").optional(),
}).superRefine((input, ctx) => {
  if (input.action === "approve") {
    if (!input.transferReference || input.transferReference.trim().length < 3) {
      ctx.addIssue({ code: "custom", path: ["transferReference"], message: "Isi nomor bukti/referensi transfer bank minimal 3 karakter." });
    }
  } else if (!input.reason || input.reason.trim().length < 10) {
    ctx.addIssue({ code: "custom", path: ["reason"], message: "Tulis alasan penolakan minimal 10 karakter." });
  }
});

export function listPayoutsForAdmin(admin: SessionUser, status?: PayoutStatus): AdminPayoutView[] {
  if (admin.role !== "admin") throw forbidden("Halaman ini hanya untuk admin.");
  const sql = `
    SELECT p.*, c.name AS consultant_name, COALESCE(s.legal_name, '') AS legal_name, COALESCE(s.identity_number_masked, '') AS identity_number_masked
    FROM consultant_payouts p
    JOIN consultants c ON c.id = p.consultant_id
    LEFT JOIN consultant_settings s ON s.consultant_id = p.consultant_id
    ${status ? "WHERE p.status = ?" : ""}
    ORDER BY CASE p.status WHEN 'diproses' THEN 0 ELSE 1 END, p.created_at DESC
    LIMIT 200`;
  const raw = status ? getDb().prepare(sql).all(status) : getDb().prepare(sql).all();
  return rows<{
    id: string; consultant_id: string; consultant_name: string; legal_name: string; identity_number_masked: string;
    amount_idr: number; bank_name: string; bank_account_number: string; bank_account_holder: string;
    status: PayoutStatus; payout_mode?: PayoutMode; reference: string; admin_note: string | null; processed_at: string | null; created_at: string;
  }>(raw).map((item) => ({
    id: item.id,
    consultantId: item.consultant_id,
    consultantName: item.consultant_name,
    legalName: item.legal_name,
    identityNumberMasked: item.identity_number_masked,
    amountIdr: item.amount_idr,
    bankName: item.bank_name,
    bankAccountNumber: item.bank_account_number,
    bankAccountHolder: item.bank_account_holder,
    status: item.status,
    payoutMode: item.payout_mode ?? "manual",
    reference: item.reference,
    adminNote: item.admin_note ?? null,
    processedAt: item.processed_at ?? null,
    createdAt: item.created_at,
  }));
}

export function decideConsultantPayout(
  admin: SessionUser,
  payoutId: string,
  input: z.infer<typeof payoutDecisionSchema>,
): AdminPayoutView {
  if (admin.role !== "admin") throw forbidden("Hanya admin yang dapat memproses pencairan dana.");
  const found = row<{
    id: string; consultant_id: string; amount_idr: number; bank_name: string; bank_account_number: string;
    status: PayoutStatus;
  }>(getDb().prepare("SELECT id, consultant_id, amount_idr, bank_name, bank_account_number, status FROM consultant_payouts WHERE id=?").get(payoutId));
  if (!found) throw notFound("Permintaan pencairan");
  if (found.status !== "diproses") throw conflict("Permintaan pencairan ini sudah selesai diproses.");
  const stamp = nowIso();
  const note = input.reason?.trim() || null;
  const transferRef = input.transferReference?.trim() ?? "";

  transaction((db) => {
    if (input.action === "approve") {
      db.prepare(
        "UPDATE consultant_payouts SET status='terkirim', reference=?, admin_note=?, processed_at=?, processed_by=? WHERE id=? AND status='diproses'",
      ).run(transferRef, note, stamp, admin.id, payoutId);
      audit(admin.id, "consultant.payout_approve", payoutId, `${found.amount_idr}:${transferRef}`);
    } else {
      requireAdminReason(note ?? undefined);
      db.prepare(
        "UPDATE consultant_payouts SET status='ditolak', admin_note=?, processed_at=?, processed_by=? WHERE id=? AND status='diproses'",
      ).run(note, stamp, admin.id, payoutId);
      db.prepare("UPDATE escrow_holds SET status='siap_cair', payout_id=NULL, updated_at=? WHERE payout_id=?")
        .run(stamp, payoutId);
      audit(admin.id, "consultant.payout_reject", payoutId, note ?? undefined);
    }
  });

  const owner = getRecord(found.consultant_id)?.ownerUserId;
  if (owner) {
    if (input.action === "approve") {
      notify({
        userId: owner,
        event: "consultant.payout_approved",
        title: "Dana pencairan sudah ditransfer Admin",
        body: `Pencairan Rp${found.amount_idr.toLocaleString("id-ID")} ke ${found.bank_name} (${found.bank_account_number}) telah dikonfirmasi Admin dengan bukti referensi ${transferRef}.`,
        link: "/portal-konsultan",
        whatsapp: true,
      });
    } else {
      notify({
        userId: owner,
        event: "consultant.payout_rejected",
        title: "Permintaan pencairan ditolak & dikembalikan ke saldo",
        body: `Pencairan Rp${found.amount_idr.toLocaleString("id-ID")} belum dapat ditransfer: ${note}. Dana sudah dikembalikan utuh ke Saldo Siap Cair.`,
        link: "/portal-konsultan",
        whatsapp: true,
      });
    }
  }

  return listPayoutsForAdmin(admin).find((item) => item.id === payoutId)!;
}
