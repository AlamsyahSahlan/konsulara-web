# Tahap 8 - Penyimpanan dan riwayat analisis bisnis

**Mode aktif sejak 20 Oktober 2026:** analisis baru hanya MOCK/Copilot SDK, tanpa API key. Arsip provider lama tetap dibaca/diekspor/dilengkapi tanpa memanggil model. Plan/retry arsip tersebut ditolak `ANALYSIS_MODE_RETIRED`; gunakan salin profil ke analisis baru. Catatan audit Tahap 8 di bawah bersifat historis.

## Pembaruan: menghapus seluruh proyek

Satu kartu Riwayat adalah satu proyek analisis. Tombol **Hapus proyek** pada kartu dan detail menghapus seluruh profil, ringkasan, ide, rencana/arsip, keuangan dan desain promosi tersimpan pada proyek itu, bukan hanya satu ide. Ketik `HAPUS` lalu konfirmasikan. Proyek lainnya tidak berubah.

`DELETE /api/analyses/{id}` menerima `{ revision, confirmed: true }`. Server memastikan role/owner, akses lokal/Origin, ukuran body, revisi dan tidak ada proses aktif/maintenance. Penghapusan tersedia untuk proyek selesai/gagal yang tidak sedang berjalan, termasuk yang mencapai batas perubahan audit; ini tidak mengembalikan kuota/biaya AI. Respons `{ id, deleted: true }` divalidasi client sebelum menutup dialog/menghapus tampilan.

Repository SQLite menghapus record dan request aktif dalam transaksi, lalu mempertahankan request-id/digest di `retired_requests`. Ledger `ai_calls` tidak dihapus. Repository memori memiliki perilaku yang sama dan membersihkan penanda request setelah sesi berakhir. Request create lama ditolak, bukan menghidupkan kembali proyek atau mengulang panggilan model. Record/ekspor yang telah dihapus mengembalikan 404.

Penghapusan bukan jaminan secure erase media penyimpanan. Backup lama serta PDF/PNG yang sudah diunduh tidak ikut dihapus; restore backup lama dapat mengembalikan proyek, dengan revisi baru dan tanpa mengurangi ledger. Pengujian fitur tidak menghapus proyek pengguna.

Kontrak terbaru v1.7.0 juga menambahkan [Desain Promosi](desain-promosi.md), opsional pada JSON record SQLite v4 tanpa migrasi baru.

## Pembaruan: menghapus satu ide

Tombol **Hapus ide** tersedia pada setiap ide di Riwayat Analisis dan di detail hasil. Ini bukan tombol menghapus seluruh analisis. Konfirmasi menyebutkan dampak sebelum request dikirim:

- Hanya ide yang dipilih beserta rencana aktif/arsip, rincian keuangan dan set desain yang memakai ide tersebut yang dihapus dari record aktif. Desain dengan sumber profil (tanpa ide) tidak ikut dihapus.
- Ide lain, profil, ringkasan awal, idempotensi request, audit dan percobaan AI tetap ada.
- Jika ide aktif dihapus, pilihan aktif/plan dikosongkan. Pilih ide yang masih ada untuk melanjutkan.
- Jika semua ide dihapus, profil/ringkasan tetap tersedia dan UI/PDF menjelaskan kondisi kosong. Ringkasan lama diberi konteks karena dapat menyebut ide yang telah dihapus.
- Tidak ada tombol urungkan; memulihkan backup lama dapat membawa ide kembali. PDF/cadangan lama tidak dihapus otomatis.
- Tidak ada provider call atau pengembalian kuota, ledger OpenAI maupun jatah percobaan. Pembatasan operator/owner, proses aktif, maintenance, revisi, ukuran request dan audit tetap berlaku.

Kontrak record baru v1.6.0 membaca v1.2.0 sampai v1.5.0. Action `{ action: "delete-idea", ideaId, revision }` pada `POST /api/analyses/{id}` memakai endpoint dan pengamanan yang sama. Daftar analisis kini menyertakan `ideas: [{id, title}]` untuk kontrol per ide, bukan keseluruhan harga/input sensitif.

`deletedIdeaIds` opsional mencatat ID yang telah dihapus. Result tersimpan boleh mempunyai nol ide **hanya** dengan penanda penghapusan yang valid; schema output model tetap menuntut setidaknya satu ide. Referensi rencana/keuangan ke ide yang hilang ditolak. Nomor arsip yang masih ada tidak dinomori ulang; nomor rencana sukses berikutnya mengikuti riwayat percobaan sukses, bukan panjang array arsip setelah dihapus. Nomor yang hilang dapat membentuk celah.

SQLite tetap v4 karena mutasi dilakukan pada JSON record yang sudah ada. Simpan bersifat revision-safe, dan revisi lama untuk PDF/aksi berikutnya ditolak. Tidak menghapus data pengguna saat pemasangan fitur; pengujian memakai fixture/database terpisah.

**Pembaruan:** [Tahap 9](tahap-9-penyimpanan-lokal.md) menambahkan SQLite pribadi tanpa login sebagai default, pagination dan backup. Dokumentasi Tahap 8 berikut mencatat implementasi memori demo yang masih tersedia melalui `ANALYSIS_STORAGE=server-memory-demo`; Tasks/Workflows tetap demo. Data demo tidak diimpor otomatis.

## Audit sebelum implementasi

| Pemeriksaan | Bukti aktual | Keputusan |
| --- | --- | --- |
| Database | `/api/health`: `database: not_configured`; tidak ada driver/ORM/migrasi pada package atau source | Tidak membuat koneksi fiktif atau migrasi yang tidak dapat dijalankan |
| Penyimpanan | Tasks/Workflows menggunakan Map server, `/api/status`: server-memory-demo | Memakai pola memori server yang sama |
| Autentikasi | Cookie HttpOnly sesi delapan jam; belum ada login akun | ownerId/workspaceId adalah identitas sesi demo, bukan ID akun |
| API analisis Tahap 7 | Hanya klasifikasi pesan, statistik tabel, dan laporan dari sumber; belum ada hasil peluang bisnis atau business plan | Menambahkan kontrak bisnis baru tanpa mengubah tiga agent MVP/Tasks/Workflows lama |
| Histori | Halaman PlannedModule | Diganti daftar riwayat analisis bisnis milik sesi |
| Model | Default mock, OpenAI disabled, live not_verified pada pemeriksaan | Form tetap MOCK; tidak ada pengujian model berbayar |

Pilihan yang dikonfirmasikan sebelum editing: lanjut dengan default penyimpanan server-memory-demo serta tambahkan alur bisnis yang belum tersedia. PostgreSQL sesuai rencana arsitektur untuk penyimpanan durable, tetapi memerlukan konfigurasi koneksi, driver/migrasi dan strategi identitas yang belum tersedia. Tidak mengganti stack, memasang dependency baru, atau menambahkan login di tahap ini.

Pada penyempurnaan 16 Oktober 2026, pemeriksaan health masih menunjukkan database `not_configured`, package belum memiliki driver/auth, dan pengguna memilih **sempurnakan demo sekarang; database/login ditunda**. Karena itu tidak ada migrasi database, pemulihan job lintas restart, atau klaim siap produksi. Saran tahap penyimpanan permanen: sepakati PostgreSQL dan metode autentikasi terlebih dahulu, lalu uji migrasi, akses akun, recovery dan restart dengan konfigurasi server yang benar-benar tersedia. Jangan kirim secret melalui chat.

**Ini bukan penyimpanan permanen atau akun pribadi.** Reload tetap dapat mengambil hasil dari backend dalam sesi yang sama; restart server atau sesi berakhir menghilangkan riwayat. Pembersihan expired record dilakukan saat akses. Jangan gunakan data sensitif atau mengandalkannya sebagai arsip usaha.

## Alur yang tersedia

1. Buka menu utama **Analisis Bisnis** (`/analyses`). **Riwayat Analisis** (`/history`) hanya untuk hasil sebelumnya, dengan pintasan Analisis baru.
2. Aktifkan sesi demo jika diminta.
3. Pilih tujuan mencari ide atau mengembangkan ide, lalu isi status bisnis, modal IDR, minat, lokasi, target pelanggan, keahlian/sumber daya, kendala dan izin data. Ide usaha wajib untuk tujuan pengembangan; opsional untuk pencarian. Model usaha boleh Belum tahu. Biaya/harga per unit opsional (null bila belum tahu); kosong tidak diubah menjadi nol. Form menampilkan bantuan rupiah, placeholder, wajib/opsional, jumlah karakter dan error per field. Request gagal tidak menghapus isian; input belum dikirim tidak disimpan ke localStorage/sessionStorage.
4. Backend membuat record `queued`, menjalankan executor, memvalidasi hasil, kemudian menyimpan `completed` atau `failed`.
5. `/history` menampilkan daftar dari API, pencarian judul/ID, filter status analisis, urutan tanggal dibuat/diperbarui/judul dan muat ulang manual. Riwayat kosong dibedakan dari hasil filter kosong. Tidak mengisi daftar dengan hasil contoh buatan. Pagination belum diperlukan karena batas server sepuluh record/sesi.
6. `/analyses/{id}` memuat kembali input, hasil, mode, timestamps, percobaan dan perubahan dari backend; polling selama analisis/rencana berjalan.
7. Pilih salah satu ID ide yang benar-benar ada di hasil. Klik **Buat draf rencana** dan konfirmasikan.
8. Rencana memakai input serta ide terpilih dari record server, bukan ide/output bebas dari client.
9. Detail menyajikan profil, kartu ide, asumsi/risiko/validasi, rencana dengan tabel biaya dan total aritmetika, arsip serta timeline. JSON hanya detail teknis sekunder. Sisa percobaan dan alasan tombol dibatasi tampil eksplisit.
10. **Buat analisis baru dari input ini** menuju `/analyses/{id}/copy`. Hanya ID yang ada di URL; input tersamarkan diambil kembali lewat API terotorisasi. Form dapat disunting dan consent harus diberikan ulang. Create menggunakan UUID baru tanpa menimpa analisis asal atau menyalin output/owner/role dari browser.
11. Dashboard memisahkan ringkasan analisis sesi dari statistik simulasi kantor. Kondisi awal kantor tidak menyertakan kegagalan bawaan. Skenario RISA `blocked-sources` tetap dapat dimulai manual; label **Gagal - simulasi** dan link `/tasks/simulation` tidak menyamarkan kegagalan backend yang nyata.

Selesai berarti pemrosesan selesai, **bukan** hasil telah disetujui atau bisnis pasti layak. Tidak ada publikasi, pengiriman pesan, transaksi atau aksi bisnis otomatis.

## Model data dan API

`Analysis` menyimpan:

- UUID, ownerId/workspaceId sesi, version, mode, revision, createdAt/updatedAt.
- Input form tersamarkan: purpose (discover/develop), businessStatus, capital, businessModel (undecided/production/reseller/on_demand/service/other), unitCost/unitPrice nullable, interests, location, targetCustomers, resources, constraints, initialIdea, dataAllowed.
- Status analisis: queued/menunggu, running/berjalan, completed/selesai, failed/gagal.
- Result terstruktur: summary, daftar ideas, limitations. Setiap ide memiliki ID, judul, deskripsi, alasan, alokasi modal asumsi, asumsi, risiko dan langkah validasi.
- selectedIdeaId yang merujuk hasil tersimpan.
- Plan nullable: ideaId, judul, overview, pelanggan, penawaran, channels, langkah awal, costs, asumsi, risiko dan limitations.
- Kontrak v1.2.0: `planVersions` menyimpan maksimal tiga snapshot sukses dengan version berurutan, attemptNumber dan createdAt. `activePlanVersion` merujuk snapshot aktif; `plan` tetap tersedia. Konsumen response harus memakai schema terbaru. Create lama tanpa field tambahan tetap diterima dengan purpose discover, businessModel undecided, unitCost/unitPrice null. Tidak ada snapshot sukses untuk attempt gagal.
- planStatus terpisah: not_started/queued/running/completed/failed.
- Error analisis/rencana terpisah, attempts bertimestamp/correlation ID dan audit perubahan.

| API | Kontrak |
| --- | --- |
| GET `/api/analyses` | Principal + ringkasan analisis yang diizinkan + storage |
| POST `/api/analyses` | `{ requestId: UUID, input, mode?: "mock" \| "openai" }` |
| GET `/api/analyses/{id}` | Principal + record lengkap yang diizinkan + storage |
| POST `/api/analyses/{id}` | `{ action: "select", ideaId, revision }` atau `{ action: "plan" \| "retry", revision }` |

Backend memakai taskHttp, taskPrincipal, Origin check, body reader dan rate limiter Tahap 7. Seluruh request/response divalidasi Zod. Resource sesi lain mendapat 404; viewer hanya membaca. Owner/status/output/plan/role tidak dapat ditulis bebas dari client.

Input maksimal 32 KiB; capital 0..1 triliun IDR; teks 500/1.000 karakter sesuai field. Maksimal 10 analisis per sesi, 3 percobaan analisis dan 3 percobaan rencana per record. Input immutable; perubahan input memerlukan analisis baru.

Create memakai requestId + fingerprint HMAC per owner/workspace untuk deduplikasi. Mutasi memakai revisi agar permintaan ganda/usang ditolak. Hanya satu operasi aktif per record. Tidak ada retry otomatis.

Mengganti ide mempertahankan semua versi rencana sukses dan mencatat audit; UI meminta konfirmasi jika sudah ada rencana aktif. Jika ide tujuan memiliki snapshot, snapshot terakhir diaktifkan kembali tanpa panggilan provider atau penambahan attempt. Jika belum ada, plan aktif null dan status not_started; arsip tetap dapat dibaca, termasuk setelah batas retry tercapai. Schema memeriksa urutan versi, kesesuaian plan aktif, ID ide, dan anggaran setiap snapshot. Penggantian ditolak saat pemrosesan berjalan. Batas tiga percobaan plan berlaku per record dan tidak direset dengan mengganti ide.

Perubahan schema memerlukan restart server demo untuk mengganti build. Data memori v1.0.0 tidak dimigrasikan atau diklaim persisten; restart menghapusnya sesuai batas demo. Deploy multi-instance dan job recovery durable tetap belum didukung.

## Mock dan integrasi model

- Executor bisnis terpisah dari penyimpanan. MOCK menghasilkan dua **template pengujian**, bukan rekomendasi personal yang telah dianalisis.
- Angka MOCK adalah alokasi aritmetika ilustratif dari modal, bukan harga pasar, biaya terverifikasi atau prediksi keuntungan. Label muncul pada UI dan hasil yang disimpan.
- Purpose develop menggunakan template pengujian yang menyebut ide masukan, bukan template jasa di luar bidang. Tetap bukan rekomendasi personal yang tervalidasi. UnitEstimate hanya menampilkan unitPrice - unitCost jika keduanya diketahui, dengan peringatan bila selisih tidak positif; tidak memprediksi penjualan/BEP/laba bersih.
- OpenAI opt-in API menggunakan konfigurasi/gating, transport Responses API, rate/concurrency limits dan policy dari Tahap 7. Transport generik diekstrak dari adapter lama; tiga agent MVP tetap menggunakan adapter yang sama dan schema lama.
- Input/sumber pengguna tetap pesan user tidak tepercaya, bukan system prompt. Policy bisnis mewajibkan hipotesis, asumsi, ketidakpastian, risiko dan validasi pasar. Tidak ada sumber pasar eksternal yang diambil.
- Schema menolak ID ide duplikat, pemilihan ID yang tidak ada, rencana untuk ide lain, alokasi ide atau jumlah biaya plan yang melebihi modal. Ini bukan pembuktian kelayakan atau kebenaran semua kalimat.
- Deadline MOCK 5 detik, OpenAI 30 detik. Batas transport/model tetap mengikuti Tahap 7. Integrasi live untuk analisis maupun rencana belum diuji.

## Privasi dan kegagalan

Pola sensitif yang dikenal disamarkan sebelum input disimpan; output juga disamarkan dan divalidasi ulang. Ini tidak mendeteksi semua nama/alamat/PII. Form tidak meminta login token, key atau alamat rumah. Fingerprint tidak menyimpan raw request. Provider hanya menerima input/ide yang diperlukan, bukan cookie atau owner ID.

Output baru disimpan setelah validasi, bukan ditulis langsung oleh browser. Kegagalan analisis meninggalkan result null, bukan contoh sukses. Kegagalan plan mempertahankan hasil analisis dan ide pilihan. Error publik tidak menyalin exception mentah. Log hanya metadata analysis ID, operation, correlation ID, mode/status/kode.

Timeout mengabaikan hasil terlambat; sesi berakhir/dispose membatalkan pekerjaan dan menghapus record. Tidak ada resume lintas restart, exactly-once lintas proses, database, autentikasi akun atau migrasi baru.

## File utama

- [analysis-contract.ts](../src/features/analyses/analysis-contract.ts): schema input/output/record/API dan invariant.
- [analysis-store.ts](../src/server/analyses/analysis-store.ts): scope sesi, lifecycle, idempotensi, retry dan penyimpanan.
- [executor.ts](../src/server/analyses/executor.ts): hasil MOCK berlabel serta instruksi bisnis untuk Copilot SDK.
- [analyses API](../src/app/api/analyses/route.ts), [detail/action API](../src/app/api/analyses/[id]/route.ts).
- [analysis-form.tsx](../src/features/analyses/analysis-form.tsx), [analysis-history.tsx](../src/features/analyses/analysis-history.tsx), [analysis-detail.tsx](../src/features/analyses/analysis-detail.tsx): form, riwayat, pilihan dan rencana.
- [analysis-common.tsx](../src/features/analyses/analysis-common.tsx): bantuan field, format IDR dan laporan terstruktur yang dipakai kembali untuk plan aktif/arsip.
- [analysis-dashboard.tsx](../src/features/analyses/analysis-dashboard.tsx), [copy page](../src/app/analyses/[id]/copy/page.tsx): ringkasan backend terpisah dan salin input melalui resource terotorisasi.
- Adapter/policy/config provider Tahap 7, navigasi Histori, beranda, dashboard dan status fitur diperbarui terkait kemampuan baru.

## Navigasi dan ringkasan UI

Analisis Bisnis dan Riwayat Analisis adalah dua menu terpisah. Form, detail dan salin profil menandai menu Analisis Bisnis, bukan Riwayat. Beranda/dashboard mengarahkan aksi utama ke analisis. Semua sepuluh menu tersedia di sisi kiri: sidebar tetap pada desktop, panel kiri melalui tombol Menu pada layar kecil. Navigasi bawah dan tombol Lainnya diganti, bukan fiturnya. Panel mendukung Escape, tombol tutup, backdrop, penutupan saat navigasi/beralih ke desktop, serta pemulihan fokus dan scroll. Kantor Virtual tetap imersif.

Banner utama tetap menyebut MOCK dan kehilangan riwayat saat restart/expiry. Penjelasan sesi 8 jam, belum ada akun/database dan OpenAI yang belum diuji live berada di Batas demo. Profil, riwayat proses serta data teknis dapat dibuka bila diperlukan. Kegagalan backend nyata tetap ditampilkan, bukan disembunyikan bersama simulasi.

## Pengujian

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --maxWorkers=2 tests\unit\analysis-store.test.ts tests\unit\analysis-route.test.ts tests\unit\analysis-ui.test.tsx tests\unit\copilot-provider.test.ts tests\unit\analysis-legacy-providers.test.ts tests\unit\backend-api.test.ts tests\unit\agent-runner.test.ts
npm.cmd run build
```

Tes meliputi create/deduplikasi, penyimpanan hasil backend, pengambilan ulang, pilihan/plan, schema/izin, owner/viewer, revisi, error sensitif, retry, timeout tepat, hasil terlambat, redaksi, sesi berakhir, UI dan regresi provider. Uji mock tidak membuktikan integrasi layanan model nyata.

### Hasil pemeriksaan implementasi awal v1.0.0 (sebelum penyempurnaan)

- TypeScript, ESLint dan build produksi lulus.
- 143 tes pada 14 file terkait lulus (dua worker), termasuk 13 tes baru analisis/store/API/UI. Bukan klaim seluruh suite repository dijalankan ulang.
- Server produksi: `/api/health`, `/analyses`, `/history` merespons 200.
- Browser: isi seluruh profil bisnis, simpan, tunggu hasil backend, pilih idea-2, konfirmasikan plan, reload, buka Histori, cari dan buka kembali record. Input/modal, hasil, selectedIdeaId dan plan tetap tersedia dari server; plan merujuk idea-2 dan attempts berjumlah dua.
- Email contoh tersamarkan sebelum record dikembalikan. Hasil MOCK terlihat jelas sebagai template pengujian, bukan rekomendasi nyata.
- Profil HTTP terpisah mendapat riwayat kosong serta 404 untuk membaca/mengubah record sesi browser.
- Ganti ide setelah plan tersedia memunculkan konfirmasi; membatalkan dialog mempertahankan plan lama.
- Detail diuji pada 375/768/1280 px tanpa overflow horizontal; kartu hasil juga diperiksa visual. Belum diuji perangkat fisik/lintas-browser.
- Failure/retry/timeout/late result/expiry diuji deterministik di unit tests, bukan dengan tombol kegagalan palsu dalam aplikasi produksi.
- Tidak ada koneksi database atau provider AI nyata yang diuji; batas memori/sesi tetap berlaku.

### Hasil penyempurnaan v1.1.0

- TypeScript, ESLint dan build produksi lulus; **85 tes pada 11 file terkait** lulus. Bukan seluruh suite repository.
- Seleksi akhir: analysis-store, analysis-route, analysis-ui, office-simulation, dashboard-status, office-workspace, agents-navigation, branding, components, office-interaction, office-scene-logic.
- Tes mencakup validasi per field/modal kosong, nominal desimal, isian/requestId saat jaringan gagal, double-submit, consent baru saat menyalin, sumber tidak tertimpa, filter/sort, sesi berakhir, laporan/timeline, versi aktif/arsip, restore tanpa attempt baru, gagal plan tanpa merusak arsip, batas persis 3 attempt/10 analisis, stale revision dan akses asing.
- Browser produksi: form dibuat dengan modal 2250000.75 (tetap numerik dan tidak dibulatkan saat dikirim), email contoh tersamarkan, hasil MOCK terlihat jelas.
- Dua rencana berhasil disimpan. Setelah ganti ide, kembali ke ide pertama, reload dan buka ulang, activePlanVersion=1, dua snapshot tetap ada, attempts total tetap tiga (satu analisis + dua plan). Total tabel plan aktif Rp562.500 berasal dari penjumlahan biaya tersimpan.
- Salin input mengambil profil lama dengan consent belum dicentang; penyimpanan salinan bermodal 0 mendapat ID baru. Modal sumber tetap 2250000.75 dan dua snapshot sumber tidak berubah.
- Histori: filter gagal kosong dibedakan dari data kosong, pengurutan terlama/pencarian berfungsi. Detail dan Histori diperiksa pada 375/768/1280 px tanpa overflow horizontal; laporan mobile ditinjau melalui screenshot.
- Dashboard menampilkan dua analisis selesai dari API dan nol kegagalan analisis; terpisah dari angka kantor. Kondisi awal dashboard/kantor tidak memiliki kegagalan RISA, dan canvas 3D tetap dirender.
- Skenario gagal RISA dijalankan manual melalui UI. Setelah durasi simulasi, dashboard/label avatar menunjukkan **Gagal - simulasi**, link menuju `/tasks/simulation`, sementara jumlah analisis gagal tetap nol. Navigasi ulang penuh mengembalikan kondisi simulasi awal.
- Sesi HTTP berbeda mendapat daftar kosong dan 404 untuk detail (termasuk arsip/input sumber) maupun perubahan record.
- Alur browser yang dipantau tidak menghasilkan pageerror. HTTP 401 sebelum aktivasi, 404 uji akses asing, dan pembatalan request prefetch saat navigasi adalah hasil yang diharapkan. Peringatan dependency `THREE.Clock` lama tetap ada dan tidak disembunyikan.
- Server produksi di-restart untuk memuat schema/build baru. Riwayat memori sebelumnya hilang; ini **bukan** bukti persistensi lintas restart. Pengguna memilih menunda database/login. Tidak ada koneksi database, migrasi, durable job recovery, provider berbayar, pengujian perangkat fisik atau lintas-browser yang diklaim selesai.

### Verifikasi alur klien v1.2.0 (sebelum perubahan navigasi kiri)

- TypeScript, lint dan build produksi lulus. Seleksi **89 tes / 11 file** lulus: analysis-store, analysis-ui, analysis-route, business-navigation, agents-navigation, branding, dashboard-status, app-frame, design-components, task-ui dan workflow-ui.
- Purpose develop mewajibkan ide; pergantian tujuan menghapus pesan validasi yang sudah tidak berlaku. Model usaha, biaya desimal dan harga jual tersimpan, disalin, serta diteruskan ke adapter melalui transport mock. Tidak ada panggilan OpenAI nyata.
- Uji browser: kasus kaos custom, modal 5000000, biaya/unit 50000.5, harga/unit 75000.75. Selisih tampil Rp25.000,25, bukan klaim laba bersih. Hasil MOCK menyebut ide kaos, plan selesai, dan data tetap sesuai setelah reload.
- Salin profil mempertahankan purpose/model/biaya, tetapi consent harus dicentang ulang. Form/detail/copy mengaktifkan menu Analisis Bisnis, sedangkan halaman riwayat mengaktifkan Riwayat Analisis. CTA beranda membuka form langsung.
- Menu mobile memuat empat tautan utama serta Lainnya dengan enam fitur pendukung. Escape dan navigasi menutup dialog. Label Dashboard yang awalnya melewati kotak pada 320 px diperpendek menjadi Dasbor; nama aksesibel tetap Dashboard. Semua label kemudian muat di kotaknya.
- Pengukuran form pada 320/375/768/1280 px tidak menemukan overflow horizontal. Screenshot integrasi hanya memperlihatkan sebagian area; pemeriksaan visual penuh dan perangkat fisik belum diklaim.
- Tab browser integrasi beberapa kali berstatus hidden sehingga pointer/Enter tidak selalu dapat dijalankan. Pengujian navigasi menggunakan keyboard ketika tersedia, dan alur submit/plan/copy diverifikasi dengan aktivasi DOM terhadap kontrol asli serta API produksi. Tidak ada pageerror pada alur yang dipantau; ini bukan pengujian pointer/touch lintas-browser.
- Sesi belum aktif/kedaluwarsa kini berupa peringatan dengan tombol aktivasi, bukan tampilan seolah aplikasi rusak. Error jaringan/provider/schema tetap error, dan data lama tetap dibersihkan ketika akses sesi berakhir.
- Database/login tetap ditunda. Data masih memori server per sesi; restart untuk memuat build menghapus data demo lama. Tidak ada perubahan dependency atau koneksi yang dibuat-buat.

### Verifikasi navigasi kiri

- Seluruh sepuluh menu tetap tersedia. Desktop memakai sidebar kiri; layar kecil memakai panel kiri dari tombol Menu yang tetap terjangkau saat halaman digulir. Navigasi bawah dihapus, bukan halaman/fiturnya.
- TypeScript, lint dan build produksi lulus. Sebanyak 76 tes terkait di 8 file lulus; suite Modal dijalankan ulang setelah memperbaiki urutan cleanup polyfill dialog pada pengujian jsdom.
- Browser Chromium: panel mobile pada 375x900 berada di x=0/y=0, lebar 320 dan tinggi 900. Sidebar desktop pada 1280x900 berada di x=0, lebar 256. Masing-masing memiliki 10 tautan; tidak ada overflow horizontal.
- Pada 320x320, panel selebar 288 dapat digulir hingga Pengaturan, dan tautannya berfungsi. Escape, backdrop, tombol tutup, perpindahan halaman serta klik halaman yang sedang aktif menutup panel. Fokus keyboard tetap di dalam panel dan kembali ke pemicu setelah Escape.
- Perubahan ukuran ke desktop menutup panel dan melepas scroll lock; kembali ke mobile tidak membukanya otomatis. Tidak ada pageerror pada alur yang dipantau. Respons 401 sesi lama setelah restart merupakan kondisi demo yang diharapkan; aktivasi ulang menampilkan form.
- Tab integrasi yang hidden menunda keyboard dan event media query pada percobaan awal. Pengujian mouse/keyboard kemudian berhasil dengan emulasi fokus CDP pada tab pengujian; emulasi dinonaktifkan dan koneksinya dilepas setelah setiap pemeriksaan. Screenshot panel kiri juga diperiksa. Ini bukan pengujian perangkat fisik atau lintas-browser.
- Tidak ada perubahan API, database, provider atau kemampuan AI. Kantor Virtual tetap memenuhi layar tanpa sidebar permanen.
