"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { AdminActionDialog } from "@/features/admin/action-dialog";
import { api, errorText } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { findCategory } from "@/features/sinara/categories";
import { formatRupiah } from "@/features/sinara/consultants";
import { getVerificationChecklist } from "@/features/sinara/verification-checklist";
import type { ConsultantRecord, ConsultantStatus } from "@/server/platform/consultants";
import type { DemoConsultantSettings } from "@/server/platform/demo-consultants";

const TONE: Record<ConsultantStatus, BadgeTone> = { pending: "warning", verified: "success", rejected: "danger", suspended: "danger", archived: "neutral" };
const LABEL: Record<ConsultantStatus, string> = { pending: "Menunggu", verified: "Terverifikasi", rejected: "Perlu perbaikan", suspended: "Ditangguhkan", archived: "Diarsipkan" };
const ACTION = {
  reject: { label: "Minta perbaikan", description: "Profil tidak dapat dipesan sampai pengajuan diperbaiki dan diverifikasi kembali." },
  suspend: { label: "Tangguhkan", description: "Hentikan pemesanan baru. Konsultan tetap dapat menyelesaikan sesi dan pesanan lama." },
  reinstate: { label: "Aktifkan kembali", description: "Cabut penangguhan dan tampilkan profil kembali untuk pemesanan." },
  archive: { label: "Arsipkan", description: "Sembunyikan profil tanpa menghapus riwayat, chat, atau ulasan. Semua janji dan pesanan aktif harus diselesaikan atau dibatalkan dahulu." },
  restore: { label: "Pulihkan", description: "Kembalikan status sebelum arsip. Profil yang sebelumnya belum terverifikasi atau ditangguhkan tidak otomatis menjadi terverifikasi." },
  delete: { label: "Hapus permanen", description: "Hanya untuk profil uji atau duplikat yang sudah diarsipkan dan tidak memiliki riwayat, laporan, atau jasa terkait. Akun login pemilik tetap ada. Tindakan ini tidak dapat dibatalkan." },
} as const;

function ConsultantRow({ record, onDone }: { record: ConsultantRecord; onDone: () => void }) {
  const [action, setAction] = useState<keyof typeof ACTION | null>(null);
  const [purpose, setPurpose] = useState("test");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checklist = getVerificationChecklist(record);
  const readyToApprove = checklist.ready;
  async function approve() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/consultants/${record.id}`, { method: "POST", body: { action: "approve" } });
      onDone();
    } catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }
  return (
    <Card as="article" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-semibold">{record.name}</h3>
          <p className="text-sm text-muted">{record.title} · {record.city} · {record.experienceYears} tahun · {formatRupiah(record.priceIdr)}/sesi (60 menit)</p>
          <p className="text-xs text-muted">{record.categories.map((id) => findCategory(id)?.name ?? id).join(", ")}</p>
        </div>
        <Badge tone={TONE[record.status]}>{LABEL[record.status]}</Badge>
      </div>
      <p className="whitespace-pre-line text-sm">{record.bio}</p>
      <div className="space-y-2 rounded-md bg-surface-muted p-3 text-sm">
        <p className="font-medium">Kredensial (hanya admin)</p>
        <p className="whitespace-pre-line">{record.credentialsNote}</p>
        {record.profileUrl ? <a href={record.profileUrl} target="_blank" rel="noopener noreferrer" className="block break-all text-xs underline">{record.profileUrl}</a> : <p className="text-xs text-muted">Tautan LinkedIn (opsional): tidak diisi</p>}
        <p className="text-xs text-muted">
          Nomor HP: <strong>{record.ownerPhone || "-"}</strong> · Foto profil: <strong>{record.photoUrl ? "Sudah diunggah" : "Belum"}</strong>
        </p>
        {record.legalName || record.identityNumberMasked || record.bankAccountHolder ? (
          <p className="text-xs text-muted">
            Nama KTP: <strong>{record.legalName || "-"}</strong> · NIK: <strong>{record.identityNumberMasked || "-"}</strong> · Rekening: <strong>{record.bankName ? `${record.bankName}${record.bankAccountNumberMasked ? ` (${record.bankAccountNumberMasked})` : ""} a.n. ${record.bankAccountHolder}` : "-"}</strong>
          </p>
        ) : (
          <p className="text-xs text-warning">Belum mengisi identitas KTP &amp; rekening pencairan.</p>
        )}
        {record.documents && record.documents.length > 0 ? (
          <div className="space-y-1 pt-1">
            <p className="text-xs font-semibold">Dokumen bukti ({record.documents.length}):</p>
            <ul className="flex flex-wrap gap-2">
              {record.documents.map((doc) => (
                <li key={doc.id}>
                  <a href={`/api/consultants/me/documents/${doc.id}`} className="inline-flex items-center rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium underline-offset-4 hover:underline">
                    Unduh {doc.kind.toUpperCase()}: {doc.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-warning">Belum ada berkas KTP, CV PDF, atau bukti keahlian yang diunggah.</p>
        )}
      </div>
      <p className="text-xs text-muted">Diajukan {formatDateTime(record.createdAt)} · diperbarui {formatDateTime(record.updatedAt)}</p>
      {record.archiveReason || record.rejectionReason ? <p className="text-sm text-muted">Alasan: {record.archiveReason ?? record.rejectionReason}</p> : null}
      <div className="flex flex-wrap gap-2">
        {record.status === "pending" || record.status === "rejected" ? (
          <Button size="sm" loading={busy} disabled={!readyToApprove} title={!readyToApprove ? `Belum lengkap: ${checklist.missing.map((item) => item.label).join(", ")}` : undefined} onClick={approve}>
            Setujui
          </Button>
        ) : null}
        {record.status === "suspended" ? <Button size="sm" onClick={() => setAction("reinstate")}>Aktifkan kembali</Button> : null}
        {record.status === "pending" || record.status === "verified" ? <Button size="sm" variant="secondary" onClick={() => setAction("reject")}>Minta perbaikan</Button> : null}
        {record.status === "pending" || record.status === "verified" || record.status === "rejected" ? <Button size="sm" variant="secondary" onClick={() => setAction("suspend")}>Tangguhkan</Button> : null}
        {record.status === "archived" ? (
          <><Button size="sm" onClick={() => setAction("restore")}>Pulihkan</Button><Button size="sm" variant="destructive" onClick={() => setAction("delete")}>Hapus permanen</Button></>
        ) : <Button size="sm" variant="secondary" onClick={() => setAction("archive")}>Arsipkan</Button>}
      </div>
      {(record.status === "pending" || record.status === "rejected") && !readyToApprove ? (
        <p className="text-xs text-warning">
          Tombol Setujui terkunci sampai konsultan melengkapi syarat wajib: {checklist.missing.map((item) => item.label).join("; ")}.
        </p>
      ) : null}
      {error ? <Alert tone="error" title={error} /> : null}
      {action ? (
        <AdminActionDialog
          title={`${ACTION[action].label}: ${record.name}`} description={ACTION[action].description} actionLabel={ACTION[action].label}
          confirmationName={action === "delete" ? record.name : undefined} destructive={action === "delete" || action === "suspend"}
          onClose={() => setAction(null)}
          onConfirm={async (input) => {
            await api(`/api/admin/consultants/${record.id}`, { method: action === "delete" ? "DELETE" : "POST", body: action === "delete" ? { ...input, purpose } : { action, reason: input.reason } });
            onDone();
          }}
        >
          {action === "delete" ? <label className="block space-y-1.5 text-sm"><span>Jenis profil yang dihapus</span><Select value={purpose} onChange={(event) => setPurpose(event.target.value)} options={[{ value: "test", label: "Profil uji" }, { value: "duplicate", label: "Profil duplikat" }]} /></label> : null}
        </AdminActionDialog>
      ) : null}
    </Card>
  );
}

function RegisteredConsultants() {
  const { data, error, reload } = useApi<{ consultants: ConsultantRecord[] }>("/api/admin/consultants");
  const [status, setStatus] = useState("all");
  const list = data?.consultants.filter((item) => status === "all" || item.status === status);
  return (
    <div className="space-y-4">
      <Alert tone="info" title="Panduan mencegah konsultan palsu & utamakan arsip">
        Sebelum menekan <strong>Setujui</strong>, periksa catatan kredensial, pengalaman, dan tautan profesional (LinkedIn/situs resmi) untuk memastikan pendaftar adalah praktisi asli. Minta perbaikan bila bukti kurang jelas, atau tangguhkan jika terindikasi palsu/merugikan pelanggan. Untuk profil lama, gunakan <strong>Arsipkan</strong> agar riwayat dan ulasan tetap terjaga.
      </Alert>
      <label className="block max-w-xs space-y-1.5 text-sm"><span>Filter status konsultan</span><Select value={status} onChange={(event) => setStatus(event.target.value)} options={[{ value: "all", label: "Semua status" }, ...Object.entries(LABEL).map(([value, label]) => ({ value, label }))]} /></label>
      {error ? <Alert tone="error" title={error} /> : null}
      {!list ? <p role="status">Memuat konsultan...</p> : list.length === 0 ? <EmptyState title="Belum ada konsultan pada status ini" /> : (
        <ul className="grid gap-4 lg:grid-cols-2">{list.map((record) => <li key={record.id}><ConsultantRow record={record} onDone={reload} /></li>)}</ul>
      )}
    </div>
  );
}

function DemoConsultants() {
  const { data, error, reload } = useApi<DemoConsultantSettings>("/api/admin/consultants/demo");
  const [action, setAction] = useState<{ scope: "all"; enabled: boolean } | { scope: "profile"; id: string; hidden: boolean } | null>(null);
  if (!data) return error ? <Alert tone="error" title={error} /> : <p role="status">Memuat profil contoh...</p>;
  return (
    <div className="space-y-4">
      <Alert tone="info" title="Profil contoh dapat disembunyikan">Pengaturan berlaku di pencarian, rekomendasi, profil, dan pemesanan jasa. Riwayat yang sudah ada tetap tersedia di mode operator. Mengaktifkan seluruh demo tidak membatalkan pengaturan sembunyi per profil.</Alert>
      {error ? <Alert tone="error" title={error} /> : null}
      <div className="flex flex-wrap items-center gap-3"><Badge tone={data.enabled ? "warning" : "neutral"}>{data.enabled ? "Mode profil contoh aktif" : "Semua profil contoh disembunyikan"}</Badge><Button variant="secondary" onClick={() => setAction({ scope: "all", enabled: !data.enabled })}>{data.enabled ? "Sembunyikan semua profil contoh" : "Aktifkan mode profil contoh"}</Button></div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.consultants.map((item) => (
          <li key={item.id}><Card className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="font-semibold">{item.name}</h3><p className="text-sm text-muted">{data.enabled && !item.hidden ? "Tampil" : "Disembunyikan"}</p></div>
            <Button size="sm" variant="secondary" onClick={() => setAction({ scope: "profile", id: item.id, hidden: !item.hidden })}>{item.hidden ? "Tampilkan profil" : "Sembunyikan profil"}</Button>
          </Card></li>
        ))}
      </ul>
      {action ? <AdminActionDialog title="Ubah visibilitas profil contoh" description="Perubahan menghentikan atau membuka kembali pemesanan baru, tanpa menghapus transaksi lama." actionLabel="Simpan pengaturan" onClose={() => setAction(null)} onConfirm={async ({ reason }) => { await api("/api/admin/consultants/demo", { method: "PUT", body: { ...action, reason } }); reload(); }} /> : null}
    </div>
  );
}

export function ConsultantsPanel() {
  return <Tabs label="Jenis konsultan" items={[{ id: "registered", label: "Konsultan terdaftar", content: <RegisteredConsultants /> }, { id: "demo", label: "Profil contoh", content: <DemoConsultants /> }]} />;
}
