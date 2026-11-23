"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { api } from "@/features/platform/api-client";
import { AdminActionDialog } from "@/features/admin/action-dialog";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { formatRupiah } from "@/features/sinara/consultants";
import type { AdminUserView } from "@/server/platform/admin";
import type { OutboxRow } from "@/server/platform/notify";
import type { ReportView } from "@/server/platform/reports";

function useFetch<T>(path: string) {
  const { data, error, reload } = useApi<T>(path);
  return { data, error, load: reload };
}

function Loading({ error, label }: { error: string | null; label: string }) {
  return error ? <Alert tone="error" title={error} /> : <p role="status" className="text-sm text-muted">Memuat {label}...</p>;
}

type Overview = {
  users: { pebisnis: number; konsultan: number };
  consultants: { pending: number; verified: number };
  bookings: { total: number; aktif: number; selesai: number };
  orders: { total: number };
  invoices: { dibayar: number; nilaiDibayarIdr: number };
  escrow?: { ditahanIdr: number; sengketa: number; siapCairIdr: number; pencairanMenunggu?: number };
  subscriptions?: { aktif: number };
  storage?: { mode: "turso-cloud" | "vercel-ephemeral" | "sqlite-local"; encryptedBlobs: boolean };
  openReports: number; questions: number; outbox: number;
};

export function OverviewPanel() {
  const { data, error } = useFetch<{ overview: Overview }>("/api/admin/overview");
  if (!data) return <Loading error={error} label="ringkasan" />;
  const o = data.overview;
  const stats: [string, string, string?][] = [
    ["Pebisnis terdaftar", String(o.users.pebisnis)],
    ["Konsultan terdaftar", String(o.users.konsultan)],
    ["Konsultan menunggu verifikasi", String(o.consultants.pending), o.consultants.pending > 0 ? "Perlu ditinjau" : undefined],
    ["Konsultan terverifikasi", String(o.consultants.verified)],
    ["Sesi aktif", String(o.bookings.aktif)],
    ["Sesi selesai", String(o.bookings.selesai)],
    ["Total sesi dipesan", String(o.bookings.total)],
    ["Pesanan jasa", String(o.orders.total)],
    ["Invoice dibayar (simulasi)", `${o.invoices.dibayar} · ${formatRupiah(o.invoices.nilaiDibayarIdr)}`],
    ["Laporan terbuka", String(o.openReports), o.openReports > 0 ? "Perlu ditinjau" : undefined],
    ["Pertanyaan komunitas", String(o.questions)],
    ["Email/WhatsApp tercatat (belum terkirim)", String(o.outbox)],
  ];
  if (o.escrow) {
    stats.push(
      ["Dana ditahan Rekening Bersama", formatRupiah(o.escrow.ditahanIdr)],
      ["Sengketa dana terbuka", String(o.escrow.sengketa), o.escrow.sengketa > 0 ? "Sengketa aktif" : undefined],
      ["Saldo siap cair konsultan", formatRupiah(o.escrow.siapCairIdr)],
      ["Pencairan menunggu transfer", String(o.escrow.pencairanMenunggu ?? 0), (o.escrow.pencairanMenunggu ?? 0) > 0 ? "Perlu ditransfer" : undefined],
    );
  }
  if (o.subscriptions) {
    stats.push(["Anggota Konsulara Plus aktif", String(o.subscriptions.aktif)]);
  }
  return (
    <div className="space-y-4">
      {o.storage ? (
        <Alert
          tone={o.storage.mode === "vercel-ephemeral" ? "warning" : "info"}
          title={
            o.storage.mode === "turso-cloud"
              ? "Basis data awan Turso aktif"
              : o.storage.mode === "vercel-ephemeral"
                ? "Penyimpanan sementara Vercel (/tmp) — belum terhubung ke Turso"
                : "Basis data SQLite lokal (data/platform.sqlite)"
          }
        >
          {o.storage.mode === "vercel-ephemeral"
            ? "Pasang TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, dan DATA_ENCRYPTION_KEY di pengaturan Vercel agar data tidak hilang."
            : `Enkripsi berkas KTP/privat (AES-256-GCM): ${o.storage.encryptedBlobs ? "Aktif" : "Belum diisi (isi DATA_ENCRYPTION_KEY di .env.local / Vercel)"}.`}
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">Cadangan Basis Data Platform</p>
          <p className="text-xs text-muted">Unduh salinan utuh berkas SQLite untuk pengarsipan berkala Admin.</p>
        </div>
        <a href="/api/admin/backup" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          <Download aria-hidden className="size-4" /> Unduh Cadangan (.sqlite)
        </a>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map(([label, value, flag]) => (
          <li key={label}><Card className="space-y-1"><p className="text-sm text-muted">{label}</p><p className="font-serif text-2xl font-semibold">{value}</p>{flag ? <Badge tone="warning">{flag}</Badge> : null}</Card></li>
        ))}
      </ul>
      <Alert tone="info" title="Cara menangani profil contoh">Buka Portal Konsultan sebagai admin untuk menanggapi sesi, pesanan, chat, dan pertanyaan atas nama profil contoh (mode operator).</Alert>
    </div>
  );
}

const TARGET_LABEL: Record<ReportView["targetType"], string> = { question: "Pertanyaan", answer: "Jawaban", message: "Pesan chat", review: "Ulasan", consultant: "Profil konsultan" };

function ReportRow({ report, onDone }: { report: ReportView; onDone: () => void }) {
  const [action, setAction] = useState<"hide" | "hide_and_suspend" | "dismiss" | null>(null);
  return (
    <Card as="article" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><Badge tone="info">{TARGET_LABEL[report.targetType]}</Badge><Badge tone={report.status === "open" ? "warning" : "neutral"}>{report.status === "open" ? "Terbuka" : report.status === "resolved" ? "Ditindak" : "Ditolak"}</Badge></div>
        <time dateTime={report.createdAt} className="text-xs text-muted">{formatDateTime(report.createdAt)}</time>
      </div>
      <p className="rounded-md bg-surface-muted p-3 text-sm">{report.excerpt}</p>
      <p className="text-sm"><span className="font-medium">Alasan pelapor ({report.reporterEmail}):</span> {report.reason}</p>
      {report.status === "open" ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setAction("hide")}>Sembunyikan konten</Button>
          <Button size="sm" variant="destructive" onClick={() => setAction("hide_and_suspend")}>Sembunyikan + nonaktifkan pembuat</Button>
          <Button size="sm" variant="secondary" onClick={() => setAction("dismiss")}>Tolak laporan</Button>
        </div>
      ) : report.resolution ? <p className="text-xs text-muted">Keputusan: {report.resolution}</p> : null}
      {action ? <AdminActionDialog title="Konfirmasi keputusan laporan" description={action === "dismiss" ? "Jelaskan mengapa konten tidak melanggar aturan." : "Konten disembunyikan, bukan dihapus permanen. Jangan menyembunyikan ulasan hanya karena penilaiannya negatif."} actionLabel="Simpan keputusan" destructive={action === "hide_and_suspend"} onClose={() => setAction(null)} onConfirm={async ({ reason }) => { await api(`/api/admin/reports/${report.id}`, { method: "POST", body: { action, note: reason } }); onDone(); }} /> : null}
    </Card>
  );
}

export function ReportsPanel() {
  const { data, error, load } = useFetch<{ reports: ReportView[] }>("/api/admin/reports");
  if (!data) return <Loading error={error} label="laporan" />;
  if (data.reports.length === 0) return <EmptyState title="Belum ada laporan" description="Laporan penyalahgunaan dari pengguna muncul di sini." />;
  return <ul className="grid gap-4 lg:grid-cols-2">{data.reports.map((report) => <li key={report.id} className="flex"><div className="w-full"><ReportRow report={report} onDone={() => { void load(); }} /></div></li>)}</ul>;
}

export function UsersPanel() {
  const [query, setQuery] = useState("");
  const { data, error, load } = useFetch<{ users: AdminUserView[] }>(`/api/admin/users?q=${encodeURIComponent(query)}`);
  const [selected, setSelected] = useState<AdminUserView | null>(null);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5"><label htmlFor="cari-user" className="text-sm font-medium">Cari pengguna (nama atau email)</label><Input id="cari-user" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <Alert tone="info" title="Akun tidak dihapus dari dashboard">Nonaktifkan akses bila perlu. Penutupan akun dilakukan pemilik dengan konfirmasi kata sandi setelah transaksi aktif selesai.</Alert>
      {error && data ? <Alert tone="error" title={error} /> : null}
      {!data ? <Loading error={error} label="pengguna" /> : (
        <Table caption="Daftar pengguna">
          <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Terdaftar</th><th><span className="sr-only">Tindakan</span></th></tr></thead>
          <tbody>
            {data.users.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td><td className="break-all">{user.email}</td><td>{user.role}</td>
                <td><Badge tone={user.status === "active" ? "success" : "danger"}>{user.status === "active" ? "Aktif" : "Dinonaktifkan"}</Badge></td>
                <td>{formatDateTime(user.createdAt)}</td>
                <td>{user.role === "admin" ? null : user.status === "active"
                  ? <Button size="sm" variant="secondary" onClick={() => setSelected(user)}>Nonaktifkan</Button>
                  : <Button size="sm" variant="secondary" onClick={() => setSelected(user)}>Aktifkan</Button>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {selected ? <AdminActionDialog title={`${selected.status === "active" ? "Nonaktifkan" : "Aktifkan"} akun: ${selected.name}`} description="Riwayat transaksi tetap tersimpan. Nonaktifkan mencabut semua sesi login dan menghentikan pemesanan baru ke profil konsultan milik akun ini." actionLabel="Simpan status akun" destructive={selected.status === "active"} onClose={() => setSelected(null)} onConfirm={async ({ reason }) => { await api(`/api/admin/users/${selected.id}`, { method: "POST", body: { status: selected.status === "active" ? "suspended" : "active", reason } }); load(); }} /> : null}
    </div>
  );
}

type AuditRow = {
  id: number;
  actor: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: string;
};

export function AuditPanel() {
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const path = trimmed ? `/api/admin/audit?q=${encodeURIComponent(trimmed)}` : "/api/admin/audit";
  const { data, error } = useFetch<{ audit: AuditRow[] }>(path);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="cari-audit" className="text-sm font-medium">Cari catatan audit (nama pelaku, email, tindakan, atau keterangan)</label>
        <Input id="cari-audit" type="search" maxLength={80} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Contoh: user.login, invoice.paid, atau nama admin" />
      </div>
      {!data ? <Loading error={error} label="catatan audit" /> : data.audit.length === 0 ? (
        <EmptyState title="Tidak ada catatan audit yang cocok" />
      ) : (
        <Table caption="Catatan audit tindakan penting">
          <thead><tr><th>Waktu</th><th>Pelaku</th><th>Tindakan</th><th>Target</th><th>Keterangan</th></tr></thead>
          <tbody>
            {data.audit.map((item) => (
              <tr key={item.id}>
                <td>{formatDateTime(item.createdAt)}</td>
                <td className="break-all">
                  {item.actorName
                    ? <><span className="font-medium">{item.actorName}</span>{item.actorEmail ? <span className="block text-xs text-muted">{item.actorEmail}</span> : null}</>
                    : item.actor ?? "Sistem"}
                </td>
                <td>{item.action}</td>
                <td className="break-all">{item.target ?? "-"}</td>
                <td>{item.detail ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

export function OutboxPanel() {
  const { data, error, load } = useFetch<{ outbox: OutboxRow[]; providers: { email: boolean; whatsapp: boolean } }>("/api/admin/outbox");
  const [busy, setBusy] = useState(false);
  const [dispatchInfo, setDispatchInfo] = useState<string | null>(null);
  if (!data) return <Loading error={error} label="antrean pesan" />;
  const anyConnected = data.providers.email || data.providers.whatsapp;

  async function retryOutbox() {
    setBusy(true);
    setDispatchInfo(null);
    try {
      const res = await api<{ sent: number; failed: number }>("/api/admin/outbox", { method: "POST", body: {} });
      setDispatchInfo(`Pengiriman dijalankan: ${res.sent} terkirim, ${res.failed} gagal.`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Alert tone={anyConnected ? "info" : "warning"} title={anyConnected ? "Penyedia pengiriman eksternal aktif" : "Email dan WhatsApp belum terkirim"}>
        {anyConnected ? "Sebagian penyedia terdaftar." : "Belum ada penyedia email atau WhatsApp yang terhubung."} Status saluran: Email ({data.providers.email ? "Resend aktif" : "dicatat lokal"}) · WhatsApp ({data.providers.whatsapp ? "API aktif" : "dicatat lokal"}). Isi <code>RESEND_API_KEY</code> + <code>EMAIL_FROM</code> atau <code>WHATSAPP_API_URL</code> + <code>WHATSAPP_API_TOKEN</code> di <code>.env.local</code> bila ingin mengirim keluar secara nyata.
      </Alert>
      {anyConnected ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" loading={busy} onClick={retryOutbox}>Kirim ulang antrean tertunda</Button>
          {dispatchInfo ? <span className="text-xs text-muted">{dispatchInfo}</span> : null}
        </div>
      ) : null}
      {data.outbox.length === 0 ? <EmptyState title="Antrean kosong" /> : (
        <Table caption="Antrean pemberitahuan email dan WhatsApp">
          <thead><tr><th>Waktu</th><th>Saluran</th><th>Penerima</th><th>Judul</th><th>Status</th></tr></thead>
          <tbody>{data.outbox.map((item) => <tr key={item.id}><td>{formatDateTime(item.createdAt)}</td><td>{item.channel}</td><td className="break-all">{item.userEmail}</td><td>{item.title}</td><td>{item.status}</td></tr>)}</tbody>
        </Table>
      )}
    </div>
  );
}
