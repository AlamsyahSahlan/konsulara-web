import "server-only";
import { z } from "zod";

import {
  LEGACY_SEED_IDS, SEED_PRODUCTS, SEED_VERSION, findDigitalFile, normalizeShopeeUrl,
  type DigitalFile, type DigitalFormat, type ProductCategoryId, type ProductItem, type ProductKind,
} from "@/features/sinara/products";
import { audit, getDb, nowIso, row, rows, transaction } from "@/server/platform/db";
import { conflict, forbidden, invalid, notFound } from "@/server/platform/errors";
import { getByOwner, getRecord, resolveBookable, sniffImage } from "@/server/platform/consultants";
import { stripImageMetadata } from "@/server/platform/image-sanitize";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";
import { adminReasonSchema, assertAdmin, confirmDeletion, type permanentDeleteSchema } from "@/server/platform/admin-policy";

export type ProductApprovalStatus = "pending" | "approved" | "rejected";

type ProductRow = {
  id: string; title: string; category: ProductCategoryId; kind: ProductKind; price_idr: number; summary: string; highlights: string; specs: string;
  files: string; badge: string | null; shopee_url: string | null; has_photo: number; published: number;
  consultant_id: string | null; approval_status: ProductApprovalStatus; rejection_reason: string | null; updated_at: string;
};

const SELECT = "SELECT id,title,category,kind,price_idr,summary,highlights,specs,files,badge,shopee_url,(photo IS NOT NULL) AS has_photo,published,consultant_id,approval_status,rejection_reason,updated_at FROM shop_products";
export const PRODUCT_PHOTO_LIMIT = 800 * 1024;
export const PRODUCT_DIGITAL_FILE_LIMIT = 5 * 1024 * 1024;

export const productInputSchema = z.strictObject({
  title: z.string().trim().min(3, "Judul buku minimal 3 karakter.").max(120, "Judul buku maksimal 120 karakter."),
  category: z.enum(["memulai", "keuangan", "pemasaran", "konsultasi"]),
  kind: z.enum(["digital", "fisik"]).optional(),
  priceIdr: z.number().int("Harga harus bilangan bulat rupiah.").min(1000, "Harga minimal Rp1.000.").max(50_000_000, "Harga maksimal Rp50.000.000."),
  summary: z.string().trim().min(10, "Deskripsi minimal 10 karakter.").max(300, "Deskripsi maksimal 300 karakter."),
  highlights: z.array(z.string().trim().min(1).max(120, "Tiap keunggulan maksimal 120 karakter.")).min(1, "Isi minimal satu keunggulan.").max(6, "Keunggulan maksimal 6 baris."),
  specs: z.array(z.strictObject({ label: z.string().trim().min(1).max(30, "Nama spesifikasi maksimal 30 karakter."), value: z.string().trim().min(1).max(120, "Isi spesifikasi maksimal 120 karakter.") })).max(8, "Spesifikasi maksimal 8 baris."),
  badge: z.string().trim().max(30, "Lencana maksimal 30 karakter.").default(""),
  shopeeUrl: z.string().trim().max(500, "Tautan Shopee maksimal 500 karakter.").default(""),
  published: z.boolean(),
});
export type ProductInput = z.infer<typeof productInputSchema>;

// Daftar bawaan disalin ke basis data setiap SEED_VERSION naik. Buku admin sendiri tidak disentuh, dan produk lama yang pernah dipesan hanya disembunyikan.
function ensureSeeded(): void {
  const db = getDb();
  const stored = Number(row<{ value: string }>(db.prepare("SELECT value FROM app_meta WHERE key='shop_seed_version'").get())?.value ?? 0);
  if (stored >= SEED_VERSION) return;
  transaction((tx) => {
    const now = nowIso();
    const current = new Set(SEED_PRODUCTS.map((item) => item.id));
    for (const id of LEGACY_SEED_IDS) {
      if (current.has(id)) continue;
      if (tx.prepare("SELECT 1 FROM product_order_items WHERE product_id=? LIMIT 1").get(id)) tx.prepare("UPDATE shop_products SET published=0, updated_at=? WHERE id=?").run(now, id);
      else tx.prepare("DELETE FROM shop_products WHERE id=?").run(id);
    }
    const upsert = tx.prepare(`INSERT INTO shop_products (id,title,category,kind,price_idr,summary,highlights,specs,files,badge,published,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?,?)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title, category=excluded.category, kind=excluded.kind, price_idr=excluded.price_idr, summary=excluded.summary, highlights=excluded.highlights,
        specs=excluded.specs, files=excluded.files, badge=excluded.badge, published=1, sort_order=excluded.sort_order, updated_at=excluded.updated_at`);
    SEED_PRODUCTS.forEach((item, index) => upsert.run(
      item.id, item.title, item.category, item.kind, item.priceIdr, item.summary, JSON.stringify(item.highlights), JSON.stringify(item.specs),
      JSON.stringify(item.files.map((file) => file.slug)), item.badge ?? null, index, now, now,
    ));
    tx.prepare("INSERT INTO app_meta (key,value) VALUES ('shop_seed_version', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(SEED_VERSION));
  });
}

function parseList<T>(text: string): T[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

function uploadedFilesOf(productId: string): DigitalFile[] {
  return rows<{ slug: string; label: string; format: DigitalFormat }>(
    getDb().prepare("SELECT slug, label, format FROM product_digital_files WHERE product_id=? ORDER BY created_at, rowid").all(productId),
  );
}

function toItem(value: ProductRow): ProductItem {
  const builtinFiles = parseList<string>(value.files).flatMap<DigitalFile>((slug) => {
    const file = findDigitalFile(slug);
    return file ? [file] : [];
  });
  const uploaded = uploadedFilesOf(value.id);
  const files = [...builtinFiles, ...uploaded.filter((u) => !builtinFiles.some((b) => b.slug === u.slug))];
  const consultantName = value.consultant_id
    ? (resolveBookable(value.consultant_id)?.name ?? getRecord(value.consultant_id)?.name ?? null)
    : null;
  return {
    id: value.id, title: value.title, category: value.category, kind: value.kind, priceIdr: value.price_idr, summary: value.summary,
    highlights: parseList<string>(value.highlights), specs: parseList<{ label: string; value: string }>(value.specs), files,
    ...(value.badge ? { badge: value.badge } : {}),
    photoUrl: value.has_photo ? `/api/products/${value.id}/photo?v=${Date.parse(value.updated_at)}` : null,
    shopeeUrl: value.shopee_url || null,
    published: value.published === 1,
    ...(value.consultant_id ? { consultantId: value.consultant_id, consultantName } : {}),
    ...(value.approval_status !== "approved" || value.consultant_id ? { approvalStatus: value.approval_status, rejectionReason: value.rejection_reason ?? null } : {}),
  };
}

function isPubliclyAvailable(value: ProductRow): boolean {
  if (value.published !== 1 || value.approval_status !== "approved") return false;
  if (value.consultant_id && !resolveBookable(value.consultant_id)) return false;
  return true;
}

export function listProducts(includeHidden = false): ProductItem[] {
  ensureSeeded();
  const list = rows<ProductRow>(getDb().prepare(`${SELECT} ORDER BY sort_order, rowid`).all());
  return (includeHidden ? list : list.filter(isPubliclyAvailable)).map(toItem);
}

export function getProduct(id: string, includeHidden = false): ProductItem | undefined {
  ensureSeeded();
  const found = row<ProductRow>(getDb().prepare(`${SELECT} WHERE id=?`).get(id));
  return found && (includeHidden || isPubliclyAvailable(found)) ? toItem(found) : undefined;
}

function slugify(text: string): string {
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "produk";
}

function uniqueId(title: string): string {
  const base = slugify(title);
  const taken = (id: string) => Boolean(getDb().prepare("SELECT 1 FROM shop_products WHERE id=?").get(id));
  if (!taken(base)) return base;
  for (let n = 2; n < 1000; n += 1) if (!taken(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${Date.now()}`;
}

function cleanLinks(input: ProductInput): string {
  const shopee = normalizeShopeeUrl(input.shopeeUrl);
  if (shopee === null) throw invalid("Tautan Shopee harus diawali https:// dan berasal dari domain Shopee (shopee.co.id atau shope.ee).");
  return shopee;
}

export function saveProduct(admin: SessionUser, input: ProductInput, id?: string): ProductItem {
  assertAdmin(admin);
  ensureSeeded();
  const shopee = cleanLinks(input);
  const db = getDb();
  if (id) {
    const current = getProduct(id, true);
    if (!current) throw notFound("Produk");
    if (current.kind === "digital" && input.published && current.files.length === 0) {
      throw invalid("Unggah minimal satu berkas PDF atau CSV sebelum menampilkan buku digital di toko.");
    }
    db.prepare("UPDATE shop_products SET title=?,category=?,price_idr=?,summary=?,highlights=?,specs=?,badge=?,shopee_url=?,published=?,updated_at=? WHERE id=?")
      .run(input.title, input.category, input.priceIdr, input.summary, JSON.stringify(input.highlights), JSON.stringify(input.specs), input.badge || null, shopee || null, input.published ? 1 : 0, nowIso(), id);
    audit(admin.id, "product.update", id, String(input.priceIdr));
    return getProduct(id, true)!;
  }
  const kind: ProductKind = input.kind ?? "fisik";
  if (kind === "digital" && input.published) {
    throw invalid("Buku digital baru belum memiliki berkas unduhan. Simpan sebagai draf dahulu lalu unggah berkas PDF atau CSV.");
  }
  const newId = uniqueId(input.title);
  const order = (db.prepare("SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM shop_products").get() as { n: number }).n;
  const now = nowIso();
  db.prepare("INSERT INTO shop_products (id,title,category,kind,price_idr,summary,highlights,specs,files,badge,shopee_url,published,approval_status,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'[]',?,?,?,'approved',?,?,?)")
    .run(newId, input.title, input.category, kind, input.priceIdr, input.summary, JSON.stringify(input.highlights), JSON.stringify(input.specs), input.badge || null, shopee || null, input.published ? 1 : 0, order, now, now);
  audit(admin.id, "product.create", newId, `${kind}:${input.priceIdr}`);
  return getProduct(newId, true)!;
}

export function listMyConsultantProducts(user: SessionUser): ProductItem[] {
  ensureSeeded();
  const own = getByOwner(user.id);
  if (!own) return [];
  return rows<ProductRow>(getDb().prepare(`${SELECT} WHERE consultant_id=? ORDER BY updated_at DESC, rowid DESC`).all(own.id)).map(toItem);
}

export function saveConsultantProduct(user: SessionUser, input: ProductInput, id?: string): ProductItem {
  if (user.role !== "konsultan") throw forbidden("Hanya konsultan yang dapat mengajukan buku ke Toko.");
  ensureSeeded();
  const own = getByOwner(user.id);
  if (!own || own.status !== "verified") {
    throw forbidden("Hanya konsultan berstatus Terverifikasi aktif yang dapat menjual buku atau modul di Toko.");
  }
  const shopee = cleanLinks(input);
  const db = getDb();
  const now = nowIso();
  if (id) {
    const existing = row<ProductRow>(db.prepare(`${SELECT} WHERE id=?`).get(id));
    if (!existing) throw notFound("Buku");
    if (existing.consultant_id !== own.id) throw forbidden("Kamu hanya dapat mengubah bukumu sendiri.");
    const currentItem = toItem(existing);
    if (existing.kind === "digital" && input.published && currentItem.files.length === 0) {
      throw invalid("Unggah minimal satu berkas PDF atau CSV sebelum mengaktifkan buku digital.");
    }
    const contentChanged = existing.title !== input.title
      || existing.summary !== input.summary
      || existing.highlights !== JSON.stringify(input.highlights);
    const nextApproval: ProductApprovalStatus = existing.approval_status === "rejected" || (existing.approval_status === "approved" && contentChanged)
      ? "pending"
      : existing.approval_status;
    db.prepare(
      `UPDATE shop_products SET title=?,category=?,price_idr=?,summary=?,highlights=?,specs=?,badge=?,shopee_url=?,published=?,
       approval_status=?, rejection_reason=CASE WHEN ?='pending' THEN NULL ELSE rejection_reason END, updated_at=? WHERE id=?`,
    ).run(
      input.title, input.category, input.priceIdr, input.summary, JSON.stringify(input.highlights), JSON.stringify(input.specs),
      input.badge || null, shopee || null, input.published ? 1 : 0, nextApproval, nextApproval, now, id,
    );
    audit(user.id, "consultant.product_update", id, `${nextApproval}:${input.priceIdr}`);
    return getProduct(id, true)!;
  }

  const kind: ProductKind = input.kind ?? "digital";
  if (kind === "digital" && input.published) {
    throw invalid("Buku digital baru wajib disimpan sebagai draf dulu sebelum berkas PDF/CSV diunggah.");
  }
  const newId = uniqueId(input.title);
  const order = (db.prepare("SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM shop_products").get() as { n: number }).n;
  db.prepare(
    `INSERT INTO shop_products (id,title,category,kind,price_idr,summary,highlights,specs,files,badge,shopee_url,published,consultant_id,approval_status,sort_order,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,'[]',?,?,?,?,'pending',?,?,?)`,
  ).run(
    newId, input.title, input.category, kind, input.priceIdr, input.summary, JSON.stringify(input.highlights), JSON.stringify(input.specs),
    input.badge || null, shopee || null, input.published ? 1 : 0, own.id, order, now, now,
  );
  audit(user.id, "consultant.product_create", newId, `${kind}:${input.priceIdr}`);
  for (const admin of rows<{ id: string }>(db.prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all())) {
    notify({
      userId: admin.id,
      event: "product.pending_review",
      title: "Pengajuan buku baru dari konsultan",
      body: `${own.name} mengajukan buku "${input.title}" untuk dikurasi Admin sebelum tampil di Toko.`,
      link: "/admin",
    });
  }
  return getProduct(newId, true)!;
}

export const productApprovalSchema = z.strictObject({
  action: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(300, "Alasan maksimal 300 karakter.").optional(),
}).superRefine((input, ctx) => {
  if (input.action === "reject" && !adminReasonSchema.safeParse(input.reason).success) {
    ctx.addIssue({ code: "custom", path: ["reason"], message: "Tulis alasan penolakan minimal 10 karakter." });
  }
});

export function decideProductApproval(admin: SessionUser, id: string, input: z.infer<typeof productApprovalSchema>): ProductItem {
  assertAdmin(admin);
  ensureSeeded();
  const found = row<ProductRow>(getDb().prepare(`${SELECT} WHERE id=?`).get(id));
  if (!found) throw notFound("Produk");
  if (!found.consultant_id) throw conflict("Produk bawaan Admin sudah otomatis disetujui.");
  const item = toItem(found);
  if (input.action === "approve" && found.kind === "digital" && item.files.length === 0) {
    throw conflict("Konsultan belum mengunggah berkas PDF/CSV untuk buku digital ini.");
  }
  const stamp = nowIso();
  const reason = input.action === "reject" ? adminReasonSchema.parse(input.reason) : null;
  const status: ProductApprovalStatus = input.action === "approve" ? "approved" : "rejected";
  getDb().prepare("UPDATE shop_products SET approval_status=?, rejection_reason=?, updated_at=? WHERE id=?")
    .run(status, reason, stamp, id);
  audit(admin.id, `product.${input.action}`, id, reason ?? undefined);
  const owner = getRecord(found.consultant_id)?.ownerUserId;
  if (owner) {
    notify({
      userId: owner,
      event: `product.${input.action}`,
      title: input.action === "approve" ? "Bukumu disetujui tampil di Toko" : "Pengajuan buku perlu diperbaiki",
      body: input.action === "approve"
        ? `Buku "${found.title}" telah lolos kurasi Admin dan siap dibeli pelanggan bila opsi Tampil di toko aktif.`
        : `Admin meminta perbaikan pada buku "${found.title}": ${reason}`,
      link: "/portal-konsultan",
      whatsapp: true,
    });
  }
  return getProduct(id, true)!;
}

export const digitalFileQuerySchema = z.strictObject({
  label: z.string().trim().min(3, "Nama berkas minimal 3 karakter.").max(80, "Nama berkas maksimal 80 karakter."),
});

function sniffDigitalUpload(bytes: Uint8Array, contentType: string): { format: DigitalFormat; mime: string } | null {
  if (bytes.length > 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return { format: "pdf", mime: "application/pdf" };
  }
  const cleanType = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (cleanType === "text/csv" || cleanType === "application/csv") {
    const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
    if (!sample.includes(0)) return { format: "csv", mime: "text/csv; charset=utf-8" };
  }
  return null;
}

function assertCanManageProduct(actor: SessionUser, productId: string): ProductRow {
  ensureSeeded();
  const found = row<ProductRow>(getDb().prepare(`${SELECT} WHERE id=?`).get(productId));
  if (!found) throw notFound("Produk");
  if (actor.role === "admin") return found;
  const own = getByOwner(actor.id);
  if (!own || own.status !== "verified" || found.consultant_id !== own.id) {
    throw forbidden("Kamu tidak berwenang mengelola produk ini.");
  }
  return found;
}

export function uploadProductDigitalFile(
  actor: SessionUser,
  productId: string,
  label: string,
  bytes: Uint8Array,
  contentType: string,
): ProductItem {
  const found = assertCanManageProduct(actor, productId);
  if (found.kind !== "digital") throw invalid("Berkas unduhan hanya untuk produk berjenis buku digital.");
  if (bytes.length === 0 || bytes.length > PRODUCT_DIGITAL_FILE_LIMIT) {
    throw invalid(`Berkas digital harus berukuran 1 byte sampai ${PRODUCT_DIGITAL_FILE_LIMIT / (1024 * 1024)} MB.`);
  }
  const detected = sniffDigitalUpload(bytes, contentType);
  if (!detected) throw invalid("Berkas unduhan harus berupa PDF asli atau tabel CSV teks.");
  const baseSlug = slugify(`${productId}-${label}`);
  let slug = baseSlug;
  let seq = 2;
  while (findDigitalFile(slug) || getDb().prepare("SELECT 1 FROM product_digital_files WHERE slug=?").get(slug)) {
    slug = `${baseSlug}-${seq++}`;
  }
  const stamp = nowIso();
  transaction((db) => {
    const count = Number((db.prepare("SELECT COUNT(*) AS n FROM product_digital_files WHERE product_id=?").get(productId) as { n: number }).n);
    if (count >= 5) throw conflict("Maksimal 5 berkas unduhan per produk digital.");
    db.prepare(
      "INSERT INTO product_digital_files (slug,product_id,label,format,mime,bytes,size_bytes,created_at) VALUES (?,?,?,?,?,?,?,?)",
    ).run(slug, productId, label.trim(), detected.format, detected.mime, bytes, bytes.length, stamp);
    // Bila konsultan mengganti berkas pada buku yang sudah disetujui, antrekan ulang pemeriksaan Admin.
    if (actor.role !== "admin" && found.approval_status === "approved") {
      db.prepare("UPDATE shop_products SET approval_status='pending', updated_at=? WHERE id=?").run(stamp, productId);
    } else {
      db.prepare("UPDATE shop_products SET updated_at=? WHERE id=?").run(stamp, productId);
    }
    audit(actor.id, "product.file_upload", productId, `${slug}:${detected.format}`);
  });
  return getProduct(productId, true)!;
}

export function deleteProductDigitalFile(actor: SessionUser, productId: string, slug: string): ProductItem {
  const found = assertCanManageProduct(actor, productId);
  transaction((db) => {
    const existing = row<{ slug: string }>(
      db.prepare("SELECT slug FROM product_digital_files WHERE product_id=? AND slug=?").get(productId, slug),
    );
    if (!existing) throw notFound("Berkas unduhan");
    const item = toItem(found);
    if (found.published === 1 && item.files.length <= 1) {
      throw conflict("Sembunyikan buku digital terlebih dahulu sebelum menghapus satu-satunya berkas unduhan.");
    }
    db.prepare("DELETE FROM product_digital_files WHERE product_id=? AND slug=?").run(productId, slug);
    db.prepare("UPDATE shop_products SET updated_at=? WHERE id=?").run(nowIso(), productId);
    audit(actor.id, "product.file_delete", productId, slug);
  });
  return getProduct(productId, true)!;
}

export function deleteProduct(admin: SessionUser, id: string, input: z.infer<typeof permanentDeleteSchema>): void {
  assertAdmin(admin);
  ensureSeeded();
  transaction((db) => {
    const product = getProduct(id, true);
    if (!product) throw notFound("Produk");
    confirmDeletion(product.title, input.confirmationName);
    if (db.prepare("SELECT 1 FROM product_order_items WHERE product_id=? LIMIT 1").get(id)) throw conflict("Produk ini sudah pernah dipesan, jadi tidak bisa dihapus. Sembunyikan saja dengan mematikan opsi Tampil di toko.");
    if (product.published) throw conflict("Sembunyikan produk terlebih dahulu sebelum menghapus permanen.");
    db.prepare("DELETE FROM shop_products WHERE id=?").run(id);
    audit(admin.id, "product.delete", id, input.reason);
  });
}

export function setProductPhoto(actor: SessionUser, id: string, bytes: Uint8Array): void {
  assertCanManageProduct(actor, id);
  if (bytes.length > PRODUCT_PHOTO_LIMIT) throw invalid("Foto maksimal 800 KB.");
  const mime = sniffImage(bytes);
  if (!mime) throw invalid("Foto harus berformat PNG, JPEG, atau WebP.");
  const cleaned = stripImageMetadata(bytes, mime);
  getDb().prepare("UPDATE shop_products SET photo=?, photo_mime=?, updated_at=? WHERE id=?").run(cleaned, mime, nowIso(), id);
  audit(actor.id, "product.photo", id);
}

export function clearProductPhoto(actor: SessionUser, id: string): void {
  assertCanManageProduct(actor, id);
  getDb().prepare("UPDATE shop_products SET photo=NULL, photo_mime=NULL, updated_at=? WHERE id=?").run(nowIso(), id);
  audit(actor.id, "product.photo.clear", id);
}

export function getProductPhoto(id: string, viewer: SessionUser | null): { bytes: Uint8Array; mime: string; isPublic: boolean } | undefined {
  ensureSeeded();
  const found = row<{ photo: Uint8Array | null; photo_mime: string | null; published: number; approval_status: ProductApprovalStatus; consultant_id: string | null }>(
    getDb().prepare("SELECT photo, photo_mime, published, approval_status, consultant_id FROM shop_products WHERE id=?").get(id),
  );
  if (!found?.photo || !found.photo_mime) return undefined;
  const isPublic = found.published === 1 && found.approval_status === "approved" && (!found.consultant_id || resolveBookable(found.consultant_id) !== undefined);
  const isOwnerConsultant = Boolean(viewer && found.consultant_id && getRecord(found.consultant_id)?.ownerUserId === viewer.id);
  if (!isPublic && viewer?.role !== "admin" && !isOwnerConsultant) return undefined;
  return { bytes: new Uint8Array(found.photo), mime: found.photo_mime, isPublic };
}
