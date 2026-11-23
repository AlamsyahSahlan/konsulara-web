# Konsulara

**Masalah bisnis? Temukan konsultan yang tepat.**

Konsulara adalah platform konsultasi bisnis online dengan pola layanan seperti Alodokter, tetapi untuk **masalah bisnis**, bukan kesehatan. Pebisnis menceritakan masalahnya, agen mengenali bidangnya, lalu mengarahkan ke konsultan yang sesuai. Pebisnis dan konsultan punya akun, memesan sesi, membayar (mode bawaan **simulasi**, dengan dukungan adaptor **Midtrans** opsional), lalu berbicara langsung lewat Ruang Chat. Konsultan sungguhan wajib mengisi Nomor Induk Kependudukan serta mengunggah berkas Kartu Tanda Penduduk sebelum disetujui Admin; profil bertanda "Profil contoh" tetap ada sebagai data fiktif untuk mencoba alur. Data tersimpan di basis data SQLite di server (`platform.sqlite`).

Pemetaan dari Alodokter ke Konsulara dan rincian alurnya ada di [docs/alur-konsulara.md](docs/alur-konsulara.md). Chat dengan agen mendukung mode aturan lokal, Google Gemini (`GEMINI_API_KEY`), atau **Copilot SDK** opsional. Ringkasnya:

| Alodokter | Konsulara | Rute |
| --- | --- | --- |
| Cek gejala | **Cek Masalah**: cerita bebas atau pilih keluhan, hasil bidang, urgensi, penyebab, langkah awal | `/cek-masalah` |
| Chat dengan dokter | **Chat Agen** (CHIKA) untuk arahan awal, lalu **Ruang Chat** langsung dengan konsultan setelah sesi dikonfirmasi | `/chat`, `/konsultasi`, `/konsultasi/[id]` |
| Cari dokter spesialis | **Cari Konsultan** menurut bidang, kota, tarif, ketersediaan, dan filter tatap muka; profil terverifikasi memuat ulasan | `/konsultan`, `/konsultan/[id]` |
| Buat janji | **Janji Saya**: pilih slot, bayar invoice, unduh kuitansi PDF, konfirmasi penyelesaian sesi atau ajukan komplain perlindungan dana, beri ulasan | `/janji`, `/invoice/[id]` |
| Langganan proteksi | **Konsulara Plus**: keanggotaan 30 hari dengan potongan harga otomatis 10% di Toko Konsulara | `/langganan` |
| Penyakit A-Z | **Masalah Bisnis A-Z**: 24 masalah dengan ciri, penyebab, langkah awal, dan kapan perlu konsultan | `/masalah`, `/masalah/[slug]` |
| Artikel kesehatan | **Artikel Bisnis** (22 artikel bawaan plus artikel yang ditulis admin) tanpa perlu daftar | `/artikel`, `/artikel/[slug]` |
| Komunitas | **Komunitas Tanya-Jawab**: pebisnis bertanya, konsultan terverifikasi menjawab, konten dapat dilaporkan | `/komunitas`, `/komunitas/[id]` |
| Aloshop / toko | **Toko Konsulara** (`/toko`): toko buku cetak fisik serta buku digital (PDF dan templat CSV) dalam empat kategori usaha. Admin dapat menambah buku cetak maupun mengunggah berkas PDF/CSV buku digital baru, foto sampul, dan tautan Shopee. Konsultan terverifikasi juga dapat mengajukan buku/modul karyanya lewat Portal Konsultan untuk dikurasi Admin dengan bagi hasil 90% ke Dompet Penghasilan | `/toko`, `/toko/[id]`, `/toko/keranjang`, `/jasa`, `/jasa/[id]` |
| Portal dokter / mitra | **Portal Konsultan**: daftar, lengkapi profil, unggah KTP/sertifikat, atur kuota harian & cuti, kelola sesi & jasa, ajukan buku di Toko, tarik saldo penghasilan, jawab komunitas, promosi bersama PROMA | `/portal-konsultan` |
| Akun, lupa sandi, notifikasi | Daftar, masuk, pemulihan kata sandi mandiri, profil, ganti kata sandi, hapus akun, notifikasi dalam aplikasi | `/daftar`, `/masuk`, `/lupa-sandi`, `/akun`, `/notifikasi` |
| Admin | **Dashboard Admin**: verifikasi konsultan (terkunci sampai KTP lengkap), sengketa dana, persetujuan transfer pencairan konsultan, kurasi buku & pesanan toko, laporan penyalahgunaan, artikel, pengguna, antrean pesan, cadangan SQLite, catatan audit | `/admin` |
| Kantor Virtual 3D | **Kantor Virtual**: simulasi interaktif 3D enam karakter agen Konsulara | `/office` |
| Tentang, privasi, syarat | Halaman kepercayaan yang jujur tentang sifat layanan | `/tentang`, `/privasi`, `/syarat` |

Situs juga menyediakan `sitemap.xml` dan `robots.txt` (isi diatur lewat `SITE_URL` di `.env.local`), metadata Open Graph, dan data terstruktur untuk artikel dan situs. Halaman pribadi (akun, janji, chat, invoice, admin, portal, Ruang Kerja) dan API tidak diindeks.

### Akun, admin, dan basis data platform (Lokal maupun Vercel + Turso Gratis)

- **Di komputer lokal:** data platform tersimpan otomatis di `platform.sqlite` (folder `data/`, tidak masuk git).
- **Di Vercel Gratis + Turso Gratis:** isi `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, dan `DATA_ENCRYPTION_KEY` di pengaturan *Environment Variables* Vercel. Seluruh skema tabel bermigrasi otomatis ke Turso, setiap perubahan disinkronkan secara atomik ke awan, dan seluruh berkas rahasia (Kartu Tanda Penduduk, sertifikat, serta lampiran hasil jasa) dienkripsi otomatis memakai **AES-256-GCM** sebelum disimpan ke basis data ([crypto-envelope.ts](src/server/platform/crypto-envelope.ts) & [turso-client.ts](src/server/platform/turso-client.ts)). Tanpa `DATA_ENCRYPTION_KEY`, server awan menolak unggahan KTP agar tidak pernah tersimpan polos.
- **Admin pertama** dibuat otomatis dari `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di `.env.local` (hanya bila belum ada admin). Ganti kata sandinya di halaman Akun setelah masuk.
- Peran: `pebisnis`, `konsultan`, `admin`. Sesi memakai cookie `konsulara_session` (httpOnly, SameSite=Lax); yang tersimpan hanya hash token. Kata sandi di-hash dengan scrypt.
- **Profil contoh** (10 konsultan bawaan) tidak punya akun: sesi, pesanan jasa, chat, dan jawaban komunitas untuknya ditangani admin sebagai "Operator Konsulara" lewat Portal Konsultan. Admin dapat menyembunyikan tiap profil atau seluruh demo dari **Kelola konsultan > Profil contoh**. Pengaturan disimpan di server, berlaku pada katalog, rekomendasi, pencarian, sitemap, profil langsung, dan pemesanan baru; riwayat operator tidak dihapus.
- **Pembayaran** (`PAYMENT_MODE=simulated` bawaan, atau `PAYMENT_MODE=midtrans` dengan `MIDTRANS_SERVER_KEY` serta webhook `/api/webhooks/midtrans`): pada mode simulasi tidak ada uang asli berpindah; pada mode Midtrans pembayaran diarahkan ke Snap resmi dan diverifikasi memakai tanda tangan SHA-512. Dana pemesanan sesi, jasa, dan buku konsultan dilindungi mekanisme Rekening Bersama (`escrow_holds`) dan pencairan ke rekening konsultan menunggu persetujuan transfer Admin di tab **Pencairan dana**.
- **Notifikasi**: dalam aplikasi berfungsi penuh. Email dan WhatsApp secara bawaan dicatat aman di antrean Admin, dan otomatis dikirim keluar bila `RESEND_API_KEY` + `EMAIL_FROM` atau `WHATSAPP_API_URL` + `WHATSAPP_API_TOKEN` diisi di `.env.local` ([notify.ts](src/server/platform/notify.ts)).
- **Pemulihan kata sandi & pembatas permintaan**: pengguna dapat mengatur ulang kata sandi lewat `/lupa-sandi` memakai kode 6 angka berbatas waktu. Rate limit melindungi percobaan masuk per gabungan IP dan email, pendaftaran, tulis data, pesan, laporan, dan kuota obrolan AI.

### Pengelolaan admin yang menjaga riwayat

- **Kelola konsultan**: tangguhkan untuk menghentikan pemesanan baru; konsultan tetap dapat menyelesaikan pekerjaan lama. **Arsipkan** hanya setelah tidak ada sesi/pesanan aktif. Ulasan, chat, jawaban komunitas, invoice, dan identitas pada riwayat tetap ada. **Pulihkan** mengembalikan status sebelum arsip, bukan otomatis memverifikasi.
- **Hapus permanen** profil hanya untuk data uji/duplikat yang telah diarsipkan dan tidak memiliki transaksi apa pun, ulasan, percakapan, jawaban, laporan, atau jasa terkait. Wajib alasan 10-300 karakter dan mengetik nama persis. Akun login pemilik tidak ikut dihapus.
- **Jasa konsultan**: katalog disimpan di SQLite, dengan 12 jasa bawaan disalin sekali. Admin menambah/mengubah/menyembunyikan jasa; konsultan mengelola jasa sendiri lewat portal tanpa hak menghapus permanen. Jasa tersembunyi, atau milik profil tidak tersedia, tidak dapat dipesan. Judul dan tarif transaksi lama tidak mengikuti perubahan katalog.
- **Artikel, produk, jasa**: sembunyikan atau jadikan draf dahulu sebelum hapus permanen, lalu isi alasan dan konfirmasi judul. Produk/jasa yang pernah dipesan tidak dapat dihapus, termasuk jika pesanan selesai atau dibatalkan. Artikel bawaan masih dikelola lewat kode; panel artikel mengelola tulisan admin.
- **Sesi dan jasa**: admin dapat membatalkan transaksi aktif dengan alasan, termasuk milik konsultan nyata. Pembayaran dikembalikan penuh dalam simulasi; tidak ada penghapusan transaksi/invoice atau akses bebas ke chat privat. Pesanan buku tetap ditangani di **Pesanan toko**.
- **Pengguna dan laporan**: penonaktifan/pengaktifan akun dan keputusan moderasi wajib beralasan. Penutupan akun dilakukan pemilik dengan kata sandi setelah seluruh transaksi aktif selesai/dibatalkan; data pribadi dianonimkan, profil diarsipkan, bukti transaksi dipertahankan. Ulasan negatif bukan alasan untuk menghapusnya.
- **Catatan audit** menyimpan tindakan, akun pelaku, waktu, target, dan alasan; tersedia hanya untuk dibaca, tanpa tombol atau API penghapusan.

Migrasi platform versi 5 menambahkan arsip, visibilitas demo, katalog jasa, dan judul historis pesanan tanpa membuang data lama. Cadangkan SQLite secara konsisten sebelum menjalankan versi baru (server dihentikan atau gunakan API backup SQLite).

Identitas visual memakai monogram K dengan tunas, hijau hutan dan emas hangat. Logo orisinal tersedia sebagai [SVG](public/brand-mark.svg) dan [PNG](public/brand-mark.png); favicon dan ikon perangkat memakai desain yang sama. Nama Konsulara sudah diperiksa pada X, YouTube, GitHub, dan DNS beberapa domain (tidak ditemukan pemakai lain), tetapi Instagram, TikTok, domain `.id`, dan pendaftaran merek (PDKI) belum dapat diverifikasi dan perlu dicek manual. Nama merek terpusat di [brand.tsx](src/components/brand.tsx). Nama folder internal `features/sinara` dan `server/sinara` sengaja dipertahankan agar impor tidak berubah; nama itu tidak tampil ke pengguna.

Enam agen (ID teknis tetap): ARA Pengarah (`manager`), DIKA Diagnosa (`research`), CHIKA Chat (`analytics`), PROMA Promosi (`marketing`), LAPA Laporan (`document`), JADI Jadwal (`review`). Karakter kantor 3D tetap tersedia dengan peran baru ini. Nama paket/service `ovis-ai`, cookie `ovis_task_session`, dan ID agent tidak diubah agar kontrak teknis tetap kompatibel. Dokumentasi tahap sebelumnya mempertahankan nama lama (OVIS AI, Rintis AI) sebagai catatan historis.

Seluruh situs memakai navigasi atas dan footer seperti Alodokter, ditambah halaman **Kantor Virtual** (`/office`) sebagai peragaan 3D tim agen yang ditautkan di navigasi dan footer.

*(Catatan arsip pengembangan: bagian di bawah ini mendokumentasikan riwayat modul internal Rintis AI / OVIS AI dari tahap awal proyek beserta cara menjalankan server, pengujian, dan variabel lingkungan.)*

## Menu arsip modul internal (catatan historis tahap awal)

| Menu | Isi |
| --- | --- |
| Dashboard | Banner berilustrasi, statistik analisis nyata, tiga proyek terbaru, pintasan analisis/laporan/promosi, serta akses langsung ke kantor 3D |
| Analisis Bisnis | Form untuk mencari/mengembangkan ide, memilih pemrosesan dan mengisi profil usaha |
| Riwayat Analisis | Hasil tersimpan, pencarian/filter, **Hapus ide** per ide atau **Hapus proyek** untuk seluruh isi satu kartu |
| Laporan | Pratinjau hasil, rincian keuangan/lokasi, arsip rencana, PDF dan cetak |
| Desain Promosi | Template poster/spanduk proyek, ilustrasi bawaan, ukuran lebar/tinggi pilihan pengguna, PNG dan PDF vektor |
| Kantor Virtual | Kantor 3D, karakter, gerakan keyboard, kamera dan interaksi agen simulasi; bukan pekerjaan AI nyata |
| Pengaturan | Dua mode MOCK/Copilot SDK, petunjuk login CLI, status penyimpanan, cadangan dan pemulihan |

Sidebar desktop dan menu HP memakai tujuh menu yang sama. Tautan Beranda, Agen, Tugas dan Workflow disembunyikan dari menu, bukan menghapus halamannya. Beranda tetap melalui logo. **Kantor Virtual, semua karakter dan mekanik permainan tetap dipertahankan.**

Dashboard memakai tema terang hijau-krem yang responsif. Statistik dan proyek terbaru berasal dari API analisis, bukan angka contoh; tombol **Perbarui** hanya memuat ulang ringkasan, tidak menjalankan AI. Status loading, gagal, sesi berakhir, dan belum ada proyek dibedakan. Rincian simulasi kantor tetap tersedia dalam panel tersendiri berlabel demo, terpisah dari data usaha. Ilustrasi banner bersifat dekoratif, bukan laporan kemajuan atau hasil bisnis.

Untuk merapikan ide, buka **Riwayat Analisis**, klik **Hapus ide** di samping nama ide, baca dampaknya lalu konfirmasi. Rencana aktif/arsip, rincian biaya dan desain yang terikat ke ide tersebut ikut dihapus; ide lainnya, profil, ringkasan awal dan riwayat percobaan tetap disimpan. Jika ide terakhir dihapus, kartu analisis tetap berisi profil/ringkasan dengan keterangan bahwa seluruh ide sudah dihapus.

Untuk menghapus satu proyek lengkap, klik **Hapus proyek** pada kartu Riwayat atau detail proyek, ketik `HAPUS`, lalu konfirmasi. Profil, ringkasan, semua ide, rencana, biaya dan desain tersimpan proyek tersebut dihapus; proyek lain tetap ada. Request-id yang pernah digunakan tetap ditandai agar request lama tidak membuat panggilan AI baru. Tidak ada pemulihan satu klik; backup lama dapat memulihkan proyek/ide/desain, sedangkan PNG/PDF yang sudah diunduh tidak dihapus otomatis.

**Desain Promosi:** pilih proyek/ide, edit isi dan tampilan, tentukan lebar/tinggi poster serta spanduk sendiri (`px` atau `cm`), simpan, periksa pratinjau lalu unduh. Ilustrasi bawaan, bukan AI gambar; tanpa upload dan tanpa biaya provider. Kontak publik diisi sendiri, harga tidak dibuat-buat. Batas piksel dan ukuran PNG aktual ditampilkan; PDF mempertahankan ukuran cetak cm. Lihat [panduan dan batas desain](docs/desain-promosi.md).

Penghapusan tidak memanggil provider atau mengembalikan kuota/batas percobaan. Buat cadangan sebelum perubahan penting. Setelah memperbarui kode backend, restart server saat tidak ada proses AI aktif agar instance penyimpanan lama dalam cache dev diganti.

## Prasyarat

- Node.js `^22.20.0`, `^24.0.0`, atau `>=26.0.0` (diverifikasi pada Node v24.20.0; memakai SQLite bawaan Node)
- npm (ikut terpasang bersama Node.js)
- Git (opsional, untuk versioning)
- Akses internet saat build pertama, karena font Fraunces dan Geist diunduh dari Google Fonts oleh `next/font`

## Menjalankan secara lokal

```powershell
Set-Location D:\Alam\kkp
npm.cmd ci
# Opsional: Copy-Item .env.example .env.local (jangan timpa .env.local yang sudah ada)
npm.cmd run dev
```

Buka <http://localhost:3000>. Endpoint health: `GET /api/health`.

Skrip dev/start mengikat server ke `127.0.0.1`, bukan jaringan publik. Semua browser di komputer ini memakai riwayat analisis lokal yang sama. Tidak perlu mengaktifkan sesi demo untuk analisis; Tasks/Workflows masih memerlukan sesi demo. Jangan mengubah hostname menjadi `0.0.0.0` atau memasang proxy publik tanpa autentikasi.

Di Windows PowerShell, jika eksekusi skrip `npm.ps1` diblokir, jalankan perintah lewat `cmd /c "npm run dev"`.

Untuk menjalankan build produksi:

```powershell
cmd /c "npm run build"
# Jalankan perintah berikut hanya jika build berhasil:
cmd /c "npm run start"
```

Gunakan satu server saja pada port 3000. Jika server lama sedang berjalan di terminal Anda, tekan `Ctrl+C` di terminal tersebut sebelum memulai ulang. Biarkan terminal server tetap terbuka selama menggunakan aplikasi.

## Skrip

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan (Turbopack) |
| `npm run build` | Build production |
| `npm run start` | Menjalankan hasil build production |
| `npm run lint` | ESLint (`eslint-config-next`) |
| `npm run typecheck` | `tsc --noEmit` dengan TypeScript strict |
| `npm run test` | Tes unit dengan Vitest (sekali jalan) |
| `npm run test:watch` | Tes unit dalam mode watch |
| `npm run check` | Lint, typecheck, test, dan build berurutan |

### Presentasi progres 10 slide

Jalankan `npm run slides:generate` untuk membuat [PPTX MOCK dan Copilot SDK](Laporan-Progres-Rintis-AI-Alamsyah-Sahlan-MOCK-Copilot-10-Slide.pptx). Berkas presentasi versi lama tidak ditimpa. Ini skrip laporan proyek terpisah, **bukan fitur ekspor PPT di aplikasi**. Slide mode pemrosesan menjelaskan perbedaan MOCK dan Copilot SDK, login CLI tanpa API key, serta batas kuota akun.

[Generator presentasi](scripts/generate-rintis-report-ringkas.cjs) memakai teks/bentuk PowerPoint yang dapat diedit, catatan pembicara berisi sumber, dan [tangkapan form analisis](scripts/assets/rintis-analisis.png) dari instance lokal dengan data kosong dalam mode MOCK. Alasan pemilihan ide dibedakan dari bukti kebutuhan pasar; contoh angka keuangan diberi label ilustratif dan tetap menghitung biaya porsi yang tidak terjual. Jumlah status fitur dibaca dari katalog proyek saat generator dijalankan.

Generator memeriksa jumlah slide, catatan, batas objek, dan tumpang tindih kotak teks. Setelah mengubah isi atau font, tetap periksa hasil render di PowerPoint untuk memastikan teks tidak terpotong. Tangkapan layar, narasi, dan tanggal merupakan snapshot 20 Oktober 2026; perbarui ketiganya untuk laporan tanggal lain. PDF pratinjau harus diekspor ulang dari PPTX terbaru.

## Variabel lingkungan

Semua variabel dibaca dan divalidasi di server (`src/config/env.ts`). Nilai kosong diperlakukan sama seperti tidak di-set.

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `NODE_ENV` | Tidak | `development`, `test`, atau `production` |
| `LOG_LEVEL` | Tidak | `debug`, `info`, `warn`, `error` (default `info`) |
| `ANALYSIS_STORAGE` | Tidak | `sqlite-local` (default pribadi) atau `server-memory-demo` |
| `ANALYSIS_DATA_DIR` | Tidak | Folder privat database dan backups; default `data` di root proyek, jangan di `public` |
| `DATABASE_URL` | Tidak | Konfigurasi PostgreSQL lama; tidak dipakai oleh SQLite lokal |
| `AI_PROVIDER` | Tidak | Hanya `mock` (default) atau `copilot`; provider lainnya ditolak, tanpa fallback |
| `COPILOT_MODEL` | Tidak | Default `claude-haiku-5.5`; dapat diisi ID model yang tersedia/diizinkan pada akun. Dikunci per percobaan, tanpa `auto` atau fallback |
| `COPILOT_USAGE_CONFIRMED` | Untuk Copilot | Default `false`; `true` hanya setelah memastikan izin penggunaan akun/organisasi dan konsekuensi kuota/biaya. Bukan verifikasi tagihan |

Variabel key/model/budget provider lama tidak dipakai atau diteruskan ke SDK. File `.env.local` yang sudah ada tidak ditimpa; bila `AI_PROVIDER` masih menunjuk provider lama, ubah ke `mock` atau ikuti panduan Copilot. Tidak perlu memasukkan API key atau menyalin token.

Jangan pernah menaruh rahasia di kode frontend, repository, atau log. Berkas `.env` sudah di-ignore oleh Git; hanya `.env.example` yang boleh di-commit. Jika konfigurasi tidak valid, `GET /api/health` mengembalikan `503` dengan kode `CONFIG_INVALID` tanpa menampilkan nilai yang salah.

## Struktur folder

```
src/
  app/                  Route App Router (layout, beranda, dashboard, office, agents, tasks, workflows, settings, api/health, error, not-found)
  components/
    ui/                 Primitif UI (Button, Input, Select, Textarea, Card, Table, Badge/StatusBadge, Modal, Tooltip, Toast, Tabs, Skeleton, EmptyState, ErrorState, PageHeader, Alert, ProgressBar)
    feature/            Komponen fitur (AgentCard, PlannedModule, ImplementationStatusBadge, RenderErrorBoundary)
    layout/             AppShell dan navigasi
  config/               Validasi env server
  features/
    agents/             Daftar dan profil agen
    dashboard/          Ringkasan dashboard dan status sistem
    office/             Simulasi kantor, logika scene 3D, UI kantor virtual
      scene/            Komponen React Three Fiber (kantor, avatar, kamera)
      ui/               Panel HUD, daftar agen, panel detail, kontrol sentuh
    tasks/              Task Management demo dan tampilan simulasi lama
    navigation/, status/  Data statis navigasi dan status fitur
  lib/                  Utilitas umum (termasuk use-media-query)
  server/
    health/             Layanan health
    http/               Utilitas HTTP (ID korelasi)
    logging/            Logger JSON terstruktur dengan redaksi rahasia
  types/                Tipe bersama (API, status implementasi)
tests/unit/             Tes unit Vitest
```

SQLite dan lifecycle analisis berada di `src/server/analyses/`. Database privat `data/analyses.sqlite` dan cadangan `data/backups/` tidak boleh di-commit. SQLite v4 tetap membaca seluruh sumber historis dan rincian keuangan pada JSON record, tanpa mengubah hasil, request-id atau ledger lama. Hanya MOCK/Copilot SDK yang dapat membuat analisis baru. Tidak diperlukan migrasi database untuk pembatasan ini. Buat backup sebelum menjalankan versi baru. Tasks/Workflows masih memori demo; tidak ada queue produksi.

## Pengujian

```bash
npm run check
```

Tes unit mencakup validasi env, logger dan redaksi, ID korelasi, layanan health, komponen UI, kontras token warna, filter agen, navigasi, HTTP proxy, fallback WebGL, interaksi E, kamera, simulasi kantor, registry/executor MVP, lifecycle task, sesi/role/owner, API, audit, serta workflow dependency/checkpoint/retry/privacy dan UI. Bukti audit awal (212 tes) ada di [kriteria-penerimaan.md](docs/kriteria-penerimaan.md); verifikasi workflow ada di [dokumentasi Tahap 6](docs/tahap-6-workflow-orchestration.md).

Jika mesin sibuk dan tes UI timeout saat banyak worker berjalan, ulangi dengan `npm.cmd run test -- --maxWorkers=2`. Ini mengurangi paralelisme tanpa menaikkan timeout atau mengubah assertion. Belum ada suite E2E otomatis di repository; uji browser interaktif memakai alat browser/Playwright.

## Dokumentasi

Folder [docs/](docs/) berisi dokumen perencanaan yang sesuai dengan kode saat ini:

- [spesifikasi-produk.md](docs/spesifikasi-produk.md): tujuan dan status fitur (terimplementasi, simulasi, direncanakan).
- [arsitektur.md](docs/arsitektur.md): struktur direktori, diagram komponen, dan alur data.
- [entitas-dan-status.md](docs/entitas-dan-status.md): agen, status agen, tugas, dan aktivitas.
- [kriteria-penerimaan.md](docs/kriteria-penerimaan.md): hasil audit Tahap 0–3 dengan status dan bukti.
- [risiko-dan-asumsi.md](docs/risiko-dan-asumsi.md): risiko, asumsi, dan hal yang belum diketahui.
- [keputusan-teknis.md](docs/keputusan-teknis.md): keputusan desain dan deviasi dari spesifikasi.
- [tahap-4-agent-registry.md](docs/tahap-4-agent-registry.md): registry MVP, input/output, kontrak API, error, batasan dan cara uji.
- [tahap-5-task-management.md](docs/tahap-5-task-management.md): task, sesi/owner/role, lifecycle, audit, API dan batas penyimpanan demo.
- [tahap-6-workflow-orchestration.md](docs/tahap-6-workflow-orchestration.md): diagram, pemetaan schema, checkpoint, idempotensi, retry, privasi dan recovery.
- [tahap-7-backend-api-ai.md](docs/tahap-7-backend-api-ai.md): kontrak backend, batas mode aktif, endpoint, rate limit, policy dan tes tanpa panggilan model.
- [tahap-8-riwayat-analisis.md](docs/tahap-8-riwayat-analisis.md): audit penyimpanan, form bisnis, hasil/ide/rencana, lifecycle, akses sesi dan batas riwayat demo.
- [tahap-9-penyimpanan-lokal.md](docs/tahap-9-penyimpanan-lokal.md): SQLite pribadi, migrasi, pagination, idempotensi, backup/pemulihan dan pengujian restart.
- [copilot-sdk.md](docs/copilot-sdk.md): login Copilot CLI, konfigurasi SDK tanpa API key, persetujuan, kuota dan batas isolasi.
- [tahap-10-ai-nyata.md](docs/tahap-10-ai-nyata.md): penghentian provider lama dan kompatibilitas arsip/ledger.
- [tahap-11-laporan-pdf.md](docs/tahap-11-laporan-pdf.md): laporan tersimpan, pilihan arsip, unduh PDF, cetak, privasi dan batas ekspor.

## MOCK dan Copilot SDK: tanpa API key

- **MOCK:** langsung pilih di form untuk mencoba alur dengan template. Tidak membutuhkan login Copilot, tidak menghubungi model, dan tidak memakai kuota akun.
- **Copilot SDK:** login melalui `copilot.cmd login` dengan pengguna Windows yang menjalankan server. Pastikan akun/organisasi mengizinkan CLI, model dan penggunaan kuota.

Set `AI_PROVIDER=copilot`, `COPILOT_MODEL=claude-haiku-5.5` (atau ID model lain yang tersedia/diizinkan pada akun), dan `COPILOT_USAGE_CONFIRMED=true` di `.env.local` hanya setelah izin/kuota dipahami. Restart server saat tidak ada proses aktif. Jangan menyalin token ke konfigurasi atau browser. Untuk tetap tanpa AI, gunakan `AI_PROVIDER=mock`.

Di **Pengaturan**, periksa status konfigurasi. Di **Analisis Bisnis**, pilih **Copilot SDK - login akun GitHub** dan berikan persetujuan data serta kuota. Rencana/retry memerlukan konfirmasi baru. Membuka pengaturan tidak menjalankan SDK atau model. Tidak ada fallback/retry analisis otomatis. Status "dikonfigurasi" bukan bukti login, kuota atau kualitas hasil; pemeriksaan login/model terjadi sebelum prompt pada percobaan yang disetujui. Lihat [panduan Copilot SDK](docs/copilot-sdk.md).

Jika model lama tidak lagi tersedia, pilih model yang tersedia lewat `COPILOT_MODEL`, lalu restart server. Setelah perubahan kode, pengguna `npm run start` perlu menjalankan `npm run build` terlebih dahulu. Retry dengan persetujuan baru mencatat model baru pada percobaan baru; model/error pada percobaan lama tidak diubah.

Alur satu analisis fiktif dengan `claude-haiku-5.5` sudah diuji sampai hasil tersimpan, tampilan browser dan ekspor PDF. Schema transport disesuaikan dengan batas native structured output, sedangkan hasil tetap wajib lolos seluruh validasi Zod asli. Rincian verifikasi dan uji nyata opt-in yang memakai kuota ada di [panduan Copilot SDK](docs/copilot-sdk.md); ini bukan validasi kualitas semua rekomendasi atau riset pasar.

## Tahap 11: laporan bisnis

1. Buka **Laporan** di menu kiri, atau **Buka laporan / Unduh PDF** pada detail analisis selesai.
2. Pada **Lengkapi biaya & lokasi**, pilih ide lalu **Isi / edit rincian biaya**. Isi harga bahan, jumlah produksi/terjual, biaya operasional, pengeluaran awal dan pengamatan lokasi yang Anda ketahui. Simpan dengan **Simpan rincian tanpa AI**; laporan lama juga dapat dilengkapi.
3. Tabel biaya per unit, pemasukan/pengeluaran, laba operasional, skenario dan titik impas dihitung dari isian, bukan harga buatan. Kosong bukan nol; konfirmasi kelengkapan biaya diperlukan sebelum laba ditampilkan.
4. Pilih rencana aktif atau arsip yang ingin disertakan. Analisis tanpa rencana tetap dapat dihitung/dilaporkan; perhitungan pengguna terpisah dari rencana AI.
5. Klik **Unduh PDF** untuk berkas PDF A4, atau **Cetak laporan** untuk dialog cetak browser.

Laporan memuat ringkasan visual, profil, alternatif ide, kecocokan lokasi yang masih perlu diuji, rincian keuangan pengguna, rencana jika tersedia, risiko dan batas penggunaan. Omzet bukan laba; harga/permintaan lokal tidak diverifikasi otomatis. ID, tanggal, revisi, versi rencana dan mode provider tetap terlihat. Kalkulator/penyimpanan rincian tidak memanggil model; ekspor juga tidak mengubah data. Jika analisis berubah sejak pratinjau dibuka, muat ulang sebelum mengunduh. Rumus dan batasnya ada di [panduan laporan](docs/tahap-11-laporan-pdf.md).

PDF menggunakan Noto Sans yang dibundel lokal dengan lisensi OFL di `public/fonts/`; tidak memerlukan layanan ekspor eksternal. Karakter di luar cakupan font ditulis sebagai kode Unicode dan dijelaskan di akhir PDF. Ekspor PPT dari aplikasi belum tersedia; presentasi progres dibuat oleh skrip terpisah di atas. Berkas unduhan memuat profil usaha: tinjau sebelum dibagikan.

## Kompatibilitas riwayat lama

Analisis Gemini/OpenAI yang sudah tersimpan tetap berlabel sumber aslinya. Hasil, pilihan/arsip rencana, laporan/PDF, rincian biaya, desain promosi, penghapusan dan backup tetap tersedia tanpa memanggil provider.

Analisis baru dengan mode lama ditolak `422 INVALID_INPUT`. Plan/retry pada arsip provider lama ditolak `409 ANALYSIS_MODE_RETIRED` sebelum perubahan revisi atau attempts. Gunakan **Buat analisis baru dari input ini**, pilih MOCK/Copilot SDK, dan berikan persetujuan baru. Hasil lama tidak ditimpa atau diubah menjadi hasil Copilot.

Ledger biaya historis dipertahankan agar restore tidak mengurangi catatan lama; ledger tersebut bukan anggaran Copilot dan tidak dipakai oleh analisis baru. Petunjuk aktivasi provider lama sudah diganti dengan [catatan kompatibilitas](docs/tahap-10-ai-nyata.md).

## Tahap 9: penyimpanan pribadi

Analisis Bisnis langsung tersedia tanpa login. Input yang dikirim, hasil backend, pilihan ide, seluruh versi rencana dan audit tersimpan di SQLite. Tidak ada batas sepuluh analisis lokal; Riwayat Analisis memakai pencarian/filter/sort server dan pagination 25 item. Batas tiga percobaan analisis/rencana tetap berlaku.

Di **Pengaturan**, gunakan **Buat cadangan** atau pilih **Pulihkan**. Pemulihan memerlukan konfirmasi, menolak proses yang masih aktif, dan mencadangkan kondisi sebelum pemulihan. Data demo lama tidak diimpor otomatis. Analisis yang terputus ditandai gagal agar dapat diperiksa/retry manual; provider tidak dipanggil ulang otomatis.

File SQLite tidak terenkripsi. Lindungi komputer dan folder data; salin cadangan ke media terpisah. Hanya jalankan satu server untuk satu folder database. Panduan pemulihan saat file rusak dan batas jaminan idempotensi ada di dokumentasi Tahap 9.

## Tahap 8: Analisis bisnis dan riwayat

Buka menu **Analisis Bisnis** atau <http://localhost:3000/analyses>. Pilih **Cari ide usaha baru** atau **Kembangkan ide yang sudah ada**, lalu isi profil dan konfirmasi izin. Hasil tersimpan tersedia melalui **Riwayat Analisis** di <http://localhost:3000/history>. Pilih ide dari hasil lalu konfirmasikan pembuatan draf rencana. Form MOCK memakai template ilustrasi, bukan riset pasar atau rekomendasi personal yang terverifikasi.

Untuk kasus kaos, pilih pengembangan ide, isi ide kaos dan model usaha (misalnya pre-order). Biaya/harga jual per unit opsional; kosong berarti belum tahu, berbeda dari 0. Selisihnya dihitung dari input pengguna, bukan laba bersih atau jaminan untung. Semua menu berada di sisi kiri: sidebar tetap pada desktop, panel kiri melalui tombol **Menu** pada layar kecil. Tidak ada navigasi bawah. Kantor Virtual tetap imersif dengan tautan kembali ke Dashboard.

Form memberi bantuan rupiah, contoh dan validasi per field. Detail menampilkan laporan/tabel biaya, timeline, sisa percobaan dan arsip versi rencana. Ganti ide tidak menghapus versi sebelumnya; memilih kembali ide membuka rencana tersimpan tanpa panggilan model baru. Tombol **Buat analisis baru dari input ini** menyalin profil dari server ke form dengan persetujuan data baru, bukan menimpa hasil lama. Histori mendukung pencarian, filter status dan pengurutan.

Mode `server-memory-demo` tetap tersedia untuk menguji perilaku Tahap 8: datanya hilang saat restart/kedaluwarsa. Default Tahap 9 adalah SQLite lokal, terpisah dari demo dan bukan akun pengguna.

## Tahap 7: Backend API dan integrasi model

Biarkan `AI_PROVIDER=mock` untuk development/testing. `/api/status` menyatakan `analysisModes: ["mock", "copilot"]`, `copilotEnabled` (kesiapan konfigurasi, bukan verifikasi live), batas request dan penyimpanan. `/api/analysis-ai` hanya memuat `modes` dan status `copilot`, tanpa key/budget provider lama. Form dan API agent/task/workflow hanya menerima MOCK; Copilot SDK khusus analisis bisnis/rencana.

Tidak ada API key yang perlu diisi. Jangan menaruh token login di browser atau chat, dan jangan deploy publik sebelum autentikasi akun, kontrol akses dan rate limiter terdistribusi tersedia. Upload file tidak didukung. Lihat [panduan lengkap Tahap 7](docs/tahap-7-backend-api-ai.md).

## Tahap 6: Workflow Orchestration

Buka <http://localhost:3000/workflows>, aktifkan sesi demo jika diminta, lalu buat workflow dengan judul, JSON contoh dan konfirmasi izin data. Engine menerima/memvalidasi data, menyamarkan pola sensitif, mengklasifikasikan pesan, menghitung jumlah per kategori, menyusun laporan bersumber dan berhenti pada **needs_review**. Buka setiap step untuk melihat input/output, dependency, waktu, error dan checkpoint. **Setujui laporan** hanya mencatat persetujuan manusia, tidak mengirim pesan atau menjalankan tindakan eksternal.

Ini orkestrasi nyata dengan agent **MOCK**, bukan analisis pasar atau saran bisnis personal. Retry manual hanya untuk kegagalan sementara, maksimal tiga percobaan step, tanpa mengulang checkpoint sukses. Data tersamarkan disimpan dalam memori server; restart menghapus run dan tidak dapat di-resume. Gunakan data contoh, bukan data pelanggan nyata. Diagram dan recovery lengkap ada di [Tahap 6](docs/tahap-6-workflow-orchestration.md).

## Tahap 5: Task Management

Buka <http://localhost:3000/tasks>, aktifkan sesi demo, lalu klik **Buat task baru**. Isi judul/instruksi, pilih template, gunakan JSON contoh dan konfirmasikan izin data. Simpan draf atau antrekan mock; detail menampilkan status, output/error, riwayat dan audit. Hasil harus ditinjau sebelum **Setujui hasil dan selesaikan**.

Task bertahan saat reload pada sesi yang sama, **bukan persisten**: restart server atau kedaluwarsa sesi delapan jam menghilangkannya. Browser/profil privat lain tidak dapat melihat task sesi ini. Role operator diterbitkan server; policy viewer read-only diuji tetapi tidak ada editor role. Gunakan data contoh, bukan rahasia. Simulasi kantor lama tetap di `/tasks/simulation`. Petunjuk lengkap dan bukti pengujian ada di [dokumentasi Tahap 5](docs/tahap-5-task-management.md).

## Tahap 4: registry agent MVP

Buka <http://localhost:3000/agents>. Tiga kartu MVP terpisah dari enam agen kantor lama.

| Detail | Kemampuan mock |
| --- | --- |
| `/agents/customer-support` | Klasifikasi kata kunci dan draf respons, wajib tinjauan manusia |
| `/agents/data-analyst` | Statistik numerik deterministik dari tabel kecil |
| `/agents/report-generator` | Menyusun bagian laporan dari teks hasil sebelumnya beserta sourceId |

Di detail: periksa konfigurasi v1.0.0, role, kemampuan, instruksi/batasan, schema dan contoh input; klik **Jalankan mock**. Input divalidasi di server, timeout 5 detik, output divalidasi sebelum ditampilkan, dan kegagalan ditampilkan eksplisit. Riwayat menampung 20 percobaan tab dan hilang saat reload.

`POST /api/agents/{id}/runs` menerima input JSON langsung, maksimal 32 KiB. Konfigurasi tidak dapat diubah lewat request; tidak ada panggilan AI berbayar, API key frontend, pengiriman pesan atau orkestrasi otomatis. Gunakan lokal dengan data contoh; autentikasi/rate limit diperlukan sebelum publikasi. Petunjuk dan contoh lengkap ada di [dokumentasi Tahap 4](docs/tahap-4-agent-registry.md).

## Tahap 1 dan Tahap 2: fondasi dan desain

- **Tahap 1:** Next.js 16 dengan App Router, TypeScript strict, Tailwind CSS v4, validasi env di server, logger JSON dengan redaksi rahasia, dan `GET /api/health`.
- **Tahap 2:** palet terang dengan token di `src/app/globals.css`, font Fraunces (judul) dan Geist (teks), sidebar desktop dan panel kiri mobile, komponen UI dasar, dan halaman Agents dengan pencarian serta filter status.
- Deviasi dari spesifikasi desain (kontras warning, hover aksen, mode gelap yang dihapus, dan jumlah item navigasi) dicatat di [keputusan-teknis.md](docs/keputusan-teknis.md).
- Histori analisis berfungsi sejak Tahap 8; Pengaturan penyimpanan/AI ditambahkan pada Tahap 9–10, dan Laporan bisnis/PDF/cetak pada Tahap 11. Laporan per-run workflow tetap tersedia secara terpisah.
- Dialog "Batas kewenangan agen" pada profil menjelaskan baseline konservatif: hanya simulasi lokal, tanpa akses file/database pengguna, alat eksternal, penghapusan, transaksi, atau eksekusi perintah. Ini bukan otorisasi produksi; lihat [spesifikasi-produk.md](docs/spesifikasi-produk.md).

## Tahap 3: Dashboard dan Virtual Office 3D

### Halaman

| Rute | Isi | Status |
| --- | --- | --- |
| `/dashboard` | Ringkasan analisis backend terpisah dari agen/tugas simulasi, health dan aktivitas kantor | SQLite lokal untuk analisis; simulasi browser untuk kantor |
| `/office` | Kantor virtual 3D (React Three Fiber) dengan avatar, panel detail, dan kontrol | Simulasi di browser |
| `/agents`, `/agents/[id]` | Enam profil kantor + tiga profil registry MVP | Kantor simulasi; registry memakai executor mock server |
| `/tasks`, `/tasks/[id]` | Buat, validasi, daftar/filter/sort, detail, review, retry/cancel dan audit | Memori server demo per sesi |
| `/tasks/simulation`, `/tasks/simulation?agent=<id>` | Tugas simulasi lama; `/tasks?agent=<id>` tetap kompatibel | Simulasi di browser |
| `/workflows`, `/workflows/[id]` | Orkestrasi tujuh step, checkpoint, retry/cancel, laporan dan review | Agent MOCK, memori server per sesi |
| `/analyses`, `/analyses/[id]`, `/analyses/[id]/copy`, `/history` | Form, hasil, ide, rencana/arsip dan riwayat/filter/sort/pagination | MOCK default; SQLite lokal atau memori demo sesuai konfigurasi |
| `/settings` | Status penyimpanan, backup dan pemulihan analisis | SQLite lokal tanpa login |
| `/reports`, `/reports/[id]` | Daftar analisis selesai, pratinjau laporan, pilihan arsip, PDF dan cetak | Snapshot hasil tersimpan; ekspor tidak memanggil AI |

### Kontrol Virtual Office

- **Gerak avatar:** `W A S D` atau tombol panah. Gerakan relatif terhadap arah kamera, seperti kontrol game.
- **Interaksi E:** bila ada kursi, kursi rapat, atau sofa kosong dalam jarak 1,4 unit, E membuat pemain duduk (menghadap arah kursi) dan E lagi membuatnya berdiri di titik bebas di depan atau belakang kursi. Tombol arah atau klik lantai juga membuat pemain berdiri. Kursi yang sedang dipakai agen tidak bisa diduduki. Bila tidak ada kursi di dekat, E memilih agen terdekat dalam radius 4 unit yang lolos filter. Tidak memicu aksi saat pengguna mengetik atau menahan tombol berulang. Layar sentuh punya tombol "Duduk" di tengah tombol arah.
- **Kamera orang ketiga (default), bergaya Roblox:** kamera berada di belakang pundak avatar. Seret mouse (tombol kiri atau kanan) untuk memutar kamera; kamera tidak berputar sendiri saat berjalan dengan keyboard, hanya saat berjalan ke titik klik. Scroll untuk zoom dari pandangan orang pertama (avatar disembunyikan) sampai jarak 18. Bila ada dinding di antara kamera dan avatar, kamera maju mendekat lalu kembali menjauh setelah halangan hilang.
- **Kamera "Seluruh kantor":** tampilan luas dengan zoom 4–40. Seret untuk memutar dan scroll untuk zoom.
- **Klik agen:** klik avatar di scene atau tombol "Detail" di daftar agen untuk membuka panel detail. Tutup dengan tombol "Tutup panel detail".
- **Esc:** pertama menutup daftar agen jika terbuka; tekan lagi untuk menutup panel detail.
- **Klik lantai:** klik area lantai untuk memindahkan pemain ke titik tersebut.
- **Mode kamera:** "Orang ketiga" (kamera mengikuti pemain, default) dan "Seluruh kantor" (tampilan luas).
- **Posisi agen:** setiap agen punya ruangan sendiri (tiga di sisi utara, tiga di sisi selatan lorong) lengkap dengan meja dan properti peran (rak riset, bagan analitik, lemari dokumen, papan review, papan checklist, dan papan tulis manajer). Agen yang sedang mengerjakan tugas, termasuk berkolaborasi, duduk di mejanya sendiri dan tidak keluar ruangan. Agen siaga berdiri dan berjalan-jalan di ruangannya; bila Anda berdiri di keset depan pintunya atau masuk ke ruangannya (bukan sekadar lewat di tengah lorong), hanya satu agen terdekat yang berjalan ke pintu, mengangkat satu tangan (ditahan, tidak melambai), tanpa teks petunjuk. Begitu Anda menjauh atau ada tugas baru, agen kembali berjalan-jalan atau duduk bekerja. Aula di sisi timur hanya berisi meja rapat, sofa, rak buku, dan papan tulis sebagai dekorasi. Setiap ruangan punya pintu dua daun yang terbuka, kusen berwarna agen, papan nama, keset, karpet, jam dinding, bingkai gambar, laci, dan tempat sampah; meja dilengkapi monitor, keyboard, mouse, mug, lampu meja, kertas, dan perlengkapan sesuai peran. Karakter berbentuk blok dengan wajah, rambut, dan sepatu. Model rambut, warna kulit, dan kacamata berbeda per agen. Pintu utama kaca berkanopi hijau dengan papan logo Rintis AI ada di dinding selatan sisi aula, lengkap dengan tangga, pot tanaman, dan jalan setapak ke trotoar. Tampilan luarnya memakai warna merek (hijau tua, emas, krem): lis hijau-emas di atas dinding, jendela, pagar tanaman berbunga, bangku, lampu taman, jalan raya dengan mobil, pohon, dan gedung sekitar. Papan logo juga ada di ujung barat lorong.
- **Reset view:** mengembalikan kamera ke mode kamera yang sedang aktif.
- **Layar penuh:** tombol "Masuk layar penuh" meminta Fullscreen API hanya setelah diklik. Keluar lewat tombol yang sama.
- **Daftar agen:** tombol "Daftar agen" membuka drawer untuk memilih agen dan memusatkan kamera.
- **FPS:** HUD menampilkan jumlah frame render aktual per detik, bukan kecepatan simulasi. Nilai dapat turun selama startup atau ketika tab tidak aktif.
- **Virtual Office** mengisi seluruh tinggi viewport (`100dvh`) tanpa sidebar. Kembali ke dashboard lewat tombol "Dashboard" di sudut kiri atas.
- **Layar sentuh:** kontrol sentuh tersedia pada perangkat dengan pointer kasar (coarse pointer).
- Jika WebGL tidak tersedia, halaman menampilkan pesan dan tetap menyediakan daftar agen serta panel detail.

### Simulasi dan batasan

- Simulasi berjalan di memori browser. Waktu simulasi bukan jam nyata. Data kembali ke kondisi awal setiap halaman dimuat ulang.
- Tidak ada pemrosesan AI, job processing, atau penyimpanan database. Jangan menganggap agen benar-benar bekerja.
- Kondisi awal tidak menyertakan tugas gagal. Jalankan **Riset sumber eksternal (demo gagal)** secara manual untuk menguji label **Gagal - simulasi** pada RISA Research. Ini tidak melakukan akses sumber eksternal.
- Mulai tugas bersifat sinkron di browser, sehingga belum ada state loading jaringan.
- Avatar belum saling bertabrakan. Hanya dinding, meja, dan batas area yang diperiksa.
- Di kantor, WASD/panah dipakai untuk gerak; elemen isian dan kombinasi Ctrl/Alt/Meta tidak diambil alih. Kehilangan fokus atau menyembunyikan tab melepaskan tombol gerak.
- Peringatan konsol `THREE.Clock is deprecated` berasal dari internal `@react-three/fiber`, bukan dari kode aplikasi. Tidak memengaruhi fungsi.

### Dependensi baru Tahap 3

- `three` (^0.186.1), `@react-three/fiber` (^9.8.2), `@react-three/drei` (^10.7.9), `@types/three` (dev).
- Pemasangan: `npm install`. Scene 3D dimuat hanya di client (`next/dynamic` dengan `ssr: false`).

### Pengujian Tahap 3

- Build produksi, 16 Oktober 2026: WASD mengubah posisi dunia dan berhenti setelah keyup; rotasi kaki berubah saat berjalan lalu kembali netral. Orbit, zoom, reset, tombol E dekat/jauh, klik avatar, klik lantai, dan fullscreen diuji.
- Kamera orang ketiga bergeser bersama pemain tanpa mengubah jarak zoom. Klik avatar tidak lagi memerintahkan pemain berjalan ke lantai di belakangnya; filter juga menyembunyikan label agen.
- Pada 375/768/1280/1536 px tidak ada overflow; canvas mengisi viewport. Panel mobile dapat digulir dan tidak menutupi tombol atas atau kontrol gerak bawah.
- Fallback WebGL mempertahankan daftar/detail agen. Event kehilangan konteks grafis memunculkan error dan tombol muat ulang memulihkan canvas.
- Tiga kali navigasi Office–Dashboard tidak menghasilkan error React atau `removeChild`. Halaman agen tidak valid menghasilkan HTTP 404 sejak permintaan pertama tanpa hydration error.
- Meter frame R3F: 10 sampel setelah pemanasan pada 1280×800, seluruh kantor dan enam agen: **61–62 FPS**, rata-rata **61,9**. Simulasi dijeda untuk sampling, animasi render tetap aktif. Ini bukan jaminan performa semua perangkat.
- Kontrol sentuh diuji dengan emulasi coarse pointer. Perangkat sentuh fisik dan browser selain Chromium belum diuji. Label dapat berdekatan pada sudut kamera tertentu.
- Peringatan dependensi `THREE.Clock` masih ada, tidak disembunyikan. Font tetap Fraunces/Geist dan dimuat sesuai pemakaian untuk menghindari preload yang tidak terpakai.

## Catatan teknis dan risiko yang diketahui

- **ESLint dipin ke v9.** `eslint-config-next@16.4.1` dan plugin turunannya hanya mendukung peer ESLint sampai v9. ESLint 10 menghasilkan pohon peer yang tidak valid. npm akan menampilkan peringatan bahwa ESLint 9.x sudah tidak didukung; ini diterima sementara dan perlu dicek ulang saat `eslint-config-next` mendukung ESLint 10.
- **Temuan audit dependensi terdahulu:** `npm audit` sebelumnya melaporkan 5 advisori high pada rantai development `braces → micromatch → fast-glob → @next/eslint-plugin-next → eslint-config-next`. Pemeriksaan registry ini tidak diulang pada audit penutupan Tahap 1–3; status patch terkini belum diverifikasi. `npm audit fix --force` tidak dipakai karena rekomendasi sebelumnya menurunkan `eslint-config-next` ke v14 yang tidak kompatibel. Periksa kembali sebelum rilis publik.
- **Cache Components** dan **partial prefetching** aktif di `next.config.ts` (fitur Next.js 16).
- **Tailwind CSS v4** dikonfigurasi lewat `@import "tailwindcss"` dan `@theme` di `src/app/globals.css`, dengan `@tailwindcss/turbopack` di `next.config.ts`. Jangan mencampur sintaks PostCSS atau Tailwind v3.

## Referensi

- [Dokumentasi Next.js](https://nextjs.org/docs)
- [Panduan Tailwind CSS v4](https://tailwindcss.com/docs)
