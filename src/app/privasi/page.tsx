import type { Metadata } from "next";

import { Alert } from "@/components/ui/alert";
import { LegalPage, LegalSection } from "@/features/sinara/legal-page";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Data apa yang disimpan Konsulara, di mana disimpan, siapa yang dapat melihatnya, kapan pesan dikirim ke layanan AI, dan cara menghapusnya.",
};

export default function PrivasiPage() {
  return (
    <LegalPage title="Kebijakan Privasi" description="Penjelasan apa adanya tentang data yang diproses Konsulara." updated="28 Oktober 2026">
      <Alert tone="warning" title="Draf, belum ditinjau ahli hukum">
        Kebijakan ini menjelaskan perilaku aplikasi saat ini. Sebelum dibuka untuk umum secara luas, kebijakan perlu disusun ulang bersama ahli hukum sesuai peraturan pelindungan data pribadi yang berlaku.
      </Alert>

      <LegalSection id="akun" title="Data akun">
        <p>Saat mendaftar, kami menyimpan nama, email, nomor HP (bila Anda mengisinya), peran akun, dan hash kata sandi (scrypt; kata sandi asli tidak disimpan). Sesi masuk memakai cookie bernama <code>konsulara_session</code> yang bersifat httpOnly dan berlaku maksimal 14 hari; yang tersimpan di server hanya hash dari tokennya.</p>
      </LegalSection>

      <LegalSection id="tersimpan" title="Data yang tersimpan di server">
        <p>Data berikut disimpan di basis data SQLite pada server yang menjalankan aplikasi, bukan di browser Anda:</p>
        <ul className="list-inside list-disc space-y-1.5">
          <li><strong>Janji dan pesanan jasa</strong>: nama yang Anda tulis, ringkasan masalah, jadwal, status, dan invoice. Konsultan hanya melihatnya setelah pemesan membayar.</li>
          <li><strong>Pesan chat</strong> di Ruang Chat. Hanya pemesan dan konsultan terkait yang dapat membacanya. Pesan yang dilaporkan dapat ditinjau admin.</li>
          <li><strong>Pertanyaan dan jawaban komunitas</strong> bersifat publik, termasuk nama tampilan yang Anda pilih. <strong>Ulasan</strong> menampilkan nama yang Anda pakai saat memesan.</li>
          <li><strong>Profil konsultan</strong>: data profil tampil publik setelah diverifikasi; catatan kredensial dan tautan profil hanya dilihat admin. Foto profil disimpan di basis data.</li>
          <li><strong>Notifikasi</strong>, <strong>laporan penyalahgunaan</strong>, dan <strong>catatan audit</strong> tindakan penting (misalnya verifikasi konsultan dan moderasi).</li>
        </ul>
        <p>Administrator server dan admin Konsulara memiliki akses teknis ke basis data ini untuk operasional dan moderasi. Profil yang bertanda &quot;Profil contoh&quot; tidak punya akun; pesanan dan chat untuknya ditangani admin sebagai &quot;Operator Konsulara&quot;.</p>
      </LegalSection>

      <LegalSection id="pembayaran" title="Pembayaran">
        <p>Pembayaran di Konsulara saat ini <strong>simulasi</strong>. Tidak ada data kartu, rekening, atau e-wallet yang diminta atau diproses, dan tidak ada uang yang berpindah. Invoice dan metode yang Anda pilih hanya dicatat sebagai bagian dari peragaan alur.</p>
      </LegalSection>

      <LegalSection id="notifikasi" title="Notifikasi email dan WhatsApp">
        <p>Notifikasi di dalam aplikasi berfungsi penuh. Pengiriman email dan WhatsApp <strong>belum terhubung ke penyedia mana pun</strong>: pesannya hanya dicatat di antrean internal dan tidak dikirim keluar. Karena itu tidak ada data Anda yang diteruskan ke penyedia email atau WhatsApp saat ini.</p>
      </LegalSection>

      <LegalSection id="cek-masalah" title="Cek Masalah">
        <p>Cek Masalah mode MOCK berjalan sepenuhnya di browser Anda. Angka dan teks yang Anda isi tidak dikirim ke server.</p>
      </LegalSection>

      <LegalSection id="chat" title="Chat dengan AI">
        <p>Chat AI memiliki mode <strong>MOCK</strong> yang berjalan di browser dan tidak mengirim apa pun, serta dua mode AI: <strong>Gemini (AI)</strong> dan <strong>Copilot SDK (AI)</strong>. Bila Gemini diaktifkan pemilik server, mode Gemini menggantikan MOCK. Mode AI hanya dapat dipakai setelah Anda mencentang persetujuan. Pada mode AI, hingga 12 pesan terakhir dari percakapan Anda dikirim ke server aplikasi, lalu diteruskan ke layanan Google Gemini atau GitHub Copilot untuk diproses model AI memakai akun pemilik server.</p>
        <ul className="list-inside list-disc space-y-1.5">
          <li>Aplikasi tidak menyimpan isi percakapan dengan AI di basis data. Log server mencatat metadata permintaan seperti waktu dan status, bukan isi pesan.</li>
          <li>Kebijakan Google atau GitHub berlaku untuk data yang dikirim ke layanan tersebut. Pada Gemini Free Tier, Google dapat memakai data untuk meningkatkan layanannya.</li>
          <li>Pesan yang mengarah pada keinginan menyakiti diri dijawab lokal dan tidak dikirim ke model.</li>
        </ul>
        <p>Chat dengan konsultan manusia di Ruang Chat berbeda dari chat dengan AI dan tidak melewati layanan AI.</p>
      </LegalSection>

      <LegalSection id="cookie" title="Cookie dan pelacakan">
        <p>Situs tidak memasang pelacak iklan atau analitik pihak ketiga. Cookie yang dipakai: <code>konsulara_session</code> untuk akun Anda. Cookie ini httpOnly dan diperlukan agar fitur masuk berjalan.</p>
      </LegalSection>

      <LegalSection id="hak" title="Mengubah dan menghapus data Anda">
        <ul className="list-inside list-disc space-y-1.5">
          <li>Ubah nama dan nomor HP di halaman <strong>Akun Saya</strong>, dan ganti kata sandi kapan saja (perangkat lain otomatis keluar).</li>
          <li><strong>Hapus akun</strong> di halaman Akun Saya memerlukan kata sandi dan penyelesaian atau pembatalan seluruh transaksi aktif. Nama, email, nomor HP, dan alamat pengiriman dianonimkan, semua sesi masuk dicabut, serta profil konsultan diarsipkan. Catatan transaksi, janji, dan konten yang sudah dipublikasikan tetap tersimpan tanpa identitas akun Anda agar pihak lain tidak kehilangan riwayat.</li>
          <li>Admin dapat menangguhkan atau mengarsipkan profil dengan alasan tercatat, tanpa menghapus riwayat konsultasi dan bukti transaksi.</li>
          <li>Versi lama prototipe menyimpan data demo di browser (localStorage). Data itu tidak lagi dipakai; Anda dapat menghapusnya lewat pengaturan data situs di browser.</li>
          <li>Fitur pemulihan kata sandi lewat email belum tersedia. Hubungi admin bila Anda kehilangan akses.</li>
        </ul>
      </LegalSection>

      <LegalSection id="perubahan" title="Perubahan kebijakan">
        <p>Kebijakan ini akan diperbarui bila cara kerja aplikasi berubah, misalnya saat gateway pembayaran sungguhan atau pengiriman email ditambahkan. Tanggal pembaruan tertera di bagian atas halaman.</p>
      </LegalSection>
    </LegalPage>
  );
}
