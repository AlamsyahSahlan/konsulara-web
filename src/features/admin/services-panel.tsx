"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AdminActionDialog } from "@/features/admin/action-dialog";
import { api, errorText } from "@/features/platform/api-client";
import { useApi } from "@/features/platform/use-api";
import { CATEGORIES } from "@/features/sinara/categories";
import { formatRupiah, type Consultant } from "@/features/sinara/consultants";
import type { ServiceItem } from "@/features/sinara/services";
import type { DemoConsultantSettings } from "@/server/platform/demo-consultants";

function ServiceForm({ service, consultants, path, onDone, onCancel }: { service: ServiceItem | null; consultants: Consultant[]; path: string; onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    title: service?.title ?? "", consultantId: service?.consultantId ?? "", category: service?.category ?? "keuangan",
    priceIdr: service?.priceIdr ?? 100000, leadTimeDays: service?.leadTimeDays ?? 3, summary: service?.summary ?? "",
    deliverables: service?.deliverables.join("\n") ?? "", needs: service?.needs.join("\n") ?? "", published: service?.published ?? false,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
    try {
      await api(service ? `${path}/${service.id}` : path, { method: service ? "PUT" : "POST", body: { ...form, deliverables: lines(form.deliverables), needs: lines(form.needs) } });
      onDone();
    } catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }
  return (
    <Card>
      <form className="space-y-4" onSubmit={submit}>
        <h3 className="font-semibold">{service ? "Ubah jasa" : "Tambah jasa"}</h3>
        <label className="block space-y-1.5 text-sm"><span>Judul jasa</span><Input value={form.title} maxLength={120} required onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label className="block space-y-1.5 text-sm"><span>Konsultan penyedia</span><Select value={form.consultantId} required onChange={(event) => setForm({ ...form, consultantId: event.target.value })} options={[{ value: "", label: "Pilih konsultan" }, ...consultants.map((item) => ({ value: item.id, label: `${item.name}${item.real ? "" : " (contoh)"}` }))]} /></label>
        <label className="block space-y-1.5 text-sm"><span>Bidang jasa</span><Select value={form.category} onChange={(event) => { const selected = CATEGORIES.find((item) => item.id === event.target.value); if (selected) setForm({ ...form, category: selected.id }); }} options={CATEGORIES.map((item) => ({ value: item.id, label: item.name }))} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm"><span>Tarif (rupiah)</span><Input type="number" min={10000} max={50000000} required value={form.priceIdr} onChange={(event) => setForm({ ...form, priceIdr: Number(event.target.value) })} /></label>
          <label className="block space-y-1.5 text-sm"><span>Waktu pengerjaan (hari kerja)</span><Input type="number" min={1} max={365} required value={form.leadTimeDays} onChange={(event) => setForm({ ...form, leadTimeDays: Number(event.target.value) })} /></label>
        </div>
        <label className="block space-y-1.5 text-sm"><span>Deskripsi jasa</span><Textarea value={form.summary} maxLength={600} required onChange={(event) => setForm({ ...form, summary: event.target.value })} /></label>
        <label className="block space-y-1.5 text-sm"><span>Hasil yang diterima (satu per baris)</span><Textarea value={form.deliverables} required onChange={(event) => setForm({ ...form, deliverables: event.target.value })} /></label>
        <label className="block space-y-1.5 text-sm"><span>Yang perlu disiapkan (satu per baris)</span><Textarea value={form.needs} required onChange={(event) => setForm({ ...form, needs: event.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} /> Tampil di katalog jasa</label>
        <p className="text-xs text-muted">Jasa hanya tampil bila profil penyedianya tersedia. Perubahan tarif berlaku untuk pesanan baru, bukan transaksi yang sudah ada.</p>
        {error ? <Alert tone="error" title={error} /> : null}
        <div className="flex gap-2"><Button type="submit" loading={busy}>Simpan jasa</Button><Button variant="ghost" disabled={busy} onClick={onCancel}>Batal</Button></div>
      </form>
    </Card>
  );
}

export function ServicesPanel() {
  const providers = useApi<{ consultants: Consultant[] }>("/api/admin/consultants");
  const demos = useApi<DemoConsultantSettings>("/api/admin/consultants/demo");
  const error = providers.error ?? demos.error;
  if (!providers.data || !demos.data) return error ? <Alert tone="error" title={error} /> : <p role="status">Memuat penyedia jasa...</p>;
  return <ServiceManager path="/api/admin/services" consultants={[...providers.data.consultants, ...demos.data.consultants]} canDelete />;
}

export function ConsultantServices({ consultant }: { consultant: Consultant }) {
  return <ServiceManager path="/api/portal/services" consultants={[consultant]} canDelete={false} />;
}

function ServiceManager({ path, consultants, canDelete }: { path: string; consultants: Consultant[]; canDelete: boolean }) {
  const { data, error, reload } = useApi<{ services: ServiceItem[] }>(path);
  const [editing, setEditing] = useState<ServiceItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<ServiceItem | null>(null);
  if (!data) return error ? <Alert tone="error" title={error} /> : <p role="status">Memuat katalog jasa...</p>;
  if (editing) return <ServiceForm service={editing === "new" ? null : editing} consultants={consultants} path={path} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">Kelola jasa. Sembunyikan melalui Ubah bila tidak ingin menerima pesanan baru. Jasa yang pernah dipesan tidak dapat dihapus.</p><Button onClick={() => setEditing("new")}>Tambah jasa</Button></div>
      {error ? <Alert tone="error" title={error} /> : null}
      {data.services.length === 0 ? <EmptyState title="Belum ada jasa" /> : <ul className="grid gap-4 md:grid-cols-2">{data.services.map((service) => (
        <li key={service.id}><Card className="space-y-3">
          <h3 className="font-semibold">{service.title}</h3>
          <Badge tone={service.published ? "success" : "neutral"}>{service.published ? "Diterbitkan" : "Disembunyikan"}</Badge>
          <p className="text-sm text-muted">{service.consultant?.name ?? "Penyedia tidak tersedia"} · {formatRupiah(service.priceIdr)}</p>
          <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(service)}>Ubah</Button>{canDelete && !service.published ? <Button size="sm" variant="destructive" onClick={() => setDeleting(service)}>Hapus permanen</Button> : null}</div>
        </Card></li>
      ))}</ul>}
      {deleting ? <AdminActionDialog title="Hapus jasa permanen" description="Hanya jasa tanpa pesanan yang dapat dihapus. Tindakan ini tidak dapat dibatalkan." actionLabel="Hapus permanen" destructive confirmationName={deleting.title} onClose={() => setDeleting(null)} onConfirm={async (input) => { await api(`${path}/${deleting.id}`, { method: "DELETE", body: input }); reload(); }} /> : null}
    </div>
  );
}
