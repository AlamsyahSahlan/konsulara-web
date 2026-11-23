# Tahap 9 - Penyimpanan pribadi lokal

Pembaruan [Tahap 10](tahap-10-ai-nyata.md): SQLite sekarang bermigrasi ke versi 2 untuk ledger biaya AI. Cadangan versi 1 tetap bisa dipulihkan; ledger biaya yang sudah ada tidak direset. Catatan pemeriksaan Tahap 9 di bawah tetap historis. Form kini mendukung OpenAI opt-in, tetapi live belum diverifikasi.

## Keputusan dan batas

Pengguna memilih SQLite lokal, tanpa login, hanya untuk analisis bisnis, ide terpilih, rencana/arsip dan audit. Tasks/Workflows tetap memori sesi demo. Riwayat lokal tidak dibatasi sepuluh analisis; pagination 25 item menjaga response tetap terbatas. Tidak ada impor otomatis data demo atau panggilan provider berbayar.

Default `ANALYSIS_STORAGE=sqlite-local`; mode lama dapat dipilih dengan `server-memory-demo`. `ANALYSIS_DATA_DIR` mengubah folder data (default `data` di root proyek, tidak boleh `public` atau root proyek itu sendiri). `DATABASE_URL` PostgreSQL lama tidak dipakai oleh SQLite.

Runtime memakai SQLite bawaan Node, tanpa ORM/driver/dependency tambahan. Minimum Node disesuaikan menjadi 22.20; runtime yang diuji adalah 24.20.0. `npm.cmd run dev` dan `npm.cmd run start` mengikat `127.0.0.1`. Jangan mengubahnya menjadi `0.0.0.0` atau mengekspos lewat proxy publik tanpa autentikasi.

## Perilaku pengguna

- Analisis Bisnis langsung menampilkan form tanpa aktivasi sesi demo/login.
- Semua browser pada komputer yang sama berbagi satu riwayat lokal. Ini sengaja bukan isolasi per akun atau profil browser.
- Input yang dikirim, hasil tervalidasi, pilihan ide, seluruh versi rencana sukses, attempts/error/timestamps dan audit disimpan ke backend SQLite.
- Riwayat mencari judul/ID, memfilter status dan mengurutkan seluruh database sebelum pagination. Dashboard memakai agregat seluruh database, bukan jumlah item pada halaman pertama.
- Hasil form tetap MOCK. Penyimpanan permanen tidak membuat saran menjadi riset pasar nyata.
- Isian yang belum dikirim tidak disimpan diam-diam di browser. Cookie delapan jam masih digunakan Tasks/Workflows, bukan kepemilikan analisis lokal.

## Migrasi dan transaksi

`src/server/analyses/sqlite-repository.ts` menjalankan migrasi SQLite `user_version=1` secara transaksional pada database baru. Versi/struktur tidak dikenal ditolak, bukan ditimpa atau dialihkan ke memori.

| Tabel | Isi |
| --- | --- |
| metadata | Identitas lokal server, kunci internal fingerprint dan penanda revisi tertinggi |
| analyses | Record bisnis tervalidasi dan kolom indeks untuk scope/status/urutan |
| requests | Request ID terscope, fingerprint HMAC dan relasi record |
| retired_requests | Request yang pernah diproses tetapi tidak lagi ada dalam hasil pemulihan |

Konfigurasi API key/model credentials tidak disimpan di database atau cadangan. Kunci internal fingerprint hanya untuk membandingkan idempotensi input; tidak dikirim ke browser. Input/output tetap melewati redaksi dan schema bisnis yang sudah ada.

SQLite memakai journal DELETE, synchronous FULL, foreign keys dan locking EXCLUSIVE. Lock dipertahankan selama koneksi hidup agar server kedua tidak salah memulihkan pekerjaan server pertama. Hanya satu server boleh memakai satu folder data. Tidak ada distributed lock/queue atau klaim exactly-once provider.

Create menyimpan record + request fingerprint dalam satu transaksi sebelum penjadwalan. Mutasi memakai optimistic revision dan hasil hanya dinyatakan selesai setelah commit. Kegagalan database tampil eksplisit, tanpa success fallback memori. Fingerprint bertahan setelah restart; request ID yang sama tidak menjalankan model lagi.

## Proses terputus dan retry

Saat database dibuka, status queued/running yang tertinggal menjadi failed dengan `PROCESS_INTERRUPTED`, waktu selesai, revisi dan audit baru. Hasil/rencana yang sudah sukses tidak dihapus. Tidak ada eksekusi otomatis setelah restart.

Pengguna meninjau kegagalan lalu memilih retry manual jika sesuai. Batas tiga percobaan analisis dan tiga percobaan rencana tetap berlaku, termasuk percobaan yang terputus. Hasil terlambat dari operasi yang dibatalkan tidak diterapkan. Jika provider sudah menerima permintaan tetapi server mati sebelum menyimpan hasil, aplikasi tidak bisa memastikan provider belum menagih; periksa sebelum retry live.

## Backup dan pemulihan

1. Buka Pengaturan, pilih Buat cadangan.
2. Snapshot konsisten dibuat lewat API backup SQLite, diperiksa lalu di-rename dari file sementara ke nama final.
3. File ada di `data\backups` (atau subfolder backups pada `ANALYSIS_DATA_DIR`), bukan unduhan browser. Salin ke media terpisah.
4. Pilih Pulihkan pada cadangan, baca konfirmasi. Proses aktif menghalangi restore.
5. Kondisi sebelum restore dicadangkan terlebih dahulu. Penggantian record/request/metadata bersifat transaksional; file tidak valid tidak mengganti data.
6. Revisi dinaikkan agar tab lama ditolak sampai muat ulang. Riwayat idempotensi yang lebih baru tetap dilindungi oleh retired_requests: request yang hasilnya dikeluarkan dari snapshot mendapat error, bukan eksekusi ulang diam-diam.
7. Status proses belum selesai dalam cadangan dipulihkan sebagai gagal, bukan sukses atau antrean otomatis.

Maksimal 20 cadangan terbaru ditampilkan, tetapi cadangan lama tidak dihapus otomatis. Tidak ada enkripsi database, backup cloud, sinkronisasi, upload file atau janji bahwa file di disk yang sama melindungi dari kerusakan disk.

### Bila database utama rusak sehingga Pengaturan tidak dapat dibuka

Hentikan server dan tutup semua tab aplikasi. Pindahkan file rusak beserta journal terkait ke folder arsip terpisah untuk pemeriksaan; jangan menghapusnya. Pastikan journal lama tidak tertinggal di lokasi database utama. Salin **cadangan yang diketahui valid** dari folder backups ke lokasi database utama `analyses.sqlite`, lalu mulai server dan buka ulang halaman. Jangan menyalin database aktif atau menggabungkan file journal dari database lain.

Pemulihan file secara manual ini mengembalikan seluruh metadata ke waktu cadangan. Berbeda dari restore lewat aplikasi, request/revisi yang lebih baru tidak dapat digabungkan. Jangan mengulang request lama atau mengklaim tidak ada kehilangan data setelah pemulihan offline; data setelah waktu cadangan mungkin hilang.

## Batas akses dan operasional

Host lokal, Origin perubahan, cross-site dan forwarded headers diperiksa pada API analisis/backup. Identitas selalu berasal dari metadata server; ownerId/role dari request ditolak. Rate/size/time limits, validasi output dan correlation ID yang sudah ada dipertahankan.

Ini bukan autentikasi: proses lain atau orang yang memiliki akses komputer/folder dapat membaca data. Loopback binding wajib; header checks tidak melindungi deployment publik yang salah konfigurasi. File tidak terenkripsi dan permission Windows mengikuti ACL perangkat. Lindungi akun OS, hindari data sensitif, dan jangan commit `data/`, database, journal atau backups.

`GET /api/health` memeriksa repository dan menyatakan `sqlite_ready`; konfigurasi PostgreSQL lama tetap `configured_not_checked` bila mode memori digunakan. `/api/status.storage` masih menjelaskan Tasks/Workflows, sedangkan `analysisStorage` menjelaskan mode analisis.

## Pemeriksaan

Tes mencakup migrasi/reopen, identitas tetap tanpa cookie, idempotensi restart, arsip rencana, interruption/late output, pagination lintas halaman, Host/Origin, backup/restore, revisi usang, tombstone request dan kegagalan write. Tes regresi memori Task/Workflow tetap dipertahankan.

Hasil aktual 16 Oktober 2026:

| Pemeriksaan | Hasil |
| --- | --- |
| Vitest terkait penyimpanan, UI, API, Task/Workflow, konfigurasi dan navigasi | 138 tes / 17 file lulus |
| TypeScript dan ESLint | Lulus |
| Build produksi Next.js | Lulus, tanpa warning pada build akhir |
| Restart proses produksi dengan SQLite terpisah | Input/hasil/pilihan/dua versi rencana/identitas sama persis; replay request tidak membuat analisis/attempt baru |
| Backup dan restore produksi | Snapshot lama pulih, pre-restore backup dibuat, revisi usang ditolak dan request yang hasilnya dihapus mendapat REQUEST_RETIRED |
| Binding jaringan | Listener port 3000 dan server uji 3001 terverifikasi hanya 127.0.0.1; localhost dan 127.0.0.1 berfungsi |
| Browser desktop 1440 dan mobile 390 | Form tanpa login, pilih ide/konfirmasi rencana/reload, backup/konfirmasi-batal/restore, pencarian/filter/sort, menu kiri dan dashboard diperiksa |
| Console pada alur browser akhir | Tidak ada console error/page error; tidak ada overflow horizontal pada viewport yang diperiksa |

Perbaikan yang ditemukan saat validasi: representasi revisi SQLite yang semula menjadi desimal; fixture konfigurasi API yang belum memuat storage; normalisasi URL loopback Next yang semula menolak 127.0.0.1; tracing root proyek pada build. Semua diperbaiki dan pemeriksaan terkait diulang. Adapter tes editor tidak menemukan tes; pemeriksaan menggunakan runner Vitest proyek.

Pengujian memakai MOCK dan folder SQLite sementara, bukan data klien. Ini bukan pengujian perangkat fisik, lintas-browser, kerusakan daya/disk, atau provider OpenAI live. Penyimpanan lokal siap untuk lingkup pribadi yang dipilih; autentikasi publik, queue produksi, enkripsi dan backup eksternal otomatis belum tersedia.

## Permukaan implementasi

- Backend: [repository](../src/server/analyses/analysis-repository.ts), [SQLite/migrasi/backup](../src/server/analyses/sqlite-repository.ts), [lifecycle](../src/server/analyses/analysis-store.ts), [identitas/batas lokal](../src/server/analyses/local-service.ts).
- API: daftar/detail analisis, [penyimpanan](../src/app/api/analysis-storage/route.ts), status/health dan helper HTTP bersama.
- UI: form, detail, riwayat, ringkasan dashboard, pemberitahuan storage serta [Pengaturan](../src/features/analyses/storage-settings.tsx).
- Kontrak/config: schema analisis/backup/status/health, environment, scripts/engine Node, lockfile, gitignore dan konfigurasi tes.
- Tes baru: [SQLite](../tests/unit/analysis-sqlite.test.ts), [API lokal](../tests/unit/analysis-local-route.test.ts), [UI penyimpanan](../tests/unit/analysis-storage-ui.test.tsx). Fixture/tes analisis, dashboard, environment dan API backend diperbarui.
- Dokumentasi: README, arsitektur, spesifikasi produk, entitas/status, catatan Tahap 8 dan panduan ini.
