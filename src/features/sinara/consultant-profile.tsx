import Link from "next/link";
import { Briefcase, MapPin, Star } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { BookingPanel } from "@/features/sinara/booking-panel";
import { findCategory, type CategoryId } from "@/features/sinara/categories";
import { ConsultantAvatar } from "@/features/sinara/consultant-card";
import { formatRupiah, SESSION_DURATION_MINUTES, type Consultant } from "@/features/sinara/consultants";
import { ReviewsList } from "@/features/sinara/reviews-list";

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function ConsultantProfileView({ consultant, categoryId, bookable = true }: { consultant: Consultant; categoryId: CategoryId; bookable?: boolean }) {
  const real = consultant.real === true;
  return (
    <div className="space-y-8">
      <nav aria-label="Jejak halaman" className="text-sm text-muted">
        <Link href="/konsultan" className="underline-offset-4 hover:underline">Cari Konsultan</Link> / <span aria-current="page">{consultant.name}</span>
      </nav>
      {!bookable ? <Alert tone="warning" title="Profil tidak menerima pemesanan">Ini pratinjau untuk pemilik atau admin. Profil sedang tidak tersedia di katalog publik.</Alert> : real ? (
        <Alert tone="success" title="Konsultan terverifikasi & perlindungan pelanggan">Profil ini dibuat oleh konsultan sungguhan yang identitas serta bukti keahliannya telah diperiksa Admin Konsulara. Rating hanya berasal dari pemesan yang sesinya tuntas. Jika konsultan menolak, membatalkan, atau terbukti melanggar sehingga dibatalkan admin, dana dikembalikan penuh (simulasi). Laporkan jika menemukan indikasi pelanggaran.</Alert>
      ) : (
        <Alert tone="warning" title="Profil contoh untuk demo">Konsultan ini adalah data fiktif untuk memperagakan alur layanan. Rating, ulasan, dan tarif bukan data nyata.</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <Card className="space-y-5">
            <div className="flex flex-wrap items-start gap-5">
              <ConsultantAvatar name={consultant.name} id={consultant.id} size="lg" photoUrl={consultant.photoUrl} />
              <div className="min-w-0 space-y-2">
                <h1 className="font-serif text-3xl font-semibold tracking-tight">{consultant.name}</h1>
                <p className="text-muted">{consultant.title}</p>
                <div className="flex flex-wrap gap-1.5">
                  {real ? <Badge tone="success">Konsultan terverifikasi</Badge> : null}
                  <Badge tone={consultant.online ? "success" : "neutral"}>{consultant.online ? "Online" : "Terjadwal"}</Badge>
                  {consultant.acceptingClients === false ? <Badge tone="warning">Istirahat sementara</Badge> : null}
                  {consultant.hasVerifiedDocs ? <Badge tone="success">Dokumen & Identitas Diperiksa</Badge> : null}
                  {consultant.categories.map((cid) => <Badge key={cid} tone="info">{findCategory(cid)?.name}</Badge>)}
                </div>
              </div>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <li className="inline-flex items-center gap-1.5"><Star aria-hidden className="size-4 text-accent-strong" /> {real && consultant.reviews === 0 ? "Belum ada ulasan" : `${consultant.rating.toFixed(1)} (${consultant.reviews} ulasan${real ? "" : " contoh"})`}</li>
              <li className="inline-flex items-center gap-1.5"><Briefcase aria-hidden className="size-4" /> {consultant.experienceYears} tahun pengalaman</li>
              <li className="inline-flex items-center gap-1.5"><MapPin aria-hidden className="size-4" /> {consultant.city}</li>
            </ul>
          </Card>

          <Card as="section" aria-labelledby="tentang" className="space-y-3">
            <h2 id="tentang" className="font-semibold">Tentang konsultan</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{consultant.bio}</p>
            <h3 className="pt-2 text-sm font-semibold">Bidang keahlian</h3>
            <ul className="flex flex-wrap gap-2">
              {consultant.expertise.map((item) => <li key={item}><Badge>{item}</Badge></li>)}
            </ul>
          </Card>

          <Card as="section" aria-labelledby="jadwal-praktik" className="space-y-3">
            <h2 id="jadwal-praktik" className="font-semibold">Jadwal praktik rutin</h2>
            <p className="text-sm text-muted">Hari: {consultant.days.map((day) => DAY_NAMES[day]).join(", ")}. Jam sesi: {consultant.slots.join(", ")}.</p>
            <p className="text-sm"><span className="font-semibold">{formatRupiah(consultant.priceIdr)}</span> <span className="text-muted">per sesi ({SESSION_DURATION_MINUTES} menit · harga penuh{real ? "" : ", tarif contoh"})</span></p>
            <p className="text-xs text-muted">1 sesi konsultasi berdurasi {SESSION_DURATION_MINUTES} menit dengan harga penuh (tanpa paket diskon). Jika ingin lanjut lewat {SESSION_DURATION_MINUTES} menit, silakan pesan sesi baru.</p>
          </Card>

          {real ? <ReviewsList consultantId={consultant.id} /> : null}
        </div>

        {bookable ? <BookingPanel consultant={consultant} categoryId={categoryId} /> : null}
      </div>
    </div>
  );
}
