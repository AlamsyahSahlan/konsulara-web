# Alur Konsulara: konsultasi bisnis ala Alodokter

Konsulara memindahkan pola layanan Alodokter (kesehatan) ke konsultasi bisnis. Dokumen ini menjelaskan alur, peran agen, data, dan batas prototipe.

## Alur pengguna

```
Pengunjung → artikel / beranda (tanpa daftar)
     ↓
Cek Masalah atau Chat → Agen Diagnosa mengenali bidang masalah + urgensi
     ↓
Agen Pengarah menyarankan konsultan sesuai bidang, rating, dan ketersediaan
     ↓
Daftar / masuk → pilih slot & kirim masalah (belum bayar) → masuk ke konsultan (menunggu persetujuan)
     ↓
Konsultan setuju → invoice diterbitkan (batas bayar 1 jam) → klien bayar (SIMULASI)
     ↓
Sesi terkonfirmasi & Ruang Chat langsung terbuka → konsultan menandai selesai
     ↓
Pebisnis konfirmasi selesai (atau lewat 24 jam) → Saldo Siap Dicairkan → pencairan otomatis ke rekening konsultan
```

Kebijakan sesi, pembatalan & perlindungan dana (escrow): setiap sesi konsultasi berdurasi **60 menit** dengan **harga penuh** (tanpa paket diskon); untuk melanjutkan lewat 60 menit, pemesan membuat sesi baru. Klien mengirim permintaan tanpa bayar terlebih dahulu (jam otomatis terkunci agar tidak bentrok); setelah konsultan menyetujui, tagihan diterbitkan dengan batas bayar **1 jam** (atau sampai jam sesi dimulai jika kurang dari 1 jam). Pemesanan yang tidak dibayar sampai batas waktu habis kedaluwarsa dan jadwal dilepas. Sesi yang tidak ditanggapi konsultan sampai jam jadwal tiba otomatis dibatalkan tanpa potongan dana. Saat pembayaran diterima, dana ditahan di rekening bersama platform (`escrow_holds`) dan Ruang Chat terbuka otomatis; dana baru berpindah ke **Saldo Siap Dicairkan** (masih di dompet akun Konsulara) setelah sesi/pesanan selesai dan dikonfirmasi pebisnis (atau lewat masa sanggah 24 jam tanpa komplain). Dari Saldo Siap Dicairkan, pencairan dapat diproses secara **otomatis** (mode simulasi sampai penyedia pembayaran produksi dihubungkan) atau lewat pemeriksaan manual Admin untuk kasus khusus/bermasalah. Konsultan tidak dapat menandai sesi selesai tanpa percakapan konsultasi atau catatan hasil sesi. Bila konsultan membatalkan setelah dibayar, tidak hadir 30 menit lewat jadwal, atau terbukti melanggar sehingga ditangguhkan lewat laporan, dana dikembalikan penuh (simulasi).

## Pemetaan Alodokter → Konsulara

| Alodokter | Konsulara |
| --- | --- |
| Cek gejala | Cek Masalah (`/cek-masalah`) |
| Chat dengan dokter | Chat Agen CHIKA (`/chat`), lalu Ruang Chat dengan konsultan manusia (`/konsultasi`) |
| Spesialisasi dokter | Tujuh bidang masalah: Keuangan, Pemasaran, Operasional, SDM, Legalitas, Digital, Strategi |
| Daftar dokter | Cari Konsultan (`/konsultan`) dengan filter bidang, online, tatap muka, dan urutan |
| Buat janji | Profil konsultan memuat slot 7 hari ke depan dan kanal chat, video, telepon, atau tatap muka; Janji Saya (`/janji`) dan Invoice (`/invoice/[id]`) |
| Penyakit A-Z | Masalah Bisnis A-Z (`/masalah`): 24 entri dari [problems-data.ts](../src/features/sinara/problems-data.ts) |
| Artikel kesehatan | Artikel Bisnis (`/artikel`): 22 artikel bawaan dan artikel yang ditulis admin |
| Komunitas | Komunitas Tanya-Jawab (`/komunitas`), dijawab konsultan terverifikasi |
| Aloshop | Jasa Konsultan (`/jasa`), ditangani penyedia nyata atau operator profil contoh |
| Sisi dokter | Portal Konsultan (`/portal-konsultan`) |
| Admin rumah sakit | Dashboard Admin (`/admin`) |

## Peran agen

| Agen | ID teknis | Tugas pada produk |
| --- | --- | --- |
| ARA Pengarah | `manager` | Mencocokkan hasil diagnosa dengan konsultan ([recommendConsultants](../src/features/sinara/diagnosis.ts)) |
| DIKA Diagnosa | `research` | Mengenali bidang, keyakinan, urgensi, penyebab, dan langkah awal ([diagnose](../src/features/sinara/diagnosis.ts)) |
| CHIKA Chat | `analytics` | Alur tanya-jawab dan serah-terima ([chat-engine.ts](../src/features/sinara/chat-engine.ts)) |
| PROMA Promosi | `marketing` | Judul, caption Instagram, dan pesan WhatsApp khusus konsultan terverifikasi ([promo.ts](../src/features/sinara/promo.ts)) |
| JADI Jadwal | `review` | Slot kosong, penguncian jam otomatis agar tidak bentrok, dan pembukaan jam saat batal/kedaluwarsa ([booking.ts](../src/features/sinara/booking.ts)) |
| LAPA Laporan | `document` | Ringkasan catatan hasil sesi 60 menit dan dokumen tagihan/kuitansi PDF ([invoice-pdf.ts](../src/server/platform/invoice-pdf.ts)) |

Semua agen berjalan sebagai **MOCK** secara default: pencocokan kata kunci dan templat deterministik tanpa model AI. Khusus **Chat**, pengguna dapat memilih mode **Copilot SDK** (lihat bagian di bawah). Hasilnya bukan penilaian profesional. Pesan yang mengarah pada krisis pribadi dijawab dengan pesan dukungan, tanpa diagnosa bisnis.

## Data dan penyimpanan

- Bidang masalah, keluhan cepat, konsultan contoh, dan artikel bawaan berupa data statis di [src/features/sinara](../src/features/sinara). Profil konsultan bawaan adalah **contoh fiktif**, ditandai "Profil contoh" di UI; konsultan sungguhan yang diverifikasi ditandai "Terverifikasi".
- Data pengguna (akun, janji, invoice, chat, pertanyaan, jawaban, ulasan, notifikasi, laporan, artikel admin, katalog jasa/produk, visibilitas demo, catatan audit) ada di SQLite `platform.sqlite` ([db.ts](../src/server/platform/db.ts)), bukan di browser. Akses lewat API `/api/*` yang memeriksa sesi, peran, kepemilikan data, asal permintaan (CSRF), dan rate limit ([http.ts](../src/server/platform/http.ts)). UI mengambil data lewat API ([use-api.ts](../src/features/platform/use-api.ts)).
- Versi lama prototipe menyimpan janji, pertanyaan, dan pesanan di `localStorage`. Data itu tidak lagi dibaca; pengguna dapat menghapusnya lewat pengaturan data situs di browser.
- Konten statis: [articles.ts](../src/features/sinara/articles.ts) dan [articles-more.ts](../src/features/sinara/articles-more.ts) (artikel), [community.ts](../src/features/sinara/community.ts) (pertanyaan contoh). Jasa contoh di [services.ts](../src/features/sinara/services.ts) disalin sekali ke database oleh [katalog server](../src/server/platform/services.ts); perubahan admin tidak ditimpa dan jasa yang dihapus tidak dibuat ulang saat restart.
- Percakapan chat dengan AI tidak disimpan. Chat dengan konsultan manusia disimpan di server dan hanya dapat dibaca kedua peserta (serta admin untuk pesan yang dilaporkan).

## Peran dan moderasi

- **Pebisnis**: memesan sesi dan jasa, chat, ulasan, bertanya di komunitas, melaporkan konten.
- **Konsultan**: mendaftar dengan nomor HP aktif (wajib), mengisi profil (pengalaman boleh `0` tahun untuk lulusan baru, tautan LinkedIn opsional), mengunggah foto wajah profil (wajib), melengkapi data KTP + rekening bank atas nama KTP (wajib), serta mengunggah dokumen bukti tertutup untuk pemeriksaan Admin: foto KTP (wajib), Daftar Riwayat Hidup / CV format PDF (wajib), dan minimal 1 bukti keahlian berupa sertifikat/ijazah atau portofolio/bukti praktik (PDF/PNG/JPEG/WebP maks 1 MB). Konsultan juga mengatur status penerimaan klien (buka/istirahat sementara, tanggal libur, batas maksimal sesi per hari, pertanyaan awal calon klien) serta opsi pencairan otomatis. Saat menerima sesi non-chat dapat menyertakan tautan video/lokasi, mengusulkan jadwal pengganti (*reschedule*), menulis catatan hasil sesi, dan mengirim berkas hasil kerja pada pesanan jasa. Mengubah bidang atau kredensial pada profil terverifikasi memicu verifikasi ulang. Tidak dapat mengubah konsultan lain, menghapus ulasan pelanggan, atau menghapus bukti transaksi.
- **Admin**: menyetujui, meminta perbaikan, menangguhkan, mengarsipkan, atau memulihkan konsultan; meninjau laporan (sembunyikan konten, nonaktifkan pembuat, atau tolak laporan); mengelola artikel, produk, dan jasa; menonaktifkan pengguna; membatalkan transaksi aktif dengan alasan; melihat antrean pesan dan audit; bertindak sebagai operator untuk profil contoh.

### Arsip, hapus permanen, dan pengaturan demo

1. **Tangguhkan** menghentikan pemesanan baru, bukan kewajiban menyelesaikan pekerjaan lama. Portal sesi dan pesanan tetap tersedia. Profil ditangguhkan/diarsipkan tidak dapat diaktifkan kembali lewat pengiriman ulang profil atau perubahan foto oleh pemilik.
2. **Arsipkan** hanya bila tidak ada transaksi aktif. Semua riwayat, ulasan, chat, dan jawaban tetap tersimpan. **Pulihkan** mengembalikan status sebelum arsip; akun pemilik harus masih aktif.
3. **Hapus permanen** hanya untuk profil uji/duplikat yang sudah diarsipkan dan belum mempunyai hubungan data. Transaksi yang telah selesai/dibatalkan/kedaluwarsa pun tetap menghalangi penghapusan. Wajib alasan 10-300 karakter, klasifikasi uji/duplikat, dan nama persis. Akun pemilik tetap ada.
4. **Kelola konsultan > Profil contoh** menyembunyikan profil satu per satu atau mematikan seluruh demo. Pengaturan berlaku konsisten di direktori, rekomendasi, pencarian, sitemap, profil dan pemesanan jasa. Mengaktifkan seluruh demo tidak menghapus pilihan sembunyi per profil; riwayat operator tetap tersedia.
5. **Artikel/produk/jasa** harus disembunyikan dahulu sebelum dihapus, dengan alasan dan judul persis. Produk/jasa yang pernah dipesan tidak dapat dihapus. Pesanan menyimpan judul serta tarif saat pembelian.
6. **Sesi dan jasa** hanya bisa dibatalkan, bukan dihapus. Pembatalan admin memberi pengembalian penuh (simulasi), memberi tahu pihak terkait, mempertahankan invoice/chat, dan tidak membuka akses admin ke chat privat konsultan nyata.
7. **Moderasi dan pengguna** wajib mencatat alasan; konten dilaporkan disembunyikan tanpa menghapus bukti. Penutupan akun tetap dilakukan pemilik dengan kata sandi dan diblokir selama ada transaksi aktif. Setelahnya identitas dianonimkan, profil diarsipkan, dan bukti transaksi dipertahankan.
8. **Audit** bersifat baca-saja melalui dashboard/API. Tindakan sensitif mencatat pelaku, target, waktu, dan alasan.

## Belum tersedia

Gateway pembayaran nyata (pembayaran, langganan Konsulara Plus, pencairan konsultan, dan pengembalian dana masih simulasi), pengiriman email dan WhatsApp nyata (kode pemulihan kata sandi dan pemberitahuan dicatat di antrean sampai penyedia dihubungkan), chat realtime berbasis WebSocket (saat ini polling tiap beberapa detik), PWA, serta kesiapan infrastruktur rilis publik skala besar.

## Chat dengan AI sungguhan (Copilot SDK)

Halaman `/chat` punya dua mode. **MOCK (aturan)** adalah default dan tidak menghubungi model. **Copilot SDK (AI)** memakai executor Copilot yang sama dengan Analisis Bisnis ([copilot-provider.ts](../src/server/agents/copilot-provider.ts)): login OAuth CLI lokal, tanpa API key, tanpa alat, satu model terkunci, dan tanpa fallback otomatis. Cara mengaktifkan ada di [copilot-sdk.md](copilot-sdk.md); konfigurasi `.env.local` yang sama dipakai.

Alur satu giliran chat:

1. Pengguna memilih mode Copilot dan mencentang persetujuan bahwa pesan dikirim ke Copilot (memakai kuota akun pemilik server).
2. Browser mengirim `POST /api/consult` berisi `consent: true` dan maksimal 12 pesan terakhir. Server memeriksa origin, batas 20 permintaan/menit, ukuran body 24 KiB, dan skema ([consult-contract.ts](../src/features/sinara/consult-contract.ts)).
3. Pesan krisis (mis. menyakiti diri) dijawab lokal dan **tidak dikirim ke model**.
4. Model mengembalikan JSON terstruktur: balasan, bidang masalah, keyakinan, urgensi, penyebab, langkah awal, dan satu pertanyaan lanjutan. Keluaran divalidasi ulang dengan skema ketat; keluaran yang melanggar ditolak (HTTP 502), bukan diperbaiki.
5. **Model tidak memilih konsultan.** Aplikasi memilih konsultan dari katalognya sendiri berdasarkan bidang ([ai-diagnosis.ts](../src/features/sinara/ai-diagnosis.ts)), sehingga tidak ada konsultan karangan.

Batas dan catatan:

- Satu giliran memakai runtime Copilot baru. Uji live pada akun ini memakan sekitar 25–29 detik, sehingga batas satu giliran chat ditetapkan 45 detik (`CONSULT_DEADLINE_MS`), lebih longgar dari analisis (30 detik). Satu panggilan Copilot aktif per proses dan 5 panggilan per menit (batas executor).
- Bila Copilot gagal (kuota, login, timeout), chat menampilkan pesan galat apa adanya. Tidak ada jawaban pengganti otomatis dari MOCK; pengguna dapat mengirim ulang atau beralih ke mode MOCK.
- Percakapan tidak disimpan aplikasi. Kebijakan GitHub/organisasi berlaku untuk data yang dikirim. Jangan memasukkan data pribadi atau rahasia usaha.
- Status `GET /api/consult` hanya menyatakan konfigurasi siap, bukan kuota atau kualitas hasil.
- Cek Masalah (`/cek-masalah`) tetap memakai MOCK tanpa model.
