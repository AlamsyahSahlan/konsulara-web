"use client";

import { useState, type FormEvent } from "react";
import { CalendarOff, Download, FileCheck2, ShieldAlert, ShieldCheck, Trash2, Upload, Wallet } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, uploadBinary } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { formatDateLabel } from "@/features/sinara/booking";
import { formatRupiah } from "@/features/sinara/consultants";
import type { ConsultantDocumentKind, ConsultantDocumentMeta, ConsultantRecord, ConsultantSettings } from "@/server/platform/consultants";
import type { ConsultantWalletView } from "@/server/platform/escrow";

const DOC_KIND_LABEL: Record<ConsultantDocumentKind, string> = {
  ktp: "Identitas Kartu Tanda Penduduk (KTP)",
  cv: "Daftar Riwayat Hidup (CV - PDF)",
  sertifikat: "Sertifikat / Ijazah",
  portofolio: "Portofolio / Bukti Praktik",
};

export function ConsultantWalletSection({ record }: { record: ConsultantRecord }) {
  const { data, error, reload } = useApi<{ wallet: ConsultantWalletView }>("/api/portal/wallet", 30000);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const wallet = data?.wallet;

  async function withdraw() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await api<{ payout: { reference: string; amountIdr: number; status: string; payoutMode?: string } }>("/api/portal/wallet", { method: "POST", body: {} });
      setNotice({
        tone: "success",
        text: res.payout.status === "terkirim"
          ? `Pencairan ${formatRupiah(res.payout.amountIdr)} berhasil diproses otomatis ke rekening terdaftar (kode ${res.payout.reference}, mode simulasi).`
          : `Permintaan pencairan ${formatRupiah(res.payout.amountIdr)} berhasil diajukan (kode ${res.payout.reference}). Menunggu pemeriksaan Admin.`,
      });
      await reload();
    } catch (failure) {
      setNotice({ tone: "error", text: errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="dompet-konsultan" className="space-y-4">
      <div className="space-y-1">
        <h2 id="dompet-konsultan" className="font-serif text-2xl font-semibold">Dompet Penghasilan &amp; Perlindungan Dana</h2>
        <p className="max-w-3xl text-sm text-muted">
          Pembayaran klien ditahan dulu di Konsulara sampai sesi selesai. Setelah klien klik <strong>Selesai</strong> (atau lewat 24 jam tanpa komplain), uang pindah ke <strong>Saldo Siap Dicairkan</strong> — artinya masih di dompet akun Konsulara, belum masuk rekening bank. Uang baru masuk ke rekening bank saat kamu klik <strong>Cairkan Saldo</strong> atau saat <strong>pencairan otomatis</strong> berjalan. Selama penyedia pembayaran resmi belum terhubung, transfer berjalan dalam mode simulasi otomatis.
        </p>
      </div>
      {error && !wallet ? <Alert tone="error" title={error} /> : null}
      {notice ? <Alert tone={notice.tone === "error" ? "error" : "success"} title={notice.text} /> : null}
      {wallet ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-1">
              <p className="text-xs font-medium text-muted">Dana Ditahan (Berjalan & Konfirmasi)</p>
              <p className="font-serif text-2xl font-bold text-brand">{formatRupiah(wallet.heldIdr + wallet.graceIdr)}</p>
              <p className="text-xs text-muted">Menunggu sesi tuntas: {formatRupiah(wallet.heldIdr)} · Masa konfirmasi 24 jam: {formatRupiah(wallet.graceIdr)}</p>
            </Card>
            <Card className="space-y-2 border-success/40 bg-success-soft/40">
              <p className="text-xs font-medium text-muted">Saldo Siap Dicairkan (di dompet Konsulara)</p>
              <p className="font-serif text-2xl font-bold text-success">{formatRupiah(wallet.availableIdr)}</p>
              <Button size="sm" loading={busy} disabled={wallet.availableIdr <= 0 || record.status !== "verified"} onClick={withdraw}>
                <Wallet aria-hidden className="size-4" /> Cairkan Saldo
              </Button>
              <p className="text-xs text-muted">
                Mode: {wallet.autoPayoutEnabled && wallet.payoutSystemMode === "auto_simulated" ? "Pencairan otomatis (simulasi)" : "Pemeriksaan manual Admin"}
              </p>
            </Card>
            <Card className="space-y-1">
              <p className="text-xs font-medium text-muted">Dana Dibekukan (Sengketa)</p>
              <p className="font-serif text-2xl font-bold text-danger">{formatRupiah(wallet.disputedIdr)}</p>
              <p className="text-xs text-muted">{wallet.disputedIdr > 0 ? "Menunggu pemeriksaan Admin." : "Tidak ada komplain aktif."}</p>
            </Card>
            <Card className="space-y-1">
              <p className="text-xs font-medium text-muted">Kinerja & Pencairan</p>
              <p className="font-serif text-2xl font-bold">{formatRupiah(wallet.transferredPayoutIdr ?? wallet.withdrawnIdr)}</p>
              <p className="text-xs text-muted">
                Menunggu transfer Admin: {formatRupiah(wallet.pendingPayoutIdr ?? 0)} · {wallet.completedSessions} sesi · {wallet.completedOrders} jasa · {wallet.completedBookSales ?? 0} buku terjual
              </p>
            </Card>
          </div>
          {wallet.payouts.length > 0 ? (
            <Card className="space-y-2">
              <h3 className="text-sm font-semibold">Riwayat pencairan dana</h3>
              <ul className="divide-y divide-border text-sm">
                {wallet.payouts.map((payout) => (
                  <li key={payout.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="space-y-0.5">
                      <span>
                        <strong>{formatRupiah(payout.amountIdr)}</strong> ke {payout.bankName} ({payout.bankAccountNumber} a.n. {payout.bankAccountHolder})
                      </span>
                      {payout.adminNote ? <p className="text-xs text-muted">Catatan Admin: {payout.adminNote}</p> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={payout.payoutMode === "otomatis" ? "info" : "neutral"}>
                        {payout.payoutMode === "otomatis" ? "Otomatis" : "Manual"}
                      </Badge>
                      <Badge tone={payout.status === "terkirim" ? "success" : payout.status === "ditolak" ? "danger" : "warning"}>
                        {payout.status === "terkirim" ? "Sudah dicairkan" : payout.status === "ditolak" ? "Ditolak & kembali ke saldo" : "Menunggu pemeriksaan Admin"}
                      </Badge>
                      <span className="text-xs text-muted">{payout.reference} · {formatDateTime(payout.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      ) : (
        <p role="status" className="text-sm text-muted">Memuat saldo penghasilan...</p>
      )}
    </section>
  );
}

export function ConsultantPracticeControls({ onChanged }: { onChanged: () => void }) {
  const { data, error, reload } = useApi<{ settings: ConsultantSettings | null }>("/api/consultants/me/settings");
  if (error && !data?.settings) return <Alert tone="error" title={error} />;
  if (!data?.settings) return <p role="status" className="text-sm text-muted">Memuat pengaturan praktik...</p>;
  return <PracticeControlsForm initial={data.settings} onReload={reload} onChanged={onChanged} />;
}

function PracticeControlsForm({
  initial,
  onReload,
  onChanged,
}: {
  initial: ConsultantSettings;
  onReload: () => Promise<void> | void;
  onChanged: () => void;
}) {
  const [form, setForm] = useState<ConsultantSettings>(initial);
  const [identityNumber, setIdentityNumber] = useState("");
  const [dateInput, setDateInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  function addBlockedDate() {
    if (!dateInput) return;
    if (!form.blockedDates.includes(dateInput)) {
      setForm({ ...form, blockedDates: [...form.blockedDates, dateInput].sort() });
    }
    setDateInput("");
  }

  function removeBlockedDate(target: string) {
    setForm({ ...form, blockedDates: form.blockedDates.filter((d) => d !== target) });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await api<{ settings: ConsultantSettings }>("/api/consultants/me/settings", {
        method: "PUT",
        body: {
          acceptingClients: form.acceptingClients,
          pauseNote: form.pauseNote,
          blockedDates: form.blockedDates,
          maxDailyBookings: Number(form.maxDailyBookings),
          intakePrompt: form.intakePrompt,
          legalName: form.legalName,
          ...(identityNumber.trim() ? { identityNumber: identityNumber.trim() } : {}),
          bankName: form.bankName,
          bankAccountNumber: form.bankAccountNumber,
          bankAccountHolder: form.bankAccountHolder,
          autoPayout: form.autoPayout,
        },
      });
      setForm(res.settings);
      setIdentityNumber("");
      setNotice({ tone: "success", text: "Pengaturan penerimaan klien, kuota jadwal, dan rekening pencairan tersimpan." });
      await onReload();
      onChanged();
    } catch (failure) {
      setNotice({ tone: "error", text: errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="kontrol-praktik" className="space-y-4">
      <div className="space-y-1">
        <h2 id="kontrol-praktik" className="font-serif text-2xl font-semibold">Pengaturan Klien, Jadwal Cuti & Rekening Pencairan</h2>
        <p className="max-w-3xl text-sm text-muted">
          Atur kapan kamu menerima pelanggan baru, batasi jumlah sesi maksimal per hari agar tidak kewalahan, tulis pertanyaan awal untuk calon klien, dan lengkapi rekening pencairan sesuai KTP.
        </p>
      </div>
      <Card>
        <form onSubmit={save} className="space-y-6" noValidate>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface-muted p-4">
            <div className="space-y-1">
              <p className="font-semibold">
                Status Penerimaan Pelanggan:{" "}
                <Badge tone={form.acceptingClients ? "success" : "warning"}>
                  {form.acceptingClients ? "Buka (Menerima Klien)" : "Tutup Sementara (Mode Cuti/Penuh)"}
                </Badge>
              </p>
              <p className="text-xs text-muted">Matikan sementara bila sedang sibuk atau luar kota tanpa harus mengubah jadwal rutin maupun verifikasi ulang.</p>
            </div>
            <Button
              type="button"
              variant={form.acceptingClients ? "secondary" : "primary"}
              onClick={() => setForm({ ...form, acceptingClients: !form.acceptingClients })}
            >
              {form.acceptingClients ? "Tutup Sementara Penerimaan" : "Buka Kembali Penerimaan"}
            </Button>
          </div>

          {!form.acceptingClients ? (
            <div className="space-y-1.5">
              <label htmlFor="catatan-istirahat" className="text-sm font-medium">Pesan saat tutup sementara (ditampilkan ke calon pemesan)</label>
              <Input
                id="catatan-istirahat"
                maxLength={160}
                value={form.pauseNote}
                onChange={(event) => setForm({ ...form, pauseNote: event.target.value })}
                placeholder="Contoh: Sedang dinas luar kota sampai Senin depan."
              />
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="kuota-harian" className="text-sm font-medium">Batas maksimal sesi per hari</label>
              <Select
                id="kuota-harian"
                value={String(form.maxDailyBookings)}
                onChange={(event) => setForm({ ...form, maxDailyBookings: Number(event.target.value) })}
                options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: String(n), label: `Maksimal ${n} sesi per hari` }))}
              />
              <p className="text-xs text-muted">Jika kuota harian sudah terisi, jam lain di hari yang sama otomatis ditutup.</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tanggal-cuti" className="text-sm font-medium">Liburkan tanggal tertentu (cuti / tanggal merah)</label>
              <div className="flex gap-2">
                <Input id="tanggal-cuti" type="date" value={dateInput} onChange={(event) => setDateInput(event.target.value)} />
                <Button type="button" variant="secondary" onClick={addBlockedDate}><CalendarOff aria-hidden className="size-4" /> Tambah</Button>
              </div>
              {form.blockedDates.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5 pt-1">
                  {form.blockedDates.map((d) => (
                    <li key={d}>
                      <button
                        type="button"
                        onClick={() => removeBlockedDate(d)}
                        className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface px-2.5 py-1 text-xs hover:bg-danger-soft"
                        title="Klik untuk menghapus tanggal libur"
                      >
                        {formatDateLabel(d)} ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">Belum ada tanggal cuti khusus.</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pertanyaan-awal" className="text-sm font-medium">Pertanyaan / data awal yang wajib disiapkan pelanggan saat memesan (opsional)</label>
            <Textarea
              id="pertanyaan-awal"
              rows={2}
              maxLength={300}
              value={form.intakePrompt}
              onChange={(event) => setForm({ ...form, intakePrompt: event.target.value })}
              placeholder="Contoh: Mohon sebutkan jenis usaha, perkiraan omzet per bulan, dan kendala utama yang ingin dibahas."
            />
            <p className="text-xs text-muted">Ditampilkan pada formulir Buat Janji agar kamu mendapat gambaran jelas sebelum menerima atau menolak sesi.</p>
          </div>

          <div className="space-y-4 border-t border-border pt-5">
            <div className="space-y-1">
              <h3 className="font-semibold">Identitas Resmi (KTP) &amp; Rekening Pencairan Dana (Wajib)</h3>
              <p className="text-xs text-muted">
                Wajib diisi sebelum profil disetujui Admin dan untuk pencairan penghasilan. Rahasia &amp; tidak pernah ditampilkan ke publik. <strong>Nama pemilik rekening wajib sama persis dengan nama lengkap sesuai Kartu Tanda Penduduk (KTP)</strong>. Contoh: <code>Bank Central Asia (BCA) - 1234567890 - Budi Santoso</code>.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="nama-ktp" className="text-sm font-medium">Nama lengkap sesuai KTP (wajib)</label>
                <Input id="nama-ktp" maxLength={80} value={form.legalName} onChange={(event) => setForm({ ...form, legalName: event.target.value })} placeholder="Contoh: Budi Santoso" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="nik-ktp" className="text-sm font-medium">
                  Nomor Induk Kependudukan / KTP (16 angka, wajib){form.identityNumberMasked ? ` · Tersimpan: ${form.identityNumberMasked}` : ""}
                </label>
                <Input
                  id="nik-ktp"
                  inputMode="numeric"
                  maxLength={16}
                  value={identityNumber}
                  onChange={(event) => setIdentityNumber(event.target.value.replace(/\D/g, ""))}
                  placeholder={form.identityNumberMasked ? "Kosongkan bila tidak ingin mengubah NIK" : "16 angka NIK sesuai KTP"}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="nama-bank" className="text-sm font-medium">Nama bank (wajib)</label>
                <Input id="nama-bank" maxLength={40} value={form.bankName} onChange={(event) => setForm({ ...form, bankName: event.target.value })} placeholder="Contoh: Bank Central Asia (BCA)" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="no-rek" className="text-sm font-medium">Nomor rekening (wajib)</label>
                <Input id="no-rek" inputMode="numeric" maxLength={24} value={form.bankAccountNumber} onChange={(event) => setForm({ ...form, bankAccountNumber: event.target.value.replace(/\D/g, "") })} placeholder="Contoh: 1234567890" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pemilik-rek" className="text-sm font-medium">Nama pemilik rekening (wajib sama KTP)</label>
                <Input id="pemilik-rek" maxLength={80} value={form.bankAccountHolder} onChange={(event) => setForm({ ...form, bankAccountHolder: event.target.value })} placeholder="Contoh: Budi Santoso" />
              </div>
            </div>
            <label className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted p-3 text-sm">
              <input
                type="checkbox"
                checked={form.autoPayout}
                onChange={(event) => setForm({ ...form, autoPayout: event.target.checked })}
                className="mt-0.5 size-4 accent-[var(--color-brand)]"
              />
              <span>
                <strong>Aktifkan pencairan otomatis ke rekening terdaftar</strong>
                <span className="block text-xs text-muted">
                  Jika aktif, dana di Saldo Siap Dicairkan dapat diproses otomatis tanpa menunggu transfer manual Admin satu per satu (saat ini berjalan dalam mode simulasi otomatis).
                </span>
              </span>
            </label>
          </div>

          {notice ? <Alert tone={notice.tone === "error" ? "error" : "success"} title={notice.text} /> : null}
          <Button type="submit" loading={busy}>Simpan Pengaturan Praktik & Rekening</Button>
        </form>
      </Card>
    </section>
  );
}

export function ConsultantVerificationDocs({ onChanged }: { onChanged: () => void }) {
  const { data, error, reload } = useApi<{ documents: ConsultantDocumentMeta[] }>("/api/consultants/me/documents");
  const [kind, setKind] = useState<ConsultantDocumentKind>("ktp");
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const docs = data?.documents ?? [];

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setNotice({ tone: "error", text: "Pilih berkas PDF atau foto dokumen terlebih dahulu." });
      return;
    }
    const docLabel = label.trim() || DOC_KIND_LABEL[kind];
    setBusy(true);
    setNotice(null);
    try {
      const qs = new URLSearchParams({ kind, label: docLabel }).toString();
      await uploadBinary(`/api/consultants/me/documents?${qs}`, file);
      setLabel("");
      setFile(null);
      setNotice({ tone: "success", text: "Dokumen bukti berhasil diunggah secara privat untuk diperiksa Admin." });
      await reload();
      onChanged();
    } catch (failure) {
      setNotice({ tone: "error", text: errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(docId: string) {
    setBusy(true);
    setNotice(null);
    try {
      await api(`/api/consultants/me/documents/${docId}`, { method: "DELETE" });
      await reload();
      onChanged();
    } catch (failure) {
      setNotice({ tone: "error", text: errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="dokumen-bukti" className="space-y-4">
      <div className="space-y-1">
        <h2 id="dokumen-bukti" className="font-serif text-2xl font-semibold">Dokumen Verifikasi: KTP, Daftar Riwayat Hidup (CV), &amp; Bukti Keahlian</h2>
        <p className="max-w-3xl text-sm text-muted">
          Wajib mengunggah: <strong>(1) Foto Kartu Tanda Penduduk (KTP)</strong>, <strong>(2) Daftar Riwayat Hidup (Curriculum Vitae / CV) format PDF</strong>, dan <strong>(3) minimal 1 bukti keahlian</strong> (Sertifikat/Ijazah atau Portofolio/Bukti Praktik). Maksimal 1 MB per berkas. Berkas dienkripsi otomatis dan <strong>hanya dapat dibuka olehmu serta Admin pemeriksa</strong>. Untuk pengujian demo, gunakan berkas contoh saja.
        </p>
      </div>
      <Card className="space-y-5">
        <div className="space-y-1.5 rounded-lg border border-border bg-surface-muted p-3.5 text-xs text-muted">
          <p className="font-semibold text-foreground">Panduan memilih Bukti Keahlian (Sertifikat / Portofolio):</p>
          <p><strong>Portofolio / Bukti Praktik</strong> adalah bukti pekerjaan nyata yang pernah dilakukan. <strong>Contoh untuk yang berpengalaman:</strong> contoh laporan keuangan usaha (hapus data pribadi klien), surat pengalaman kerja, atau contoh hasil promosi.</p>
          <p><strong>Baru lulus (fresh graduate)?</strong> Tidak harus punya portofolio klien. Kamu bisa mengunggah <strong>ijazah, sertifikat pelatihan, atau contoh proyek kuliah</strong>.</p>
        </div>
        {docs.length === 0 ? (
          <Alert tone="warning" title="Belum ada dokumen wajib yang diunggah">
            Unggah foto KTP, Daftar Riwayat Hidup (CV) format PDF, dan minimal 1 bukti keahlian agar Admin dapat menyetujui profilmu.
          </Alert>
        ) : (
          <div className="flex items-center gap-2 text-sm text-success">
            <ShieldCheck aria-hidden className="size-5" />
            <span className="font-medium">{docs.length} dokumen bukti tersimpan untuk verifikasi Admin.</span>
          </div>
        )}
        {error ? <Alert tone="error" title={error} /> : null}
        {docs.length > 0 ? (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {docs.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="flex items-center gap-2.5">
                  <FileCheck2 aria-hidden className="size-4 text-brand" />
                  <div>
                    <p className="font-medium">{doc.label} <Badge tone="info">{DOC_KIND_LABEL[doc.kind]}</Badge></p>
                    <p className="text-xs text-muted">{Math.max(1, Math.round(doc.sizeBytes / 1024))} KB · {formatDateTime(doc.createdAt)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a href={`/api/consultants/me/documents/${doc.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                    <Download aria-hidden className="size-3.5" /> Unduh
                  </a>
                  <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => remove(doc.id)}>
                    <Trash2 aria-hidden className="size-3.5" /> Hapus
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        <form onSubmit={upload} className="grid gap-4 border-t border-border pt-4 sm:grid-cols-[1.1fr_1.2fr_1.4fr_auto] sm:items-end" noValidate>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Jenis dokumen</span>
            <Select
              value={kind}
              onChange={(event) => { setKind(event.target.value as ConsultantDocumentKind); setFile(null); }}
              options={[
                { value: "ktp", label: "Foto KTP (Wajib)" },
                { value: "cv", label: "Daftar Riwayat Hidup / CV — PDF (Wajib)" },
                { value: "sertifikat", label: "Sertifikat / Ijazah (Bukti Keahlian)" },
                { value: "portofolio", label: "Portofolio / Bukti Praktik (Bukti Keahlian)" },
              ]}
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Nama dokumen</span>
            <Input
              value={label}
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={kind === "cv" ? "Contoh: CV Budi Santoso" : kind === "ktp" ? "Contoh: KTP Budi Santoso" : kind === "sertifikat" ? "Contoh: Ijazah S1 / Sertifikat Pelatihan" : "Contoh: Laporan Keuangan UMKM / Proyek Kuliah"}
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">{kind === "cv" ? "Pilih berkas PDF (maks 1 MB)" : "Pilih berkas PDF/Gambar (maks 1 MB)"}</span>
            <input
              type="file"
              accept={kind === "cv" ? "application/pdf" : "application/pdf,image/png,image/jpeg,image/webp"}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:font-semibold file:text-brand"
            />
          </label>
          <Button type="submit" loading={busy}><Upload aria-hidden className="size-4" /> Unggah Bukti</Button>
        </form>
        {notice ? <Alert tone={notice.tone === "error" ? "error" : "success"} title={notice.text} /> : null}
      </Card>
    </section>
  );
}

export function EscrowStatusBox({
  escrow,
  onConfirmRelease,
  onDispute,
}: {
  escrow: NonNullable<import("@/server/platform/bookings").BookingView["escrow"]>;
  onConfirmRelease?: () => Promise<void>;
  onDispute?: (reason: string) => Promise<void>;
}) {
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tone = escrow.status === "sengketa" ? "danger"
    : escrow.status === "siap_cair" || escrow.status === "dicairkan" ? "success"
    : escrow.status === "dikembalikan" ? "neutral" : "info";

  async function runConfirm() {
    if (!onConfirmRelease) return;
    setBusy(true);
    setError(null);
    try { await onConfirmRelease(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  async function runDispute() {
    if (!onDispute) return;
    setBusy(true);
    setError(null);
    try {
      await onDispute(reason);
      setDisputing(false);
      setReason("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-muted/60 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          {escrow.status === "sengketa" ? <ShieldAlert aria-hidden className="size-4 text-danger" /> : <ShieldCheck aria-hidden className="size-4 text-brand" />}
          Perlindungan Dana
        </span>
        <Badge tone={tone}>{escrow.label}</Badge>
      </div>
      {escrow.status === "ditahan" ? (
        <p className="text-xs text-muted">Uangmu masih ditahan aman oleh Konsulara dan belum diteruskan ke konsultan sampai pekerjaan beres.</p>
      ) : null}
      {escrow.status === "masa_sanggah" ? (
        <p className="text-xs text-muted">
          Konsultan menandai pekerjaan selesai. Periksa hasilnya: klik <strong>Setujui & Lepas Dana</strong> bila sudah sesuai, atau <strong>Ajukan Komplain</strong> dalam 24 jam bila konsultan tidak bekerja semestinya.
        </p>
      ) : null}
      {escrow.disputeReason ? <p className="text-xs text-danger">Komplain: {escrow.disputeReason}</p> : null}
      {escrow.resolutionNote ? <p className="text-xs text-muted">Keputusan: {escrow.resolutionNote}</p> : null}
      {(escrow.canConfirmRelease || escrow.canDispute) && (onConfirmRelease || onDispute) ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {escrow.canConfirmRelease && onConfirmRelease ? (
            <Button size="sm" loading={busy} onClick={runConfirm}>Setujui & Lepas Dana</Button>
          ) : null}
          {escrow.canDispute && onDispute && !disputing ? (
            <Button size="sm" variant="secondary" onClick={() => setDisputing(true)}>Ajukan Komplain (Bekukan Dana)</Button>
          ) : null}
        </div>
      ) : null}
      {disputing ? (
        <div className="space-y-2 pt-1">
          <label className="block text-xs font-medium">Jelaskan masalahnya (minimal 10 karakter, dana langsung dibekukan untuk diperiksa Admin)</label>
          <Textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: Konsultan langsung menandai selesai tanpa memberikan solusi yang dijanjikan." />
          <div className="flex gap-2">
            <Button size="sm" variant="destructive" loading={busy} onClick={runDispute}>Bekukan Dana & Lapor Admin</Button>
            <Button size="sm" variant="ghost" onClick={() => setDisputing(false)}>Batal</Button>
          </div>
        </div>
      ) : null}
      {error ? <Alert tone="error" title={error} /> : null}
    </div>
  );
}
