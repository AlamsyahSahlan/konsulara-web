"use client";

import { AdminActionDialog } from "@/features/admin/action-dialog";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { ExternalLink, FileUp, ImagePlus, Trash2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, uploadBinary, uploadImage } from "@/features/platform/api-client";
import { useApi } from "@/features/platform/use-api";
import { formatRupiah } from "@/features/sinara/consultants";
import { DIGITAL_FILES, PRODUCT_CATEGORIES, type ProductCategoryId, type ProductItem, type ProductKind } from "@/features/sinara/products";
import { ProductArt } from "@/features/sinara/product-art";

const MAX_SIDE = 1200;

// Foto dari ponsel sering berukuran beberapa megabita. Diperkecil dan dijadikan JPEG supaya muat di batas unggah dan cepat dimuat.
async function prepareImage(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

type Form = {
  title: string; category: ProductCategoryId; kind: ProductKind; price: string; summary: string; highlights: string; specs: string; badge: string; shopeeUrl: string; published: boolean;
};

const EMPTY_FISIK: Form = { title: "", category: "memulai", kind: "fisik", price: "", summary: "", highlights: "", specs: "Penulis: \nHalaman: \nFormat: Paperback", badge: "", shopeeUrl: "", published: true };

const lines = (text: string) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

function toForm(product: ProductItem): Form {
  return {
    title: product.title, category: product.category, kind: product.kind, price: String(product.priceIdr), summary: product.summary, highlights: product.highlights.join("\n"),
    specs: product.specs.map((spec) => `${spec.label}: ${spec.value}`).join("\n"), badge: product.badge ?? "", shopeeUrl: product.shopeeUrl ?? "", published: product.published !== false,
  };
}

function toBody(form: Form) {
  const specs = lines(form.specs).flatMap((line) => {
    const cut = line.indexOf(":");
    const label = cut < 0 ? line : line.slice(0, cut).trim();
    const value = cut < 0 ? "" : line.slice(cut + 1).trim();
    return label && value ? [{ label, value }] : [];
  });
  return {
    title: form.title.trim(), category: form.category, priceIdr: Number(form.price.replace(/[.\s]/g, "")), summary: form.summary.trim(), highlights: lines(form.highlights),
    specs, badge: form.badge.trim(), shopeeUrl: form.shopeeUrl.trim(), published: form.published,
  };
}

const BUILTIN_SLUGS = new Set(DIGITAL_FILES.map((item) => item.slug));

function ProductForm({
  product,
  basePath = "/api/admin/products",
  defaultKind = "fisik",
  onDone,
  onCancel,
}: {
  product: ProductItem | null;
  basePath?: string;
  defaultKind?: ProductKind;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<Form>(product ? toForm(product) : { ...EMPTY_FISIK, kind: defaultKind, specs: defaultKind === "digital" ? "Penulis: \nFormat: E-book PDF" : EMPTY_FISIK.specs });
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [digitalFile, setDigitalFile] = useState<File | null>(null);
  const [digitalLabel, setDigitalLabel] = useState("");
  const [existingFiles, setExistingFiles] = useState(product?.files ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const digital = (product?.kind ?? form.kind) === "digital";
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));
  const preview: ProductItem = { id: product?.id ?? "baru", title: form.title.trim() || "Judul Buku", category: form.category, kind: product?.kind ?? form.kind, priceIdr: 0, summary: "", highlights: [], specs: [], files: [], photoUrl: removePhoto ? null : product?.photoUrl ?? null };

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    setFile(next);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return next ? URL.createObjectURL(next) : null;
    });
    setRemovePhoto(false);
  }

  function pickDigital(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    setDigitalFile(next);
    if (next && !digitalLabel.trim()) {
      setDigitalLabel(next.name.replace(/\.(pdf|csv)$/i, "").slice(0, 60));
    }
  }

  async function removeDigitalFile(slug: string) {
    if (!product) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api<{ product: ProductItem }>(`${basePath}/${product.id}/files?slug=${encodeURIComponent(slug)}`, { method: "DELETE" });
      setExistingFiles(updated.product.files);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const body = toBody(form);
    if (digital && !product && form.published && !digitalFile) {
      setError("Pilih berkas unduhan PDF atau CSV terlebih dahulu, atau matikan opsi Tampil di toko untuk menyimpan sebagai draf.");
      setBusy(false);
      return;
    }
    let id = product?.id;
    try {
      const createAsDraftFirst = !product && digital && form.published;
      const saved = await api<{ product: ProductItem }>(product ? `${basePath}/${product.id}` : basePath, {
        method: product ? "PUT" : "POST",
        body: {
          ...body,
          published: createAsDraftFirst ? false : body.published,
          ...(product ? {} : { kind: form.kind }),
        },
      });
      id = saved.product.id;
      if (digitalFile) {
        const label = digitalLabel.trim() || form.title.trim() || "E-book";
        const contentType = digitalFile.name.toLowerCase().endsWith(".csv") ? "text/csv" : (digitalFile.type || "application/pdf");
        const blob = new Blob([await digitalFile.arrayBuffer()], { type: contentType });
        await uploadBinary(`${basePath}/${id}/files?label=${encodeURIComponent(label)}`, blob, "POST");
      }
      if (createAsDraftFirst) {
        await api(`${basePath}/${id}`, { method: "PUT", body: { ...body, published: true } });
      }
      if (file) await uploadImage(`${basePath}/${id}/photo`, await prepareImage(file));
      else if (removePhoto && product?.photoUrl) await api(`${basePath}/${id}/photo`, { method: "DELETE" });
      onDone();
    } catch (failure) {
      setError(id && !product ? `Draf produk tersimpan, tetapi berkas/foto belum selesai: ${errorText(failure)} Buka Ubah produk untuk melanjutkannya.` : errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="form-produk" className="space-y-4">
      <h3 id="form-produk" className="font-semibold">{product ? `Ubah buku: ${product.title}` : "Buku baru"}</h3>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
          <div className="space-y-2">
            <p className="text-sm font-medium">Foto sampul buku</p>
            <div className="overflow-hidden rounded-lg border border-border">
              {file && previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Pratinjau foto baru" className="aspect-[4/3] w-full object-cover" />
              ) : <ProductArt product={preview} />}
            </div>
            <label htmlFor="p-foto" className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium hover:bg-surface-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus">
              <ImagePlus aria-hidden className="size-4" /> {file ? "Ganti foto" : "Pilih foto"}
              <input id="p-foto" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={pick} />
            </label>
            {product?.photoUrl && !file ? <Button variant="ghost" size="sm" onClick={() => setRemovePhoto(!removePhoto)}>{removePhoto ? "Batal hapus foto" : "Hapus foto (pakai sampul otomatis)"}</Button> : null}
            <p className="text-xs text-muted">PNG, JPEG, atau WebP. Foto diperkecil otomatis. Tanpa foto, sampul dibuat otomatis dari judul buku (pratinjau di atas).</p>
          </div>
          <div className="space-y-4">
            {!product ? (
              <div className="space-y-1.5">
                <label htmlFor="p-jenis" className="text-sm font-medium">Jenis produk</label>
                <Select
                  id="p-jenis"
                  value={form.kind}
                  options={[
                    { value: "fisik", label: "Buku cetak fisik (dikirim ke alamat)" },
                    { value: "digital", label: "Buku digital / templat (unduh PDF atau CSV)" },
                  ]}
                  onChange={(event) => {
                    const nextKind = event.target.value as ProductKind;
                    set("kind", nextKind);
                  }}
                />
              </div>
            ) : null}
            <div className="space-y-1.5"><label htmlFor="p-nama" className="text-sm font-medium">Judul buku</label><Input id="p-nama" value={form.title} maxLength={120} placeholder="Judul utama: subjudul (opsional)" onChange={(event) => set("title", event.target.value)} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><label htmlFor="p-kategori" className="text-sm font-medium">Kategori</label><Select id="p-kategori" value={form.category} options={PRODUCT_CATEGORIES.map((item) => ({ value: item.id, label: item.name }))} onChange={(event) => set("category", event.target.value as ProductCategoryId)} /></div>
              <div className="space-y-1.5"><label htmlFor="p-harga" className="text-sm font-medium">Harga (Rp)</label><Input id="p-harga" inputMode="numeric" value={form.price} maxLength={11} placeholder="Contoh: 45000" onChange={(event) => set("price", event.target.value.replace(/[^\d.]/g, ""))} /></div>
            </div>
            <div className="space-y-1.5"><label htmlFor="p-deskripsi" className="text-sm font-medium">Deskripsi singkat</label><Textarea id="p-deskripsi" rows={3} value={form.summary} maxLength={300} onChange={(event) => set("summary", event.target.value)} /></div>
          </div>
        </div>
        {digital ? (
          <div className="space-y-3 rounded-lg border border-border bg-surface-muted p-4">
            <p className="text-sm font-semibold">Berkas unduhan buku digital (PDF atau CSV, maks 5 MB)</p>
            {existingFiles.length > 0 ? (
              <ul className="space-y-1.5 text-sm">
                {existingFiles.map((item) => (
                  <li key={item.slug} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-2">
                    <span><strong>{item.label}</strong> <span className="text-xs uppercase text-muted">({item.format})</span></span>
                    {BUILTIN_SLUGS.has(item.slug) ? (
                      <Badge tone="neutral">Bawaan sistem</Badge>
                    ) : (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => removeDigitalFile(item.slug)}>
                        <Trash2 aria-hidden className="size-4" /> Hapus berkas
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">Belum ada berkas terunggah. Unggah berkas PDF (e-book) atau CSV (templat Excel) di bawah.</p>
            )}
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1.5">
                <label htmlFor="p-nama-berkas" className="text-xs font-medium">Nama tampilan berkas unduhan</label>
                <Input id="p-nama-berkas" value={digitalLabel} maxLength={80} placeholder="Contoh: E-book Panduan Arus Kas (PDF)" onChange={(event) => setDigitalLabel(event.target.value)} />
              </div>
              <label htmlFor="p-berkas-digital" className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-border-strong bg-surface px-3 py-2 text-sm font-medium hover:bg-surface">
                <FileUp aria-hidden className="size-4" /> {digitalFile ? digitalFile.name : "Pilih berkas PDF / CSV"}
                <input id="p-berkas-digital" type="file" accept="application/pdf,text/csv,.pdf,.csv" className="sr-only" onChange={pickDigital} />
              </label>
            </div>
          </div>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5"><label htmlFor="p-keunggulan" className="text-sm font-medium">Keunggulan (satu baris satu poin)</label><Textarea id="p-keunggulan" rows={4} value={form.highlights} onChange={(event) => set("highlights", event.target.value)} /></div>
          <div className="space-y-1.5"><label htmlFor="p-spesifikasi" className="text-sm font-medium">Spesifikasi (satu baris, format Nama: isi)</label><Textarea id="p-spesifikasi" rows={4} value={form.specs} placeholder={"Ukuran: A5\nIsi: 80 halaman"} onChange={(event) => set("specs", event.target.value)} /></div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5"><label htmlFor="p-lencana" className="text-sm font-medium">Lencana (opsional)</label><Input id="p-lencana" value={form.badge} maxLength={30} placeholder="Contoh: Hemat Rp20.000" onChange={(event) => set("badge", event.target.value)} /></div>
          <div className="space-y-1.5">
            <label htmlFor="p-shopee" className="text-sm font-medium">Tautan Shopee (opsional)</label>
            <Input id="p-shopee" type="url" inputMode="url" value={form.shopeeUrl} maxLength={500} placeholder="https://shopee.co.id/nama-toko/produk" onChange={(event) => set("shopeeUrl", event.target.value)} />
            <p className="text-xs text-muted">Salin tautan produk dari Shopee. Tombol Beli di Shopee muncul di toko.</p>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={(event) => set("published", event.target.checked)} className="size-4 accent-[var(--color-brand)]" /> Tampil di toko</label>
        {error ? <Alert tone="error" title={error} /> : null}
        <div className="flex gap-2"><Button type="submit" loading={busy}>Simpan</Button><Button variant="ghost" onClick={onCancel}>Batal</Button></div>
      </form>
    </Card>
  );
}

export function ProductsAdminPanel() {
  const { data, error: loadError, reload } = useApi<{ products: ProductItem[] }>("/api/admin/products");
  const [deleting, setDeleting] = useState<ProductItem | null>(null);
  const [rejecting, setRejecting] = useState<ProductItem | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProductItem | "new" | null>(null);
  const products = data?.products ?? null;
  const error = actionError ?? loadError;

  async function approveProduct(product: ProductItem) {
    setApprovingId(product.id);
    setActionError(null);
    try {
      await api(`/api/admin/products/${product.id}/approval`, { method: "POST", body: { action: "approve" } });
      reload();
    } catch (failure) {
      setActionError(errorText(failure));
    } finally {
      setApprovingId(null);
    }
  }

  if (editing) return <ProductForm key={editing === "new" ? "new" : editing.id} product={editing === "new" ? null : editing} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />;
  if (!products) return error ? <Alert tone="error" title={error} /> : <p role="status" className="text-sm text-muted">Memuat produk...</p>;

  return (
    <div className="space-y-4">
      <Alert tone="info" title="Kurasi buku cetak, buku digital PDF/CSV, & karya konsultan">
        Admin dapat menambah buku cetak maupun mengunggah buku digital (PDF/CSV) baru. Konsultan terverifikasi juga dapat mengajukan buku/modul karyanya lewat Portal Konsultan; pengajuan baru menunggu persetujuan Admin sebelum tampil di Toko.
      </Alert>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Kelola buku dan harga. Untuk menyembunyikan, buka Ubah lalu matikan Tampil di toko. Produk yang pernah dipesan tidak dapat dihapus.</p>
        <Button onClick={() => setEditing("new")}>Tambah buku</Button>
      </div>
      {error ? <Alert tone="error" title={error} /> : null}
      {products.length === 0 ? <EmptyState title="Belum ada produk" description="Tambahkan produk pertama untuk ditampilkan di Toko." /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {products.map((product) => (
            <li key={product.id} className="flex">
              <Card className="flex w-full gap-3 p-3">
                <div className="w-28 shrink-0 overflow-hidden rounded-lg"><ProductArt product={product} /></div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <h3 className="font-semibold leading-snug">{product.title}</h3>
                  {product.consultantName ? <p className="text-xs text-muted">Karya konsultan: <strong>{product.consultantName}</strong></p> : null}
                  <p className="text-sm font-bold text-brand">{formatRupiah(product.priceIdr)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={product.published ? "success" : "neutral"}>{product.published ? "Tampil" : "Disembunyikan"}</Badge>
                    <Badge tone="info">{product.kind === "digital" ? "Digital" : "Fisik"}</Badge>
                    {product.photoUrl ? <Badge tone="neutral">Foto sendiri</Badge> : <Badge tone="warning">Sampul otomatis</Badge>}
                    {product.shopeeUrl ? <Badge tone="neutral"><ExternalLink aria-hidden className="mr-1 inline size-3" />Shopee</Badge> : null}
                    {product.approvalStatus === "pending" ? <Badge tone="warning">Menunggu kurasi</Badge> : null}
                    {product.approvalStatus === "rejected" ? <Badge tone="danger">Perlu perbaikan</Badge> : null}
                  </div>
                  {product.rejectionReason ? <p className="text-xs text-danger">Catatan: {product.rejectionReason}</p> : null}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(product)}>Ubah</Button>
                    {product.consultantId && product.approvalStatus !== "approved" ? (
                      <Button size="sm" loading={approvingId === product.id} onClick={() => approveProduct(product)}>Setujui buku</Button>
                    ) : null}
                    {product.consultantId && product.approvalStatus !== "rejected" ? (
                      <Button size="sm" variant="secondary" onClick={() => setRejecting(product)}>Minta perbaikan</Button>
                    ) : null}
                    {!product.published ? <Button size="sm" variant="destructive" onClick={() => setDeleting(product)}>Hapus permanen</Button> : null}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {rejecting ? (
        <AdminActionDialog
          title={`Minta perbaikan buku: ${rejecting.title}`}
          description="Buku tidak tampil di Toko sampai konsultan memperbaiki isi atau berkasnya dan disetujui ulang."
          actionLabel="Kirim permintaan perbaikan"
          onClose={() => setRejecting(null)}
          onConfirm={async ({ reason }) => {
            await api(`/api/admin/products/${rejecting.id}/approval`, { method: "POST", body: { action: "reject", reason } });
            reload();
          }}
        />
      ) : null}
      {deleting ? <AdminActionDialog title="Hapus produk permanen" description="Hanya produk tersembunyi yang belum pernah dipesan yang dapat dihapus. Tindakan ini tidak dapat dibatalkan." actionLabel="Hapus permanen" destructive confirmationName={deleting.title} onClose={() => setDeleting(null)} onConfirm={async (input) => { await api(`/api/admin/products/${deleting.id}`, { method: "DELETE", body: input }); reload(); }} /> : null}
    </div>
  );
}

export function ConsultantProductsSection() {
  const { data, error, reload } = useApi<{ products: ProductItem[] }>("/api/portal/products");
  const [editing, setEditing] = useState<ProductItem | "new" | null>(null);
  const products = data?.products ?? null;

  if (editing) {
    return (
      <ProductForm
        key={editing === "new" ? "new-consultant-book" : editing.id}
        product={editing === "new" ? null : editing}
        basePath="/api/portal/products"
        defaultKind="digital"
        onDone={() => { setEditing(null); reload(); }}
        onCancel={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Alert tone="info" title="Jual buku atau modul karyamu di Toko Konsulara (bagi hasil 90%)">
        Konsultan terverifikasi dapat menjual buku digital (PDF/CSV) maupun buku cetak. Pengajuan baru atau perubahan judul/berkas dikurasi Admin terlebih dahulu sebelum tampil publik. Setiap penjualan bersih otomatis membagikan <strong>90%</strong> ke Dompet Penghasilanmu.
      </Alert>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Ajukan e-book PDF, templat Excel/CSV, atau buku cetak karyamu.</p>
        <Button onClick={() => setEditing("new")}>Ajukan buku / modul baru</Button>
      </div>
      {error ? <Alert tone="error" title={error} /> : null}
      {!products ? (
        <p role="status" className="text-sm text-muted">Memuat daftar bukumu...</p>
      ) : products.length === 0 ? (
        <EmptyState title="Belum ada buku atau modul" description="Unggah e-book PDF atau buku panduan bisnis karyamu untuk dijual di Toko Konsulara." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {products.map((product) => (
            <li key={product.id} className="flex">
              <Card className="flex w-full gap-3 p-3">
                <div className="w-24 shrink-0 overflow-hidden rounded-lg"><ProductArt product={product} /></div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <h3 className="font-semibold leading-snug">{product.title}</h3>
                  <p className="text-sm font-bold text-brand">{formatRupiah(product.priceIdr)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={product.approvalStatus === "approved" ? "success" : product.approvalStatus === "rejected" ? "danger" : "warning"}>
                      {product.approvalStatus === "approved" ? "Disetujui Admin" : product.approvalStatus === "rejected" ? "Perlu perbaikan" : "Menunggu kurasi Admin"}
                    </Badge>
                    <Badge tone={product.published ? "info" : "neutral"}>{product.published ? "Aktif" : "Draf"}</Badge>
                    <Badge tone="neutral">{product.kind === "digital" ? `Digital (${product.files.length} berkas)` : "Cetak"}</Badge>
                  </div>
                  {product.rejectionReason ? <p className="text-xs text-danger">Catatan Admin: {product.rejectionReason}</p> : null}
                  <div className="mt-auto pt-1">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(product)}>Ubah buku</Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
