import type { Metadata } from "next";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { LegalPage, LegalSection } from "@/features/sinara/legal-page";

export const metadata: Metadata = {
  title: "Syarat Layanan",
  description: "Ketentuan penggunaan Konsulara: sifat layanan, akun, pembayaran simulasi, batasan hasil, tanggung jawab pengguna, dan konten.",
};

export default function SyaratPage() {
  return (
    <LegalPage title="Syarat Layanan" description="Ketentuan penggunaan Konsulara." updated="28 Oktober 2026">
      <Alert tone="warning" title="Draf, belum ditinjau ahli hukum">
        Syarat ini menjelaskan sifat layanan saat ini. Syarat layanan final perlu disusun bersama ahli hukum sebelum layanan dibuka untuk umum secara luas.
      </Alert>

      <LegalSection id="sifat" title="1. Sifat layanan">
        <p>Konsulara mempertemukan pebisnis dengan konsultan. Layanan ini masih tahap pengembangan: <strong>pembayaran bersifat simulasi</strong> (tidak ada uang yang berpindah dan tidak ada gateway pembayaran sungguhan), serta profil bertanda &quot;Profil contoh&quot; adalah data fiktif dengan rating dan ulasan contoh. Konsultan bertanda &quot;Terverifikasi&quot; adalah orang sungguhan yang profilnya diperiksa admin berdasarkan data yang mereka berikan; pemeriksaan ini bukan jaminan kualitas atau lisensi profesi.</p>
      </LegalSection>

      <LegalSection id="akun" title="2. Akun, verifikasi konsultan, dan pengelolaan toko">
        <ul className="list-inside list-disc space-y-1.5">
          <li>Anda bertanggung jawab atas kerahasiaan kata sandi dan aktivitas di akun Anda. Gunakan satu akun per orang.</li>
          <li>Akun dapat dinonaktifkan bila melanggar syarat ini, misalnya spam, penipuan, pemalsuan identitas, atau pelecehan.</li>
          <li><strong>Verifikasi konsultan:</strong> Pendaftar konsultan wajib melampirkan bukti pengalaman, sertifikasi/pendidikan, dan tautan profesional yang jujur. Profil baru tertahan sampai disetujui Admin, dan perubahan kredensial memerlukan verifikasi ulang. Jika terbukti konsultan palsu atau merugikan pemesan, Admin berhak menangguhkan akun dan membatalkan transaksi aktif dengan pengembalian dana penuh (simulasi).</li>
          <li><strong>Kurasi Toko Konsulara:</strong> Pengguna umum tidak diizinkan mengunggah produk bebas ke Toko. Seluruh buku dikurasi dan diinput terpusat oleh Admin resmi (termasuk buku karya konsultan terverifikasi atau penerbit mitra yang lolos pemeriksaan hak cipta, mutu materi, dan stok).</li>
        </ul>
      </LegalSection>

      <LegalSection id="pemesanan" title="3. Pemesanan, pembatalan, dan pengembalian dana">
        <ul className="list-inside list-disc space-y-1.5">
          <li>Pemesanan harus dibayar dalam 30 menit, bila tidak maka kedaluwarsa dan jadwal dilepas.</li>
          <li>Setelah dibayar, konsultan menerima atau menolak. Bila ditolak, atau dibatalkan oleh konsultan, dana dikembalikan penuh.</li>
          <li>Bila Anda membatalkan sebelum konsultan menerima, dana dikembalikan penuh. Bila Anda membatalkan setelah sesi dikonfirmasi, pembayaran tidak dikembalikan.</li>
          <li>Karena pembayaran masih simulasi, seluruh pengembalian dana juga hanya berupa catatan status.</li>
        </ul>
      </LegalSection>

      <LegalSection id="hasil" title="4. Bukan nasihat profesional">
        <p>Hasil Cek Masalah, jawaban agen, dan artikel adalah informasi edukasi umum. Semuanya bukan nasihat hukum, pajak, keuangan, atau investasi, dan bukan jaminan keuntungan atau hasil usaha. Keputusan usaha tetap tanggung jawab Anda; untuk keputusan penting, konsultasikan dengan profesional yang berwenang. Konsultan bertanggung jawab atas saran yang mereka berikan, bukan Konsulara.</p>
      </LegalSection>

      <LegalSection id="ai" title="5. Agen dan model AI">
        <p>Agen mode MOCK bekerja dengan aturan dan kata kunci. Mode AI (bila diaktifkan) memakai model bahasa yang dapat keliru atau mengarang. Tinjau jawabannya sebagai hipotesis. Agen tidak menggantikan konsultan manusia.</p>
      </LegalSection>

      <LegalSection id="pengguna" title="6. Tanggung jawab pengguna">
        <ul className="list-inside list-disc space-y-1.5">
          <li>Isi informasi dengan jujur dan jangan memasukkan data pribadi sensitif, data pelanggan, atau rahasia usaha pada kolom bebas, terutama di komunitas yang tampil publik.</li>
          <li>Jangan memakai layanan untuk hal yang melanggar hukum, menyesatkan, atau merugikan pihak lain. Jangan mengajak transaksi di luar platform, mengirim spam, atau melecehkan.</li>
          <li>Jangan mencoba mengganggu, membebani, atau menembus keamanan layanan.</li>
          <li>Konten yang melanggar dapat dilaporkan dan disembunyikan admin, dan akun pelanggar dapat dinonaktifkan.</li>
        </ul>
      </LegalSection>

      <LegalSection id="konten" title="7. Konten dan dokumen">
        <p>Template dokumen (SOP, perjanjian, surat pengingat) adalah contoh umum. Perjanjian sebaiknya ditinjau konsultan legalitas sebelum ditandatangani. Artikel dan materi promosi yang dibuat Agen Promosi perlu Anda periksa sebelum dipakai, termasuk kebenaran klaim yang Anda sampaikan.</p>
      </LegalSection>

      <LegalSection id="batas" title="8. Batas tanggung jawab">
        <p>Layanan disediakan apa adanya, tanpa jaminan ketersediaan atau ketepatan. Sejauh diizinkan hukum, pengelola tidak bertanggung jawab atas kerugian yang timbul dari penggunaan informasi, alat, atau saran konsultan di sini.</p>
      </LegalSection>

      <LegalSection id="data" title="9. Data dan privasi">
        <p>Cara data diproses dijelaskan di <Link href="/privasi" className="font-medium underline underline-offset-4">Kebijakan Privasi</Link>.</p>
      </LegalSection>

      <LegalSection id="perubahan" title="10. Perubahan syarat">
        <p>Syarat dapat berubah seiring berkembangnya layanan, misalnya saat pembayaran sungguhan ditambahkan. Tanggal pembaruan tertera di bagian atas halaman.</p>
      </LegalSection>
    </LegalPage>
  );
}
