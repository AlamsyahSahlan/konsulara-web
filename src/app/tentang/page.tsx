import type { Metadata } from "next";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { LegalPage, LegalSection } from "@/features/sinara/legal-page";
import { ARTICLES } from "@/features/sinara/articles";
import { CATEGORIES } from "@/features/sinara/categories";
import { CONSULTANTS } from "@/features/sinara/consultants";
import { PROBLEMS } from "@/features/sinara/problems";

export const metadata: Metadata = {
  title: "Tentang Konsulara",
  description: "Konsulara membantu pemilik usaha mengenali masalah bisnisnya lalu terhubung dengan konsultan yang tepat. Kenali cara kerja dan batasan prototipe ini.",
};

export default function TentangPage() {
  return (
    <LegalPage title="Tentang Konsulara" description="Layanan konsultasi bisnis online yang mempertemukan masalah usaha dengan konsultan yang tepat." updated="28 Oktober 2026">
      <Alert tone="warning" title="Konsulara masih dalam tahap pengembangan">
        Akun, pemesanan, chat dengan konsultan, dan verifikasi konsultan sudah berjalan dengan basis data di server. Pembayaran masih <strong>simulasi</strong>, pengiriman email dan WhatsApp belum terhubung, dan profil bertanda &quot;Profil contoh&quot; adalah data fiktif.
      </Alert>

      <LegalSection id="misi" title="Mengapa Konsulara ada">
        <p>Banyak pemilik usaha kecil tahu ada yang salah dengan usahanya, tetapi tidak yakin masalahnya ada di mana dan harus bertanya kepada siapa. Konsulara dirancang seperti layanan konsultasi kesehatan online, tetapi untuk bisnis: ceritakan masalahmu, kenali bidangnya, lalu terhubung dengan konsultan yang sesuai.</p>
      </LegalSection>

      <LegalSection id="cara-kerja" title="Cara kerja">
        <ol className="list-inside list-decimal space-y-1.5">
          <li><Link href="/cek-masalah" className="font-medium underline underline-offset-4">Cek Masalah</Link> atau <Link href="/chat" className="font-medium underline underline-offset-4">Chat</Link> membantu mengenali bidang masalah dan urgensinya.</li>
          <li>Agen Pengarah menyarankan konsultan dari bidang yang sesuai.</li>
          <li>Kamu memilih jadwal dan mengirim ringkasan masalah terlebih dahulu (belum membayar).</li>
          <li>Konsultan menyetujui permintaan, lalu kamu menyelesaikan pembayaran (simulasi) dalam 1 jam agar Ruang Chat terbuka dan kalian mulai berkonsultasi.</li>
        </ol>
      </LegalSection>

      <LegalSection id="isi" title="Yang tersedia saat ini">
        <ul className="list-inside list-disc space-y-1.5">
          <li>{CATEGORIES.length} bidang masalah dan {PROBLEMS.length} entri <Link href="/masalah" className="underline underline-offset-4">Masalah Bisnis A-Z</Link>.</li>
          <li>{ARTICLES.length} <Link href="/artikel" className="underline underline-offset-4">artikel bisnis</Link>.</li>
          <li>Akun pebisnis dan konsultan, verifikasi konsultan oleh admin, serta {CONSULTANTS.length} profil contoh opsional yang dapat disembunyikan oleh admin.</li>
          <li>Pemesanan sesi dengan invoice dan pembayaran simulasi, Ruang Chat dengan konsultan, ulasan, dan notifikasi di dalam aplikasi.</li>
          <li>Komunitas tanya-jawab yang dijawab konsultan terverifikasi, laporan penyalahgunaan, dan marketplace jasa dari konsultan nyata atau profil contoh.</li>
          <li>Chat dengan agen berbasis aturan (MOCK) atau, bila diaktifkan dan disetujui pengguna, model AI lewat Copilot SDK.</li>
        </ul>
      </LegalSection>

      <LegalSection id="keamanan-kualitas" title="Perlindungan dari konsultan palsu & kurasi buku">
        <ul className="list-inside list-disc space-y-1.5">
          <li><strong>Saringan konsultan berlapis:</strong> Pendaftar konsultan tidak langsung tampil di publik. Admin memeriksa foto wajah, Kartu Tanda Penduduk (KTP), Daftar Riwayat Hidup (CV) PDF, bukti keahlian, dan rekening bank atas nama KTP sebelum memberi status Terverifikasi. Perubahan bidang keahlian atau kredensial wajib melewati verifikasi ulang.</li>
          <li><strong>Perlindungan pelanggan:</strong> Pemesan mengirim permintaan janji tanpa membayar dulu. Setelah konsultan setuju, pembayaran dilakukan dalam 1 jam dan dana ditahan aman di sistem sampai sesi 60 menit selesai dan dikonfirmasi klien (atau lewat 24 jam tanpa komplain). Ulasan hanya dapat ditulis pemesan yang sesinya selesai.</li>
          <li><strong>Kurasi buku terpusat di Toko:</strong> Siapa saja <em>tidak</em> bebas memasukkan buku ke <Link href="/toko" className="underline underline-offset-4">Toko Konsulara</Link>. Katalog buku dikelola penuh oleh Tim Admin (toko resmi platform) atau berasal dari pengajuan konsultan terverifikasi dan penerbit mitra yang sudah lolos pemeriksaan isi, hak cipta, dan stok.</li>
        </ul>
      </LegalSection>

      <LegalSection id="batas" title="Batasan yang perlu diketahui">
        <ul className="list-inside list-disc space-y-1.5">
          <li>Hasil agen adalah hipotesis awal, bukan penilaian profesional dan bukan jaminan hasil usaha.</li>
          <li>Artikel dan buku panduan bersifat edukasi umum, bukan nasihat hukum, pajak, atau keuangan yang disesuaikan dengan kondisi usahamu.</li>
          <li>Pembayaran belum nyata (mode bawaan masih simulasi, dukungan Midtrans opsional), dan notifikasi email/WhatsApp dicatat di antrean Admin bila penyedia kirim pesan belum dihubungkan.</li>
          <li>Verifikasi konsultan memeriksa kelengkapan dokumen yang diberikan, bukan menjamin lisensi profesi atau hasil usaha.</li>
        </ul>
      </LegalSection>

      <LegalSection id="foto" title="Kredit foto">
        <p>Foto orang di situs ini adalah foto stok gratis dari <a href="https://www.pexels.com" className="underline underline-offset-4" rel="noreferrer">Pexels</a> dan hanya ilustrasi. Orang di foto bukan konsultan sungguhan, dan profil bertanda &quot;Profil contoh&quot; adalah data fiktif.</p>
      </LegalSection>

      <LegalSection id="kontak" title="Kontak">
        <p>Saluran kontak resmi belum tersedia. Untuk pertanyaan tentang layanan atau bantuan akun, hubungi pihak yang membagikan situs ini kepada Anda.</p>
        <p>Lihat juga <Link href="/privasi" className="underline underline-offset-4">Kebijakan Privasi</Link> dan <Link href="/syarat" className="underline underline-offset-4">Syarat Layanan</Link>.</p>
      </LegalSection>
    </LegalPage>
  );
}
