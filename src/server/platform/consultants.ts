import "server-only";
import { z } from "zod";

import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";
import { CONSULTANTS, findConsultant, type Consultant } from "@/features/sinara/consultants";
import { getVerificationChecklist } from "@/features/sinara/verification-checklist";
import { audit, getDb, nowIso, row, rows, transaction } from "@/server/platform/db";
import { openPrivateBytes, sealPrivateBytes } from "@/server/platform/crypto-envelope";
import { conflict, forbidden, invalid, notFound } from "@/server/platform/errors";
import { stripImageMetadata } from "@/server/platform/image-sanitize";
import { deleteObject, getObject, isObjectStorageConfigured, putObject } from "@/server/platform/object-storage";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";
import { adminReasonSchema, assertAdmin, confirmDeletion, permanentDeleteSchema } from "@/server/platform/admin-policy";
import { listVisibleDemos } from "@/server/platform/demo-consultants";
import { expireStale } from "@/server/platform/invoices";

export type ConsultantStatus = "pending" | "verified" | "rejected" | "suspended" | "archived";

type ConsultantRow = {
  id: string; owner_user_id: string; owner_phone?: string | null; status: ConsultantStatus; name: string; title: string; categories: string; experience_years: number;
  price_idr: number; city: string; online: number; in_person: number; bio: string; expertise: string; days: string; slots: string;
  credentials_note: string; profile_url: string | null; rejection_reason: string | null; photo_mime: string | null;
  created_at: string; updated_at: string; verified_at: string | null; has_photo?: number; rating?: number | null; review_count?: number;
  archived_at: string | null; archive_reason: string | null;
};

export type ConsultantDocumentKind = "ktp" | "cv" | "sertifikat" | "portofolio";

export type ConsultantDocumentMeta = {
  id: string;
  kind: ConsultantDocumentKind;
  label: string;
  mime: string;
  sizeBytes: number;
  createdAt: string;
};

export type ConsultantSettings = {
  acceptingClients: boolean;
  pauseNote: string;
  blockedDates: string[];
  maxDailyBookings: number;
  intakePrompt: string;
  legalName: string;
  identityNumberMasked: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  autoPayout: boolean;
};

export type ConsultantRecord = Consultant & {
  status: ConsultantStatus; ownerUserId: string; ownerPhone?: string | null; credentialsNote: string; profileUrl: string | null; rejectionReason: string | null;
  createdAt: string; updatedAt: string; verifiedAt: string | null;
  archivedAt: string | null; archiveReason: string | null;
  documents?: ConsultantDocumentMeta[];
  legalName?: string;
  identityNumberMasked?: string;
  bankName?: string;
  bankAccountNumberMasked?: string;
  bankAccountHolder?: string;
  hasBankAccount?: boolean;
};

const CATEGORY_IDS = CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]];
const SELECT = `SELECT c.*, u.phone AS owner_phone, (c.photo IS NOT NULL OR c.photo_storage_key IS NOT NULL) AS has_photo,
  (SELECT AVG(rating) FROM reviews r WHERE r.consultant_id=c.id AND r.hidden=0) AS rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.consultant_id=c.id AND r.hidden=0) AS review_count
  FROM consultants c
  LEFT JOIN users u ON u.id=c.owner_user_id`;

const DEFAULT_SETTINGS: ConsultantSettings = {
  acceptingClients: true,
  pauseNote: "",
  blockedDates: [],
  maxDailyBookings: 8,
  intakePrompt: "",
  legalName: "",
  identityNumberMasked: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountHolder: "",
  autoPayout: true,
};

type SettingsRow = {
  accepting_clients: number;
  pause_note: string;
  blocked_dates: string;
  max_daily_bookings: number;
  intake_prompt: string;
  legal_name: string;
  identity_number_masked: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  auto_payout?: number;
};

function maskBankAccountNumber(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 6) return "";
  return `${digits.slice(0, 2)}${"*".repeat(Math.max(2, digits.length - 6))}${digits.slice(-4)}`;
}

export function getConsultantSettings(consultantId: string): ConsultantSettings {
  const found = row<SettingsRow>(getDb().prepare("SELECT * FROM consultant_settings WHERE consultant_id=?").get(consultantId));
  if (!found) return { ...DEFAULT_SETTINGS, blockedDates: [] };
  return {
    acceptingClients: found.accepting_clients === 1,
    pauseNote: found.pause_note,
    blockedDates: JSON.parse(found.blocked_dates) as string[],
    maxDailyBookings: found.max_daily_bookings,
    intakePrompt: found.intake_prompt,
    legalName: found.legal_name,
    identityNumberMasked: found.identity_number_masked,
    bankName: found.bank_name,
    bankAccountNumber: found.bank_account_number,
    bankAccountHolder: found.bank_account_holder,
    autoPayout: (found.auto_payout ?? 1) === 1,
  };
}

export function listConsultantDocuments(consultantId: string): ConsultantDocumentMeta[] {
  return rows<{ id: string; kind: ConsultantDocumentKind; label: string; mime: string; size_bytes: number; created_at: string }>(
    getDb().prepare("SELECT id, kind, label, mime, size_bytes, created_at FROM consultant_documents WHERE consultant_id=? ORDER BY created_at DESC").all(consultantId),
  ).map((item) => ({
    id: item.id,
    kind: item.kind,
    label: item.label,
    mime: item.mime,
    sizeBytes: item.size_bytes,
    createdAt: item.created_at,
  }));
}

function toRecord(value: ConsultantRow): ConsultantRecord {
  const count = Number(value.review_count ?? 0);
  const settings = getConsultantSettings(value.id);
  const documents = listConsultantDocuments(value.id);
  return {
    id: value.id, name: value.name, title: value.title, categories: JSON.parse(value.categories) as CategoryId[],
    experienceYears: value.experience_years, rating: count > 0 ? Math.round(Number(value.rating) * 10) / 10 : 0, reviews: count,
    priceIdr: value.price_idr, city: value.city, online: value.online === 1, inPerson: value.in_person === 1, real: true,
    photoUrl: value.has_photo ? `/api/consultants/${value.id}/photo` : null, bio: value.bio,
    expertise: JSON.parse(value.expertise) as string[], days: JSON.parse(value.days) as number[], slots: JSON.parse(value.slots) as string[],
    acceptingClients: settings.acceptingClients,
    pauseNote: settings.pauseNote,
    blockedDates: settings.blockedDates,
    maxDailyBookings: settings.maxDailyBookings,
    intakePrompt: settings.intakePrompt,
    hasVerifiedDocs: documents.length > 0,
    status: value.archived_at ? "archived" : value.status, ownerUserId: value.owner_user_id, ownerPhone: value.owner_phone ?? null, credentialsNote: value.credentials_note, profileUrl: value.profile_url,
    rejectionReason: value.rejection_reason, createdAt: value.created_at, updatedAt: value.updated_at, verifiedAt: value.verified_at,
    archivedAt: value.archived_at, archiveReason: value.archive_reason,
    documents,
    legalName: settings.legalName,
    identityNumberMasked: settings.identityNumberMasked,
    bankName: settings.bankName,
    bankAccountNumberMasked: maskBankAccountNumber(settings.bankAccountNumber),
    bankAccountHolder: settings.bankAccountHolder,
    hasBankAccount: Boolean(settings.bankName.trim() && settings.bankAccountNumber.trim() && settings.bankAccountHolder.trim()),
  };
}

// Bagian profil yang boleh dilihat publik: tanpa catatan kredensial, dokumen, identitas KTP/rekening, nomor HP, alasan penolakan, atau pemilik.
export function toPublic(record: ConsultantRecord): Consultant {
  const {
    status, ownerUserId, ownerPhone, credentialsNote, profileUrl, rejectionReason, createdAt, updatedAt, verifiedAt,
    archivedAt, archiveReason, documents, legalName, identityNumberMasked, bankName, bankAccountNumberMasked, bankAccountHolder, hasBankAccount,
    ...publicPart
  } = record;
  void status; void ownerUserId; void ownerPhone; void credentialsNote; void profileUrl; void rejectionReason; void createdAt; void updatedAt; void verifiedAt;
  void archivedAt; void archiveReason; void documents; void legalName; void identityNumberMasked; void bankName; void bankAccountNumberMasked; void bankAccountHolder; void hasBankAccount;
  return publicPart;
}

export const applicationSchema = z.strictObject({
  name: z.string().trim().min(3, "Nama tampilan minimal 3 karakter.").max(80, "Nama tampilan maksimal 80 karakter."),
  title: z.string().trim().min(5, "Judul profesi minimal 5 karakter.").max(80, "Judul profesi maksimal 80 karakter."),
  categories: z.array(z.enum(CATEGORY_IDS)).min(1, "Pilih minimal satu bidang.").max(3, "Pilih maksimal tiga bidang.").refine((list) => new Set(list).size === list.length, "Bidang tidak boleh ganda."),
  experienceYears: z.number().int().min(0, "Pengalaman tidak boleh negatif.").max(60, "Pengalaman maksimal 60 tahun."),
  priceIdr: z.number().int().min(10000, "Tarif minimal Rp10.000 per sesi.").max(10000000, "Tarif maksimal Rp10.000.000 per sesi."),
  city: z.string().trim().min(2, "Kota minimal 2 karakter.").max(60, "Kota maksimal 60 karakter."),
  online: z.boolean(),
  inPerson: z.boolean(),
  bio: z.string().trim().min(40, "Perkenalan minimal 40 karakter.").max(800, "Perkenalan maksimal 800 karakter."),
  expertise: z.array(z.string().trim().min(2, "Keahlian minimal 2 karakter.").max(40, "Keahlian maksimal 40 karakter.")).min(1, "Isi minimal satu keahlian.").max(6, "Keahlian maksimal 6."),
  days: z.array(z.number().int().min(0).max(6)).min(1, "Pilih minimal satu hari praktik.").max(7).refine((list) => new Set(list).size === list.length, "Hari tidak boleh ganda."),
  slots: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam sesi harus berformat HH:MM.")).min(1, "Isi minimal satu jam sesi.").max(8, "Jam sesi maksimal 8.").refine((list) => new Set(list).size === list.length, "Jam sesi tidak boleh ganda."),
  credentialsNote: z.string().trim().min(20, "Jelaskan pendidikan, sertifikasi, atau pengalamanmu (minimal 20 karakter).").max(600, "Catatan kredensial maksimal 600 karakter."),
  profileUrl: z.string().trim().max(200).refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), "Tautan profil harus diawali http:// atau https://.").optional(),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

export function getByOwner(userId: string): ConsultantRecord | undefined {
  const found = row<ConsultantRow>(getDb().prepare(`${SELECT} WHERE c.owner_user_id=?`).get(userId));
  return found ? toRecord(found) : undefined;
}

export function getRecord(id: string): ConsultantRecord | undefined {
  const found = row<ConsultantRow>(getDb().prepare(`${SELECT} WHERE c.id=?`).get(id));
  return found ? toRecord(found) : undefined;
}

export function listVerified(): Consultant[] {
  return rows<ConsultantRow>(getDb().prepare(`${SELECT} WHERE c.status='verified' AND c.archived_at IS NULL
    AND EXISTS (SELECT 1 FROM users u WHERE u.id=c.owner_user_id AND u.status='active') ORDER BY c.verified_at DESC`).all()).map(toRecord).map(toPublic);
}

export function listPublicConsultants(): Consultant[] {
  return [...listVerified(), ...listVisibleDemos()];
}

// Mencari konsultan yang boleh dipesan: profil contoh bawaan atau profil nyata berstatus terverifikasi.
export function resolveBookable(id: string): Consultant | undefined {
  const demo = listVisibleDemos().find((item) => item.id === id);
  if (demo) return demo;
  const record = getRecord(id);
  const activeOwner = record && getDb().prepare("SELECT 1 FROM users WHERE id=? AND status='active'").get(record.ownerUserId);
  return record && record.status === "verified" && activeOwner ? toPublic(record) : undefined;
}

export function isDemoConsultant(id: string): boolean {
  return findConsultant(id) !== undefined;
}

export function saveApplication(user: SessionUser, input: ApplicationInput): ConsultantRecord {
  if (user.role !== "konsultan") throw forbidden("Hanya akun konsultan yang dapat mengisi profil konsultan.");
  const profileUrl = input.profileUrl?.trim() || null;
  const values = [
    input.name, input.title, JSON.stringify(input.categories), input.experienceYears, input.priceIdr, input.city, input.online ? 1 : 0, input.inPerson ? 1 : 0,
    input.bio, JSON.stringify(input.expertise.map((item) => item.trim())), JSON.stringify([...input.days].sort()), JSON.stringify([...input.slots].sort()),
    input.credentialsNote, profileUrl,
  ] as const;
  return transaction((db) => {
    const existing = getByOwner(user.id);
    if (existing?.status === "suspended" || existing?.status === "archived") throw forbidden("Profil ditangguhkan atau diarsipkan. Hubungi admin.");
    const now = nowIso();
    if (!existing) {
      const id = `k-${crypto.randomUUID()}`;
      db.prepare(`INSERT INTO consultants (id,owner_user_id,status,name,title,categories,experience_years,price_idr,city,online,in_person,bio,expertise,days,slots,credentials_note,profile_url,created_at,updated_at)
        VALUES (?,?,'pending',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, user.id, ...values, now, now);
      audit(user.id, "consultant.apply", id);
      for (const admin of rows<{ id: string }>(db.prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all())) {
        notify({ userId: admin.id, event: "consultant.pending", title: "Pengajuan konsultan baru", body: `${input.name} mengajukan profil konsultan untuk diverifikasi.`, link: "/admin", email: false });
      }
      return getRecord(id)!;
    }
    // Mengubah bidang atau kredensial pada profil terverifikasi memerlukan verifikasi ulang.
    const sensitive = existing.credentialsNote !== input.credentialsNote || JSON.stringify([...existing.categories].sort()) !== JSON.stringify([...input.categories].sort());
    const status: ConsultantStatus = existing.status === "rejected" || (existing.status === "verified" && sensitive) ? "pending" : existing.status;
    db.prepare(`UPDATE consultants SET name=?,title=?,categories=?,experience_years=?,price_idr=?,city=?,online=?,in_person=?,bio=?,expertise=?,days=?,slots=?,credentials_note=?,profile_url=?,
      status=?, rejection_reason=CASE WHEN ?='pending' THEN NULL ELSE rejection_reason END, updated_at=? WHERE id=?`)
      .run(...values, status, status, now, existing.id);
    audit(user.id, "consultant.update", existing.id, status);
    return getRecord(existing.id)!;
  });
}

const MAX_PHOTO_BYTES = 400 * 1024;

export function sniffImage(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length > 12 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function setPhoto(user: SessionUser, bytes: Uint8Array): Promise<void> {
  const record = getByOwner(user.id);
  if (!record) throw notFound("Profil konsultan");
  if (record.status === "suspended" || record.status === "archived") throw forbidden("Profil ditangguhkan atau diarsipkan.");
  if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) throw invalid(`Foto harus berukuran 1 sampai ${MAX_PHOTO_BYTES / 1024} KB.`);
  const mime = sniffImage(bytes);
  if (!mime) throw invalid("Foto harus berformat PNG, JPEG, atau WebP.");
  const cleaned = stripImageMetadata(bytes, mime);

  if (isObjectStorageConfigured()) {
    const storageKey = `consultant-photos/${record.id}`;
    await putObject(storageKey, cleaned, mime);
    transaction((db) => {
      db.prepare("UPDATE consultants SET photo=NULL, photo_mime=?, photo_storage_key=?, updated_at=? WHERE id=?").run(mime, storageKey, nowIso(), record.id);
      audit(user.id, "consultant.photo", record.id, "b2");
    });
    return;
  }

  transaction((db) => {
    db.prepare("UPDATE consultants SET photo=?, photo_mime=?, photo_storage_key=NULL, updated_at=? WHERE id=?").run(cleaned, mime, nowIso(), record.id);
    audit(user.id, "consultant.photo", record.id);
  });
}

export async function getPhoto(id: string, viewer: SessionUser | null): Promise<{ bytes: Uint8Array; mime: string; isPublic: boolean } | undefined> {
  const found = row<{ photo: Uint8Array | null; photo_mime: string | null; photo_storage_key: string | null; status: string; owner_user_id: string }>(
    getDb().prepare("SELECT photo, photo_mime, photo_storage_key, status, owner_user_id FROM consultants WHERE id=?").get(id),
  );
  if (!found?.photo_mime || (!found.photo && !found.photo_storage_key)) return undefined;
  const isPublic = resolveBookable(id) !== undefined;
  if (!isPublic && !(viewer && (viewer.role === "admin" || viewer.id === found.owner_user_id))) return undefined;
  if (found.photo_storage_key) {
    const remote = await getObject(found.photo_storage_key);
    if (!remote) return undefined;
    return { bytes: remote, mime: found.photo_mime, isPublic };
  }
  return { bytes: new Uint8Array(found.photo!), mime: found.photo_mime, isPublic };
}

export function listForAdmin(status?: ConsultantStatus): ConsultantRecord[] {
  const list = status
    ? rows<ConsultantRow>(getDb().prepare(`${SELECT} WHERE CASE WHEN c.archived_at IS NOT NULL THEN 'archived' ELSE c.status END=? ORDER BY c.updated_at DESC`).all(status))
    : rows<ConsultantRow>(getDb().prepare(`${SELECT} ORDER BY CASE c.status WHEN 'pending' THEN 0 ELSE 1 END, c.updated_at DESC`).all());
  return list.map(toRecord);
}

export const reviewActionSchema = z.strictObject({
  action: z.enum(["approve", "reject", "suspend", "reinstate", "archive", "restore"]),
  reason: z.string().trim().max(300, "Alasan maksimal 300 karakter.").optional(),
}).superRefine((input, context) => {
  if (input.action !== "approve" && !adminReasonSchema.safeParse(input.reason).success) {
    context.addIssue({ code: "custom", path: ["reason"], message: "Tulis alasan minimal 10 karakter." });
  }
});

export function decideConsultant(admin: SessionUser, id: string, input: z.infer<typeof reviewActionSchema>): ConsultantRecord {
  assertAdmin(admin);
  if (input.action === "archive") expireStale();
  const reason = input.action === "approve" ? null : adminReasonSchema.parse(input.reason);
  transaction((db) => {
    const record = getRecord(id);
    if (!record) throw notFound("Konsultan");
    if (input.action === "archive") {
      if (record.status === "archived") throw conflict("Profil sudah diarsipkan.");
      const active = db.prepare(`SELECT 1 FROM bookings WHERE consultant_id=? AND status IN ('menunggu_pembayaran','menunggu','dikonfirmasi')
        UNION ALL SELECT 1 FROM orders WHERE consultant_id=? AND status IN ('menunggu_pembayaran','menunggu','diproses') LIMIT 1`).get(id, id);
      if (active) throw conflict("Masih ada janji atau pesanan aktif. Selesaikan atau batalkan dulu. Gunakan Tangguhkan untuk menghentikan pemesanan baru.");
      db.prepare("UPDATE consultants SET archived_at=?, archive_reason=?, updated_at=? WHERE id=?").run(nowIso(), reason, nowIso(), id);
    } else if (input.action === "restore") {
      if (record.status !== "archived") throw conflict("Hanya profil yang diarsipkan yang dapat dipulihkan.");
      if (!db.prepare("SELECT 1 FROM users WHERE id=? AND status='active'").get(record.ownerUserId)) throw conflict("Aktifkan akun pemilik terlebih dahulu. Akun yang sudah dihapus tidak dapat dipulihkan.");
      db.prepare("UPDATE consultants SET archived_at=NULL, archive_reason=NULL, updated_at=? WHERE id=?").run(nowIso(), id);
    } else {
      const next = {
        approve: { to: "verified", from: ["pending", "rejected"] },
        reject: { to: "rejected", from: ["pending", "verified"] },
        suspend: { to: "suspended", from: ["verified", "pending", "rejected"] },
        reinstate: { to: "verified", from: ["suspended"] },
      } as const;
      const rule = next[input.action];
      if (!(rule.from as readonly ConsultantStatus[]).includes(record.status)) throw conflict(`Status saat ini (${record.status}) tidak dapat diubah dengan tindakan ini.`);
      if (rule.to === "verified" && !db.prepare("SELECT 1 FROM users WHERE id=? AND status='active'").get(record.ownerUserId)) throw conflict("Akun pemilik tidak aktif.");
      if (input.action === "approve") {
        const checklist = getVerificationChecklist(record);
        if (!checklist.ready) {
          throw conflict(`Syarat verifikasi wajib belum lengkap: ${checklist.missing.map((item) => item.label).join("; ")}. Minta konsultan melengkapinya terlebih dahulu.`);
        }
      }
      db.prepare("UPDATE consultants SET status=?, rejection_reason=?, verified_at=CASE WHEN ?='verified' THEN COALESCE(verified_at, ?) ELSE verified_at END, updated_at=? WHERE id=?")
        .run(rule.to, rule.to === "verified" ? null : reason, rule.to, nowIso(), nowIso(), id);
    }
    audit(admin.id, `consultant.${input.action}`, id, reason ?? undefined);
    const messages: Record<typeof input.action, [string, string]> = {
      approve: ["Profil konsultanmu terverifikasi", "Profilmu kini tampil di Cari Konsultan dan dapat dipesan."],
      reject: ["Pengajuan konsultan perlu diperbaiki", `Admin meminta perbaikan: ${reason}`],
      suspend: ["Profil konsultanmu ditangguhkan", `Pemesanan baru dihentikan. Kamu tetap dapat menangani sesi lama. Alasan: ${reason}`],
      reinstate: ["Profil konsultanmu aktif kembali", `Penangguhan dicabut. Alasan: ${reason}`],
      archive: ["Profil konsultanmu diarsipkan", `Profil tidak ditampilkan. Riwayat dan ulasan tetap tersimpan. Alasan: ${reason}`],
      restore: ["Profil konsultanmu dipulihkan", `Status sebelum arsip dikembalikan. Alasan: ${reason}`],
    };
    notify({ userId: record.ownerUserId, event: `consultant.${input.action}`, title: messages[input.action][0], body: messages[input.action][1], link: "/portal-konsultan", whatsapp: true });
  });
  return getRecord(id)!;
}

export const demoIds: readonly string[] = CONSULTANTS.map((item) => item.id);

export const consultantDeleteSchema = permanentDeleteSchema.extend({ purpose: z.enum(["test", "duplicate"]) });

export function removeConsultant(admin: SessionUser, id: string, input: z.infer<typeof consultantDeleteSchema>): void {
  assertAdmin(admin);
  transaction((tx) => {
    const record = getRecord(id);
    if (!record) throw notFound("Konsultan");
    confirmDeletion(record.name, input.confirmationName);
    if (record.status !== "archived") throw conflict("Arsipkan profil terlebih dahulu. Hapus permanen hanya untuk profil uji atau duplikat tanpa riwayat.");
    const related = tx.prepare(`SELECT 1 FROM bookings WHERE consultant_id=?
      UNION ALL SELECT 1 FROM orders WHERE consultant_id=?
      UNION ALL SELECT 1 FROM reviews WHERE consultant_id=?
      UNION ALL SELECT 1 FROM conversations WHERE consultant_id=?
      UNION ALL SELECT 1 FROM answers WHERE consultant_id=?
      UNION ALL SELECT 1 FROM consulting_services WHERE consultant_id=?
      UNION ALL SELECT 1 FROM shop_products WHERE consultant_id=?
      UNION ALL SELECT 1 FROM consultant_payouts WHERE consultant_id=?
      UNION ALL SELECT 1 FROM reports WHERE target_type='consultant' AND target_id=? LIMIT 1`).get(id, id, id, id, id, id, id, id, id);
    if (related) throw conflict("Profil memiliki riwayat, laporan, atau jasa terkait dan tidak boleh dihapus permanen. Biarkan tetap di arsip.");
    tx.prepare("DELETE FROM consultants WHERE id=?").run(id);
    audit(admin.id, "consultant.delete", id, `${input.purpose}: ${input.reason}`);
    notify({ userId: record.ownerUserId, event: "consultant.delete", title: "Profil konsultanmu dihapus", body: `Admin menghapus profil uji/duplikat tanpa riwayat. Akun loginmu tetap ada. Alasan: ${input.reason}`, link: "/portal-konsultan", whatsapp: true });
  });
}

export const consultantSettingsSchema = z.strictObject({
  acceptingClients: z.boolean(),
  pauseNote: z.string().trim().max(160, "Catatan istirahat maksimal 160 karakter.").default(""),
  blockedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."))
    .max(60, "Maksimal 60 tanggal cuti.")
    .refine((list) => new Set(list).size === list.length, "Tanggal cuti tidak boleh ganda."),
  maxDailyBookings: z.number().int().min(1, "Minimal 1 sesi per hari.").max(8, "Maksimal 8 sesi per hari."),
  intakePrompt: z.string().trim().max(300, "Pertanyaan pra-konsultasi maksimal 300 karakter.").default(""),
  legalName: z.string().trim().max(80, "Nama sesuai KTP maksimal 80 karakter.").default(""),
  identityNumber: z.string().trim().max(24).optional(),
  bankName: z.string().trim().max(40, "Nama bank maksimal 40 karakter.").default(""),
  bankAccountNumber: z.string().trim().max(30).refine((val) => val === "" || /^\d{6,24}$/.test(val), "Nomor rekening harus 6 sampai 24 angka.").default(""),
  bankAccountHolder: z.string().trim().max(80, "Nama pemilik rekening maksimal 80 karakter.").default(""),
  autoPayout: z.boolean().default(true),
}).superRefine((input, ctx) => {
  if (input.bankAccountHolder && input.legalName && input.bankAccountHolder.toLowerCase() !== input.legalName.toLowerCase()) {
    ctx.addIssue({
      code: "custom",
      path: ["bankAccountHolder"],
      message: "Nama pemilik rekening wajib sama persis dengan nama lengkap sesuai KTP.",
    });
  }
  if (input.identityNumber && input.identityNumber !== "" && !/^\d{16}$/.test(input.identityNumber)) {
    ctx.addIssue({
      code: "custom",
      path: ["identityNumber"],
      message: "Nomor Induk Kependudukan (KTP) harus tepat 16 angka.",
    });
  }
});

function maskIdentityNumber(nik: string): string {
  const digits = nik.replace(/\D/g, "");
  if (digits.length !== 16) return "";
  return `${digits.slice(0, 4)}********${digits.slice(12)}`;
}

export function saveConsultantSettings(user: SessionUser, input: z.infer<typeof consultantSettingsSchema>): ConsultantSettings {
  if (user.role !== "konsultan") throw forbidden("Hanya akun konsultan yang dapat mengatur praktik.");
  const own = getByOwner(user.id);
  if (!own) throw notFound("Isi dan simpan profil konsultan terlebih dahulu.");
  if (own.status === "suspended" || own.status === "archived") throw forbidden("Profil ditangguhkan atau diarsipkan.");
  const current = getConsultantSettings(own.id);
  const maskedNik = input.identityNumber ? maskIdentityNumber(input.identityNumber) : current.identityNumberMasked;
  const sortedDates = [...input.blockedDates].sort();
  const stamp = nowIso();
  transaction((db) => {
    db.prepare(
      `INSERT INTO consultant_settings
       (consultant_id,accepting_clients,pause_note,blocked_dates,max_daily_bookings,intake_prompt,legal_name,identity_number_masked,bank_name,bank_account_number,bank_account_holder,auto_payout,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(consultant_id) DO UPDATE SET
         accepting_clients=excluded.accepting_clients,
         pause_note=excluded.pause_note,
         blocked_dates=excluded.blocked_dates,
         max_daily_bookings=excluded.max_daily_bookings,
         intake_prompt=excluded.intake_prompt,
         legal_name=excluded.legal_name,
         identity_number_masked=excluded.identity_number_masked,
         bank_name=excluded.bank_name,
         bank_account_number=excluded.bank_account_number,
         bank_account_holder=excluded.bank_account_holder,
         auto_payout=excluded.auto_payout,
         updated_at=excluded.updated_at`,
    ).run(
      own.id, input.acceptingClients ? 1 : 0, input.pauseNote, JSON.stringify(sortedDates), input.maxDailyBookings,
      input.intakePrompt, input.legalName, maskedNik, input.bankName, input.bankAccountNumber, input.bankAccountHolder, input.autoPayout ? 1 : 0, stamp,
    );
    audit(user.id, "consultant.settings", own.id, input.acceptingClients ? "aktif" : "istirahat");
  });
  return getConsultantSettings(own.id);
}

const MAX_DOC_BYTES = 1024 * 1024;
const MAX_DOCS_PER_CONSULTANT = 8;

export function sniffDocument(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | "application/pdf" | null {
  const image = sniffImage(bytes);
  if (image) return image;
  if (bytes.length > 8 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return "application/pdf";
  }
  return null;
}

export const documentMetaQuerySchema = z.strictObject({
  kind: z.enum(["ktp", "cv", "sertifikat", "portofolio"]),
  label: z.string().trim().min(3, "Nama dokumen minimal 3 karakter.").max(80, "Nama dokumen maksimal 80 karakter."),
});

export async function addConsultantDocument(
  user: SessionUser,
  meta: z.infer<typeof documentMetaQuerySchema>,
  bytes: Uint8Array,
): Promise<ConsultantDocumentMeta> {
  if (user.role !== "konsultan") throw forbidden("Hanya konsultan yang dapat mengunggah bukti verifikasi.");
  const own = getByOwner(user.id);
  if (!own) throw notFound("Simpan profil konsultan terlebih dahulu sebelum mengunggah dokumen.");
  if (own.status === "suspended" || own.status === "archived") throw forbidden("Profil ditangguhkan atau diarsipkan.");
  if (bytes.length === 0 || bytes.length > MAX_DOC_BYTES) throw invalid(`Dokumen harus berukuran 1 KB sampai ${MAX_DOC_BYTES / 1024} KB.`);
  const detectedMime = sniffDocument(bytes);
  if (!detectedMime) throw invalid("Dokumen harus berformat PDF, PNG, JPEG, atau WebP asli.");
  if (meta.kind === "cv" && detectedMime !== "application/pdf") {
    throw invalid("Daftar Riwayat Hidup (Curriculum Vitae / CV) wajib berformat PDF.");
  }
  const existingCount = Number((getDb().prepare("SELECT COUNT(*) AS n FROM consultant_documents WHERE consultant_id=?").get(own.id) as { n: number }).n);
  if (existingCount >= MAX_DOCS_PER_CONSULTANT) {
    throw conflict(`Maksimal ${MAX_DOCS_PER_CONSULTANT} dokumen bukti. Hapus dokumen lama bila ingin mengganti.`);
  }
  const sealedBytes = sealPrivateBytes(bytes);
  const id = `doc-${crypto.randomUUID()}`;
  const stamp = nowIso();
  const storageKey = isObjectStorageConfigured() ? `consultant-docs/${own.id}/${id}` : null;

  if (storageKey) {
    await putObject(storageKey, sealedBytes, "application/octet-stream");
  }

  try {
    transaction((db) => {
      const count = Number((db.prepare("SELECT COUNT(*) AS n FROM consultant_documents WHERE consultant_id=?").get(own.id) as { n: number }).n);
      if (count >= MAX_DOCS_PER_CONSULTANT) {
        throw conflict(`Maksimal ${MAX_DOCS_PER_CONSULTANT} dokumen bukti. Hapus dokumen lama bila ingin mengganti.`);
      }
      db.prepare(
        "INSERT INTO consultant_documents (id,consultant_id,kind,label,mime,bytes,storage_key,size_bytes,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      ).run(id, own.id, meta.kind, meta.label, detectedMime, storageKey ? new Uint8Array(0) : sealedBytes, storageKey, bytes.length, stamp);
      audit(user.id, "consultant.document_upload", own.id, `${meta.kind}:${meta.label}${storageKey ? ":b2" : ""}`);
    });
  } catch (error) {
    if (storageKey) await deleteObject(storageKey).catch(() => undefined);
    throw error;
  }
  return { id, kind: meta.kind, label: meta.label, mime: detectedMime, sizeBytes: bytes.length, createdAt: stamp };
}

export async function getConsultantDocumentFile(
  viewer: SessionUser,
  docId: string,
): Promise<{ bytes: Uint8Array; mime: string; filename: string }> {
  const found = row<{ id: string; consultant_id: string; kind: string; label: string; mime: string; bytes: Uint8Array; storage_key: string | null }>(
    getDb().prepare("SELECT id, consultant_id, kind, label, mime, bytes, storage_key FROM consultant_documents WHERE id=?").get(docId),
  );
  if (!found) throw notFound("Dokumen");
  const ownerId = getRecord(found.consultant_id)?.ownerUserId;
  if (viewer.role !== "admin" && viewer.id !== ownerId) throw forbidden("Dokumen verifikasi bersifat rahasia untuk pemilik dan Admin.");
  const ext = found.mime === "application/pdf" ? "pdf" : found.mime === "image/png" ? "png" : found.mime === "image/webp" ? "webp" : "jpg";
  const safeName = found.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || found.kind;
  const sealedBytes = found.storage_key ? await getObject(found.storage_key) : new Uint8Array(found.bytes);
  if (!sealedBytes || sealedBytes.length === 0) throw notFound("Berkas dokumen");
  const plainBytes = openPrivateBytes(sealedBytes);
  return { bytes: plainBytes, mime: found.mime, filename: `${found.kind}-${safeName}.${ext}` };
}

export async function removeConsultantDocument(user: SessionUser, docId: string): Promise<void> {
  const own = getByOwner(user.id);
  if (!own) throw notFound("Profil konsultan");
  if (own.status === "suspended" || own.status === "archived") throw forbidden("Profil ditangguhkan atau diarsipkan.");
  let deletedKey: string | null = null;
  transaction((db) => {
    const found = row<{ id: string; kind: ConsultantDocumentKind; label: string; storage_key: string | null }>(
      db.prepare("SELECT id, kind, label, storage_key FROM consultant_documents WHERE id=? AND consultant_id=?").get(docId, own.id),
    );
    if (!found) throw notFound("Dokumen");
    if (own.status === "verified") {
      if (found.kind === "ktp") {
        const ktpCount = Number((db.prepare("SELECT COUNT(*) AS n FROM consultant_documents WHERE consultant_id=? AND kind='ktp'").get(own.id) as { n: number }).n);
        if (ktpCount <= 1) throw conflict("Konsultan terverifikasi harus menyisakan minimal satu dokumen KTP, atau unggah pengganti terlebih dahulu.");
      } else if (found.kind === "cv") {
        const cvCount = Number((db.prepare("SELECT COUNT(*) AS n FROM consultant_documents WHERE consultant_id=? AND kind='cv' AND mime='application/pdf'").get(own.id) as { n: number }).n);
        if (cvCount <= 1) throw conflict("Konsultan terverifikasi harus menyisakan minimal satu Daftar Riwayat Hidup (CV) PDF, atau unggah pengganti terlebih dahulu.");
      } else {
        const proofCount = Number((db.prepare("SELECT COUNT(*) AS n FROM consultant_documents WHERE consultant_id=? AND kind IN ('sertifikat','portofolio')").get(own.id) as { n: number }).n);
        if (proofCount <= 1) throw conflict("Konsultan terverifikasi harus menyisakan minimal satu bukti keahlian (sertifikat/ijazah atau portofolio), atau unggah pengganti terlebih dahulu.");
      }
    }
    deletedKey = found.storage_key;
    db.prepare("DELETE FROM consultant_documents WHERE id=?").run(docId);
    audit(user.id, "consultant.document_delete", own.id, found.label);
  });
  if (deletedKey) {
    await deleteObject(deletedKey).catch(() => undefined);
  }
}
