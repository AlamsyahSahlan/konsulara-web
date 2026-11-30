import { ChevronDown } from "lucide-react";

import { ARTICLES } from "@/features/sinara/articles";
import { CATEGORIES } from "@/features/sinara/categories";
import { PublicConsultantCount } from "@/features/sinara/public-consultants";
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

const FAQ = [
  { q: "Apakah Konsulara gratis?", a: "Cek Masalah, Chat agen awal, artikel, Masalah A-Z, dan baca Komunitas dapat dipakai tanpa biaya. Sesi konsultasi 60 menit dan jasa berbayar sesuai tarif konsultan (pembayaran bawaan masih simulasi, dengan dukungan Midtrans opsional)." },
  { q: "Bagaimana mencegah konsultan palsu agar pelanggan tidak rugi?", a: "Konsultan yang mendaftar tidak langsung tampil di publik. Pendaftar wajib mengunggah foto wajah, Kartu Tanda Penduduk (KTP), Daftar Riwayat Hidup (CV) PDF, bukti keahlian, dan rekening bank atas nama KTP untuk diperiksa Admin. Selain itu: (1) pemesan mengirim janji dulu tanpa bayar, baru bayar dalam 1 jam setelah konsultan menyetujui; (2) dana ditahan aman di sistem sampai sesi selesai dan dikonfirmasi klien (atau lewat 24 jam tanpa komplain); (3) ulasan hanya bisa ditulis pemesan yang sesinya selesai; dan (4) pelanggan bisa melaporkan konsultan bermasalah agar ditangguhkan admin." },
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
