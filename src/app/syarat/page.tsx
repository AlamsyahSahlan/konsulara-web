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
          <li><strong>Verifikasi konsultan:</strong> Pendaftar konsultan wajib melampirkan nomor HP aktif, foto wajah profil, data &amp; foto Kartu Tanda Penduduk (KTP), Daftar Riwayat Hidup (CV) format PDF, minimal 1 bukti keahlian (sertifikat/ijazah atau portofolio), serta rekening bank pencairan yang namanya sama persis dengan nama di KTP. Lulusan baru boleh mendaftar (pengalaman 0 tahun), dan tautan LinkedIn bersifat opsional. Profil baru tertahan sampai disetujui Admin, dan perubahan kredensial memerlukan verifikasi ulang. Jika terbukti konsultan palsu atau merugikan pemesan, Admin berhak menangguhkan akun dan membatalkan transaksi aktif dengan pengembalian dana penuh (simulasi).</li>
          <li><strong>Kurasi Toko Konsulara:</strong> Pengguna umum tidak diizinkan mengunggah produk bebas ke Toko. Seluruh buku dikurasi dan diinput terpusat oleh Admin resmi (termasuk buku karya konsultan terverifikasi atau penerbit mitra yang lolos pemeriksaan hak cipta, mutu materi, dan stok).</li>
        </ul>
      </LegalSection>

      <LegalSection id="pemesanan" title="3. Pemesanan, pembatalan, dan pengembalian dana">
        <ul className="list-inside list-disc space-y-1.5">
          <li>Setiap sesi konsultasi berdurasi <strong>60 menit</strong> dengan tarif penuh sesuai harga konsultan (tanpa paket diskon). Jika pembahasan perlu dilanjutkan melewati 60 menit, pemesan membuat janji sesi baru dengan tarif penuh.</li>
          <li><strong>Konsultan setuju dulu, baru pemesan bayar:</strong> Pemesan mengirim permintaan jadwal dan ringkasan masalah tanpa membayar di awal. Jika konsultan menolak, tidak ada uang yang terpotong.</li>
          <li>Setelah konsultan menyetujui permintaan, tagihan diterbitkan dengan batas waktu bayar <strong>1 jam</strong> (atau sebelum jadwal sesi dimulai bila kurang dari 1 jam). Bila tidak dibayar sampai batas waktu habis, pemesanan kedaluwarsa dan jadwal otomatis dilepas.</li>
          <li>Setelah dibayar, Ruang Chat langsung terbuka dan dana ditahan aman sampai sesi selesai. Bila konsultan membatalkan atau tidak hadir 30 menit lewat jadwal, dana dikembalikan penuh. Bila Anda membatalkan sepihak setelah sesi dibayar, pembayaran tidak dikembalikan.</li>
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
        <p>Buku panduan di Toko Konsulara, artikel bisnis, dan materi promosi yang dibuat Agen Promosi bersifat referensi umum dan perlu Anda periksa kesesuaiannya sebelum dipakai, termasuk kebenaran klaim promosi yang Anda sampaikan.</p>
      </LegalSection>

      <LegalSection id="batas" title="8. Batas tanggung jawab">
        <p>Layanan disediakan apa adanya, tanpa jaminan ketersediaan atau ketepatan. Sejauh diizinkan hukum, pengelola tidak bertanggung jawab atas kerugian yang timbul dari penggunaan informasi, buku panduan, atau saran konsultan di sini.</p>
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
