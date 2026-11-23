import "server-only";
import { z } from "zod";

import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";
import { findConsultant } from "@/features/sinara/consultants";
import { SERVICES, type ServiceItem } from "@/features/sinara/services";
import { assertAdmin, confirmDeletion, type permanentDeleteSchema } from "@/server/platform/admin-policy";
import type { SessionUser } from "@/server/platform/auth";
import { getByOwner, getRecord, resolveBookable, toPublic } from "@/server/platform/consultants";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { conflict, forbidden, invalid, notFound } from "@/server/platform/errors";

type ServiceRow = {
  id: string; title: string; consultant_id: string; category: CategoryId; price_idr: number; lead_time_days: number;
  summary: string; deliverables: string; needs: string; published: number;
};

const categoryIds = CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]];
export const serviceInputSchema = z.strictObject({
  title: z.string().trim().min(5).max(120),
  consultantId: z.string().min(1).max(80),
  category: z.enum(categoryIds),
  priceIdr: z.number().int().min(10000).max(50_000_000),
  leadTimeDays: z.number().int().min(1).max(365),
  summary: z.string().trim().min(20).max(600),
  deliverables: z.array(z.string().trim().min(3).max(200)).min(1).max(10),
  needs: z.array(z.string().trim().min(3).max(200)).min(1).max(10),
  published: z.boolean(),
});
export type ServiceInput = z.infer<typeof serviceInputSchema>;

function ensureSeeded(): void {
  if (getDb().prepare("SELECT 1 FROM app_meta WHERE key='services_seeded'").get()) return;
  transaction((db) => {
    const now = nowIso();
    const insert = db.prepare(`INSERT OR IGNORE INTO consulting_services
      (id,title,consultant_id,category,price_idr,lead_time_days,summary,deliverables,needs,published,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,1,?,?)`);
    for (const service of SERVICES) insert.run(service.id, service.title, service.consultantId, service.category, service.priceIdr, service.leadTimeDays, service.summary, JSON.stringify(service.deliverables), JSON.stringify(service.needs), now, now);
    db.prepare("INSERT OR IGNORE INTO app_meta (key,value) VALUES ('services_seeded','true')").run();
  });
}

function toItem(value: ServiceRow): ServiceItem {
  const record = getRecord(value.consultant_id);
  return {
    id: value.id, title: value.title, consultantId: value.consultant_id, category: value.category,
    priceIdr: value.price_idr, leadTimeDays: value.lead_time_days, summary: value.summary,
    deliverables: JSON.parse(value.deliverables) as string[], needs: JSON.parse(value.needs) as string[],
    published: value.published === 1,
    consultant: record ? toPublic(record) : findConsultant(value.consultant_id),
  };
}

export function listServices(includeHidden = false): ServiceItem[] {
  ensureSeeded();
  return rows<ServiceRow>(getDb().prepare("SELECT * FROM consulting_services ORDER BY created_at, rowid").all())
    .filter((item) => includeHidden || (item.published === 1 && resolveBookable(item.consultant_id)))
    .map(toItem);
}

export function getService(id: string, includeHidden = false): ServiceItem | undefined {
  ensureSeeded();
  const found = row<ServiceRow>(getDb().prepare("SELECT * FROM consulting_services WHERE id=?").get(id));
  if (!found || (!includeHidden && (found.published !== 1 || !resolveBookable(found.consultant_id)))) return undefined;
  return toItem(found);
}

export function listOwnedServices(user: SessionUser): ServiceItem[] {
  if (user.role !== "konsultan") throw forbidden("Hanya akun konsultan yang dapat mengelola jasa sendiri.");
  const own = getByOwner(user.id);
  return own ? listServices(true).filter((item) => item.consultantId === own.id) : [];
}

export function saveService(user: SessionUser, input: ServiceInput, id?: string): ServiceItem {
  if (user.role !== "admin" && user.role !== "konsultan") throw forbidden();
  ensureSeeded();
  const savedId = id ?? `svc-${newId()}`;
  transaction((db) => {
    const existing = id ? row<{ consultant_id: string }>(db.prepare("SELECT consultant_id FROM consulting_services WHERE id=?").get(id)) : undefined;
    if (id && !existing) throw notFound("Jasa");
    if (user.role !== "admin") {
      const own = getByOwner(user.id);
      if (!own || own.id !== input.consultantId || (existing && existing.consultant_id !== own.id)) throw forbidden("Konsultan hanya boleh mengelola jasanya sendiri.");
      if (own.status === "archived" || own.status === "suspended") throw forbidden("Profil ditangguhkan atau diarsipkan. Jasa tidak dapat diubah.");
    }
    const consultant = findConsultant(input.consultantId) ?? getRecord(input.consultantId);
    if (!consultant) throw notFound("Konsultan");
    if (!consultant.categories.includes(input.category)) throw invalid("Bidang jasa harus sesuai bidang konsultan.");
    if (input.published && !resolveBookable(input.consultantId)) throw conflict("Konsultan belum tersedia untuk pemesanan. Simpan jasa sebagai tersembunyi atau aktifkan profilnya dahulu.");
    const now = nowIso();
    db.prepare(`INSERT INTO consulting_services (id,title,consultant_id,category,price_idr,lead_time_days,summary,deliverables,needs,published,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title, consultant_id=excluded.consultant_id, category=excluded.category,
      price_idr=excluded.price_idr, lead_time_days=excluded.lead_time_days, summary=excluded.summary, deliverables=excluded.deliverables,
      needs=excluded.needs, published=excluded.published, updated_at=excluded.updated_at`)
      .run(savedId, input.title, input.consultantId, input.category, input.priceIdr, input.leadTimeDays, input.summary, JSON.stringify(input.deliverables), JSON.stringify(input.needs), input.published ? 1 : 0, now, now);
    audit(user.id, id ? "service.update" : "service.create", savedId, input.published ? "Tampil" : "Disembunyikan");
  });
  return getService(savedId, true)!;
}

export function deleteService(admin: SessionUser, id: string, input: z.infer<typeof permanentDeleteSchema>): void {
  assertAdmin(admin);
  ensureSeeded();
  transaction((db) => {
    const service = getService(id, true);
    if (!service) throw notFound("Jasa");
    confirmDeletion(service.title, input.confirmationName);
    if (service.published) throw conflict("Sembunyikan jasa terlebih dahulu sebelum menghapus permanen.");
    if (db.prepare("SELECT 1 FROM orders WHERE service_id=? LIMIT 1").get(id)) throw conflict("Jasa sudah pernah dipesan. Riwayat tidak boleh dihapus; biarkan jasa tersembunyi.");
    db.prepare("DELETE FROM consulting_services WHERE id=?").run(id);
    audit(admin.id, "service.delete", id, input.reason);
  });
}
