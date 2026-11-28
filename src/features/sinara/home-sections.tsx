import Link from "next/link";
import { ChevronDown, Quote } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { ARTICLES } from "@/features/sinara/articles";
import { CATEGORIES } from "@/features/sinara/categories";
import { PublicConsultantCount } from "@/features/sinara/public-consultants";
import { PortraitIllustration } from "@/features/sinara/portrait";
import { PROBLEMS } from "@/features/sinara/problems";
import { PublicServiceCount } from "@/features/sinara/service-catalog";

// Angka diambil langsung dari isi prototipe, bukan jumlah pengguna.
export function ContentStats() {
  const stats = [
    { value: <PublicConsultantCount />, label: "konsultan tersedia" },
    { value: CATEGORIES.length, label: "bidang masalah" },
    { value: PROBLEMS.length, label: "masalah bisnis A-Z" },
    { value: ARTICLES.length, label: "artikel bisnis" },
    { value: <PublicServiceCount />, label: "jasa siap pesan" },
  ];
  return (
    <section aria-label="Isi layanan" className="rounded-2xl border border-border bg-surface px-4 py-5 sm:px-6">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((item) => (
          <div key={item.label} className="text-center">
            <dd className="font-serif text-3xl font-semibold text-brand-strong">{item.value}</dd>
            <dt className="text-xs text-muted">{item.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PromoBanners() {
  return (
    <section aria-label="Penawaran" className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand/30 bg-brand-soft p-6">
        <div className="space-y-2">
          <Badge tone="info">Gratis</Badge>
          <h2 className="font-serif text-2xl font-medium">Cek Masalah tanpa daftar</h2>
          <p className="text-sm leading-relaxed">Ceritakan masalah usahamu, dapatkan dugaan bidang, tingkat urgensi, dan langkah awal. Tidak perlu akun.</p>
        </div>
        <Link href="/cek-masalah" className={buttonVariants({ className: "self-start" })}>Mulai Cek Masalah</Link>
      </div>
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-accent/40 bg-accent-soft p-6">
        <div className="space-y-2">
          <Badge tone="warning">Baru</Badge>
          <h2 className="font-serif text-2xl font-medium">Konsultasi tatap muka</h2>
          <p className="text-sm leading-relaxed">Pilih konsultan yang bisa ditemui langsung di kotanya, atau pesan jasa siap pakai seperti pembukuan, perizinan, dan audit toko online.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/konsultan" className={buttonVariants({ variant: "secondary" })}>Cari Konsultan</Link>
          <Link href="/jasa" className={buttonVariants({ variant: "ghost" })}>Lihat Jasa</Link>
        </div>
      </div>
    </section>
  );
}

const TESTIMONIALS = [
  { seed: "contoh-ulasan-1", name: "Pemilik kedai kopi", city: "Makassar", text: "Setelah cerita lewat Cek Masalah, saya jadi tahu masalahnya ada di pemasaran, bukan di rasa. Langkah awalnya jelas dan bisa langsung dicoba." },
  { seed: "contoh-ulasan-2", name: "Penjual kue rumahan", city: "Surabaya", text: "Saya baca artikel dan bertanya di Komunitas dulu, lalu lanjut sesi 60 menit dengan konsultan keuangan. Pembahasannya langsung tepat sasaran." },
  { seed: "contoh-ulasan-3", name: "Pemilik toko pakaian", city: "Bandung", text: "Buku panduan harga jual di Toko Konsulara membuat saya sadar beberapa produk ternyata hampir tidak untung. Harga akhirnya saya sesuaikan." },
];

export function Testimonials() {
  return (
    <section aria-labelledby="ulasan" className="space-y-5">
      <div className="space-y-2">
        <h2 id="ulasan" className="font-serif text-2xl font-medium sm:text-3xl">Cerita pengguna (contoh)</h2>
        <p className="text-sm text-muted">Ulasan berikut ditulis sebagai contoh tampilan untuk demo. Bukan dari pengguna nyata.</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {TESTIMONIALS.map((item) => (
          <li key={item.seed} className="flex">
            <Card as="article" className="flex w-full flex-col gap-4">
              <Quote aria-hidden className="size-6 text-accent" />
              <p className="text-sm leading-relaxed">{item.text}</p>
              <div className="mt-auto flex items-center gap-3 border-t border-border pt-4">
                <span aria-hidden className="inline-flex size-10 shrink-0 overflow-hidden rounded-full ring-2 ring-border"><PortraitIllustration seed={item.seed} className="size-full" /></span>
                <div>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-muted">{item.city} · <Badge tone="warning" className="align-middle">Contoh</Badge></p>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

const FAQ = [
  { q: "Apakah Konsulara gratis?", a: "Cek Masalah, Chat agen awal, artikel, Masalah A-Z, dan baca Komunitas dapat dipakai tanpa biaya. Sesi konsultasi 60 menit dan jasa berbayar sesuai tarif konsultan (pembayaran bawaan masih simulasi, dengan dukungan Midtrans opsional)." },
  { q: "Bagaimana mencegah konsultan palsu agar pelanggan tidak rugi?", a: "Konsultan yang mendaftar tidak langsung tampil di publik. Pendaftar wajib mengunggah foto wajah, Kartu Tanda Penduduk (KTP), Daftar Riwayat Hidup (CV) PDF, bukti keahlian, dan rekening bank atas nama KTP untuk diperiksa Admin. Selain itu: (1) pemesan mengirim janji dulu tanpa bayar, baru bayar dalam 1 jam setelah konsultan menyetujui; (2) dana ditahan aman di sistem sampai sesi selesai dan dikonfirmasi klien (atau lewat 24 jam tanpa komplain); (3) ulasan hanya bisa ditulis pemesan yang sesinya selesai; dan (4) pelanggan bisa melaporkan konsultan bermasalah agar ditangguhkan admin." },
  { q: "Siapa yang menginput buku di Toko Konsulara? Apakah siapa saja bebas jualan?", a: "Tidak boleh sembarang orang. Seluruh buku di Toko Konsulara dikurasi Admin (toko resmi platform) agar bebas dari buku bajakan atau penipuan. Konsultan terverifikasi atau penerbit mitra yang punya buku bisnis asli dapat mengajukannya untuk diperiksa kelayakan isi, hak cipta, dan stoknya sebelum tampil di toko." },
  { q: "Apa bedanya konsultan Terverifikasi dan Profil contoh?", a: "Konsultan Terverifikasi adalah pendaftar nyata yang sudah lolos pemeriksaan Admin. Sedangkan profil bertanda Profil contoh adalah data fiktif bawaan untuk mencoba alur layanan (ditangani Admin dalam mode operator dan dapat disembunyikan kapan saja dari Dashboard Admin)." },
  { q: "Apa bedanya agen dan konsultan?", a: "Agen adalah program yang membantu analisis awal dan mengarahkan kamu. Konsultan adalah manusia yang menilai kondisi usahamu secara langsung. Agen tidak menggantikan konsultan." },
  { q: "Apakah percakapan saya dikirim ke AI?", a: "Hanya bila kamu memakai mode Copilot SDK dan mencentang persetujuan. Pada mode aturan lokal (MOCK) semuanya berjalan di browser. Detailnya ada di Kebijakan Privasi." },
  { q: "Apakah bisa konsultasi tatap muka?", a: "Konsultan yang mengaktifkan layanan tatap muka dapat ditemui langsung di kotanya. Pilih kanal Tatap muka saat membuat janji, atau gunakan filter Bisa tatap muka di Cari Konsultan." },
];

export function Faq() {
  return (
    <section aria-labelledby="faq" className="space-y-5">
      <h2 id="faq" className="font-serif text-2xl font-medium sm:text-3xl">Pertanyaan yang sering diajukan</h2>
      <div className="divide-y divide-border rounded-xl border border-border bg-surface">
        {FAQ.map((item) => (
          <details key={item.q} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {item.q}
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-muted">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
