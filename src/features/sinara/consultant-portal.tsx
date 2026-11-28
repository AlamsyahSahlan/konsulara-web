"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, Megaphone } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/features/platform/auth-context";
import { useApi } from "@/features/platform/use-api";
import { ApplicationForm, PhotoUploader } from "@/features/sinara/application-form";
import { ConsultantBookings } from "@/features/sinara/consultant-bookings";
import { ConsultantPracticeControls, ConsultantVerificationDocs, ConsultantWalletSection } from "@/features/sinara/consultant-controls";
import { CONSULTANTS, findConsultant, type Consultant } from "@/features/sinara/consultants";
import { getVerificationChecklist } from "@/features/sinara/verification-checklist";
import { PortalOrders } from "@/features/sinara/order-lists";
import { PortalCommunity } from "@/features/sinara/portal-community";
import { generatePromo } from "@/features/sinara/promo";
import type { ConsultantRecord } from "@/server/platform/consultants";
import { ConsultantProductsSection } from "@/features/admin/products-panel";
import { ConsultantServices } from "@/features/admin/services-panel";

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold">{label}</h4>
        <Button variant="ghost" size="sm" onClick={copy} aria-label={`Salin ${label}`}>
          {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />} {copied ? "Tersalin" : "Salin"}
        </Button>
      </div>
      <pre className="whitespace-pre-wrap break-words rounded-md bg-surface-muted p-3 font-sans text-sm leading-relaxed">{text}</pre>
    </div>
  );
}

function PromoSection({ consultant }: { consultant: Consultant }) {
  const [offer, setOffer] = useState("");
  const [generated, setGenerated] = useState(false);
  const promo = generated ? generatePromo(consultant, { offer }) : null;
  return (
    <section aria-labelledby="promosi" className="space-y-4">
      <div className="space-y-1">
        <h2 id="promosi" className="font-serif text-2xl font-semibold">Promosikan jasamu bersama PROMA</h2>
        <p className="max-w-2xl text-sm text-muted">Agen Promosi menyusun materi dari profilmu. Mode MOCK: templat tanpa model AI, tanpa testimoni atau janji hasil.</p>
      </div>
      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold">Penawaran khusus (opsional)</span>
            <Input value={offer} maxLength={80} onChange={(event) => { setOffer(event.target.value); setGenerated(false); }} placeholder="Contoh: Sesi pertama diskon 20% bulan ini" />
          </label>
          <Button onClick={() => setGenerated(true)}><Megaphone aria-hidden className="size-4" /> Buat materi promosi</Button>
        </div>
        {promo ? (
          <div className="space-y-5 border-t border-border pt-5">
            <CopyBlock label="Judul" text={promo.headline} />
            <CopyBlock label="Caption Instagram" text={promo.instagramCaption} />
            <CopyBlock label="Pesan broadcast WhatsApp" text={promo.whatsappBroadcast} />
            <CopyBlock label="Tagar" text={promo.hashtags.join(" ")} />
          </div>
        ) : null}
      </Card>
    </section>
  );
}

const STATUS: Record<ConsultantRecord["status"], { tone: BadgeTone; label: string }> = {
  pending: { tone: "warning", label: "Menunggu verifikasi admin" },
  verified: { tone: "success", label: "Terverifikasi" },
  rejected: { tone: "danger", label: "Perlu diperbaiki" },
  suspended: { tone: "danger", label: "Ditangguhkan" },
  archived: { tone: "neutral", label: "Diarsipkan" },
};

function RealConsultant({ userName }: { userName: string }) {
  const { data, error, reload, setData } = useApi<{ consultant: ConsultantRecord | null }>("/api/consultants/me");
  const record = data ? data.consultant : undefined;
  const [editing, setEditing] = useState(false);
  const load = reload;
  const setRecord = (saved: ConsultantRecord) => setData({ consultant: saved });

  if (error && record === undefined) return <Alert tone="error" title={error} />;
  if (record === undefined) return <p role="status" className="text-sm text-muted">Memuat profil...</p>;

  if (record === null) {
    return (
      <div className="space-y-6">
        <Alert tone="info" title="Verifikasi ketat demi melindungi pebisnis dari konsultan palsu">
          Profil konsultan baru <strong>tidak langsung tampil</strong> di publik. Setelah menyimpan formulir profil di bawah, lengkapi syarat wajib berikut di halaman ini: <strong>foto profil</strong>, <strong>data &amp; foto Kartu Tanda Penduduk (KTP)</strong>, <strong>Daftar Riwayat Hidup (CV) format PDF</strong>, <strong>minimal 1 bukti keahlian</strong> (sertifikat/ijazah atau portofolio), serta <strong>rekening bank pencairan atas nama KTP</strong>. Lulusan baru boleh mengisi pengalaman 0 tahun, dan tautan LinkedIn bersifat opsional.
        </Alert>
        <ApplicationForm record={null} userName={userName} onSaved={setRecord} />
      </div>
    );
  }

  const status = STATUS[record.status];
  const checklist = getVerificationChecklist(record);
  return (
    <div className="space-y-10">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold">{record.name}</h2>
            <p className="text-sm text-muted">{record.title}</p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        {record.status === "pending" ? <Alert tone="info" title="Profilmu sedang diperiksa">Pastikan seluruh syarat wajib di bawah sudah berstatus Lengkap agar admin dapat menyetujui profilmu.</Alert> : null}
        {record.status === "rejected" ? <Alert tone="error" title="Admin meminta perbaikan">{record.rejectionReason ?? "Lengkapi data lalu kirim ulang."} Simpan perubahan untuk mengajukan ulang.</Alert> : null}
        {record.status === "suspended" ? <Alert tone="error" title="Profilmu ditangguhkan">{record.rejectionReason ?? "Hubungi admin untuk penjelasan."}</Alert> : null}
        {record.status === "archived" ? <Alert tone="info" title="Profilmu diarsipkan">{record.archiveReason ?? "Hubungi admin untuk meminta pemulihan."} Riwayat dan ulasan tetap tersimpan.</Alert> : null}
        {record.status === "verified" ? <Alert tone="success" title="Profilmu tampil dan dapat dipesan">Mengubah bidang keahlian atau catatan kredensial memerlukan verifikasi ulang.</Alert> : null}
        {record.status !== "suspended" && record.status !== "archived" ? (
          <div className="space-y-2 rounded-lg border border-border bg-surface-muted p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Daftar kelengkapan syarat wajib verifikasi</p>
              <Badge tone={checklist.ready ? "success" : "warning"}>
                {checklist.ready ? "Semua syarat wajib lengkap" : `${checklist.items.length - checklist.missing.length}/${checklist.items.length} lengkap`}
              </Badge>
            </div>
            <ul className="grid gap-1.5 text-xs sm:grid-cols-2">
              {checklist.items.map((item) => (
                <li key={item.key} className={item.done ? "text-success" : "text-muted"}>
                  {item.done ? "✓" : "○"} {item.label}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">
              Opsional (tidak wajib): tautan LinkedIn. Jika nomor HP belum diisi, lengkapi di <Link href="/akun" className="font-medium underline underline-offset-4">halaman Akun</Link>.
            </p>
          </div>
        ) : null}
        {record.status !== "suspended" && record.status !== "archived" ? <PhotoUploader record={record} onDone={() => { load(); }} /> : null}
        <div className="flex flex-wrap gap-2">
          {record.status === "verified" ? <Link href={`/konsultan/${record.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>Lihat profil publik</Link> : null}
          {record.status !== "suspended" && record.status !== "archived" ? <Button variant="secondary" size="sm" aria-expanded={editing} onClick={() => setEditing((value) => !value)}>{editing ? "Tutup formulir" : "Ubah profil"}</Button> : null}
        </div>
      </Card>

      {editing && record.status !== "suspended" && record.status !== "archived" ? <ApplicationForm record={record} userName={userName} onSaved={(saved) => { setRecord(saved); }} /> : null}

      <ConsultantWalletSection record={record} />

      {record.status !== "suspended" && record.status !== "archived" ? (
        <>
          <ConsultantPracticeControls onChanged={() => { load(); }} />
          <ConsultantVerificationDocs onChanged={() => { load(); }} />
        </>
      ) : null}

      <section aria-labelledby="permintaan" className="space-y-4">
            <h2 id="permintaan" className="font-serif text-2xl font-semibold">Permintaan sesi masuk</h2>
            <ConsultantBookings />
      </section>
      <section aria-labelledby="pesanan-jasa" className="space-y-4">
        <h2 id="pesanan-jasa" className="font-serif text-2xl font-semibold">Pesanan jasa</h2>
        <PortalOrders consultantId={record.id} />
      </section>
      {record.status === "verified" ? (
        <>
          <section aria-labelledby="kelola-jasa" className="space-y-4">
            <h2 id="kelola-jasa" className="font-serif text-2xl font-semibold">Kelola jasamu</h2>
            <ConsultantServices consultant={record} />
          </section>
          <section aria-labelledby="ajukan-buku" className="space-y-4">
            <h2 id="ajukan-buku" className="font-serif text-2xl font-semibold">Buku & modul karyamu di Toko</h2>
            <ConsultantProductsSection />
          </section>
          <section aria-labelledby="tanya-komunitas" className="space-y-4">
            <h2 id="tanya-komunitas" className="font-serif text-2xl font-semibold">Pertanyaan komunitas</h2>
            <p className="max-w-2xl text-sm text-muted">Pertanyaan di bidang keahlianmu yang belum kamu jawab. Jawaban membantu pebisnis dan memperkenalkan keahlianmu.</p>
            <PortalCommunity />
          </section>
          <PromoSection consultant={record} />
        </>
      ) : null}
    </div>
  );
}

// Admin menangani profil contoh sebagai operator, sehingga alur pemesan tetap dapat dicoba dari awal sampai akhir.
function OperatorMode() {
  const [consultantId, setConsultantId] = useState(CONSULTANTS[0].id);
  const consultant = findConsultant(consultantId) ?? CONSULTANTS[0];
  return (
    <div className="space-y-10">
      <Alert tone="info" title="Mode operator">
        Profil contoh tidak punya akun, jadi admin menanggapi permintaan, pesanan, chat, dan pertanyaan atas nama profil yang dipilih. Pemesan melihatnya sebagai &quot;Operator Konsulara&quot;.
      </Alert>
      <Card className="flex flex-wrap items-end gap-4">
        <label className="min-w-64 flex-1 space-y-1.5 text-sm">
          <span className="font-semibold">Tangani profil contoh</span>
          <Select value={consultant.id} onChange={(event) => setConsultantId(event.target.value)} options={CONSULTANTS.map((item) => ({ value: item.id, label: `${item.name} — ${item.title}` }))} />
        </label>
      </Card>
      <section aria-labelledby="permintaan" className="space-y-4">
        <h2 id="permintaan" className="font-serif text-2xl font-semibold">Permintaan sesi masuk</h2>
        <ConsultantBookings key={consultant.id} operatorFor={consultant.id} />
      </section>
      <section aria-labelledby="pesanan-jasa" className="space-y-4">
        <h2 id="pesanan-jasa" className="font-serif text-2xl font-semibold">Pesanan jasa masuk</h2>
        <PortalOrders consultantId={consultant.id} />
      </section>
      <section aria-labelledby="tanya-komunitas" className="space-y-4">
        <h2 id="tanya-komunitas" className="font-serif text-2xl font-semibold">Pertanyaan komunitas</h2>
        <PortalCommunity key={consultant.id} operatorFor={consultant.id} />
      </section>
      <PromoSection key={consultant.id} consultant={consultant} />
    </div>
  );
}

export function ConsultantPortal() {
  const { user, loading } = useAuth();
  if (loading) return <p role="status" className="text-sm text-muted">Memeriksa sesi masuk...</p>;
  if (!user) {
    return (
      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-semibold">Bergabung sebagai konsultan resmi</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">
          <li>Daftar akun konsultan, lalu isi bukti keahlian, pendidikan/sertifikasi, dan tautan profesional (seperti LinkedIn atau portofolio).</li>
          <li><strong>Verifikasi ketat oleh Admin:</strong> profil tidak langsung tampil agar pebisnis aman dari konsultan gadungan. Admin memeriksa kredensialmu sebelum memberi lencana Terverifikasi.</li>
          <li>Terima permintaan janji dari pemesan; begitu pemesan membayar dalam 1 jam, Ruang Chat terbuka otomatis untuk sesi 60 menit.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Link href="/daftar?peran=konsultan" className={buttonVariants()}>Daftar sebagai konsultan</Link>
          <Link href="/masuk?next=%2Fportal-konsultan" className={buttonVariants({ variant: "secondary" })}>Sudah punya akun? Masuk</Link>
        </div>
      </Card>
    );
  }
  if (user.role === "admin") return <OperatorMode />;
  if (user.role === "pebisnis") {
    return (
      <Alert tone="warning" title="Akunmu terdaftar sebagai pebisnis">
        Portal ini hanya untuk konsultan. Untuk menjadi konsultan, daftar akun terpisah dengan email lain lewat <Link href="/daftar?peran=konsultan" className="font-medium underline underline-offset-4">halaman pendaftaran konsultan</Link>.
      </Alert>
    );
  }
  return <RealConsultant userName={user.name} />;
}
