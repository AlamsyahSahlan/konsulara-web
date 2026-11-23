# Kriteria Penerimaan Tahap 0–3

Dokumen ini menyimpan bukti audit penutupan Tahap 0–3. Implementasi yang lebih baru, **Tahap 4 registry agent MVP**, didokumentasikan terpisah di [tahap-4-agent-registry.md](tahap-4-agent-registry.md). Jumlah tes dan lingkup di bawah adalah snapshot audit Tahap 0–3, bukan seluruh fitur terkini.

Setiap kriteria diberi status yang dapat diverifikasi. Bukti diisi dari hasil pemeriksaan nyata, bukan asumsi.

Audit terakhir: **16 Oktober 2026**, build produksi lokal di `http://localhost:3000`, browser Chromium terintegrasi VS Code.

## Kesimpulan dan lingkup

**Tahap 1–3 siap sebagai prototipe interaktif berbasis simulasi.** Pengembangan Tahap 4 dapat direncanakan; tidak dikerjakan dalam audit ini. Ini bukan pernyataan siap produksi dengan AI nyata. Database, autentikasi, provider AI, workflow nyata, laporan persisten, dan pengaturan backend tetap belum tersedia.

| Tahap | Fitur yang diperiksa | Status | Bukti | Tindakan perbaikan yang diperlukan |
| --- | --- | --- | --- | --- |
| 0 | Spesifikasi dan batas kewenangan prototipe | LULUS | Enam dokumen; kebijakan di [spesifikasi-produk.md](spesifikasi-produk.md), dialog profil agen | Terapkan kontrol server sebelum integrasi nyata; belum diperlukan untuk simulasi lokal |
| 1 | Konfigurasi, dependensi, env, HTTP, lint, TypeScript, tes, build | LULUS | `npm run check`: 212/212 tes, 18 berkas; `npm ls --depth=0`; manifest dan lockfile cocok; HTTP 200/404 sesuai | Pertahankan pemeriksaan saat mengubah dependensi |
| 2 | Desain, navigasi, komponen, loading/error/empty, responsivitas | LULUS | Uji browser 375/768/1280/1536 px; pencarian, modal, tabs, toast, retry health; tes komponen | Tidak ada penghalang untuk lingkup UI prototipe |
| 2 | Backend Workflows, Histori, Laporan, Pengaturan | BELUM ADA | Halaman `PlannedModule` menyatakan belum diimplementasikan | Tahap lanjutan; jangan menganggap placeholder sebagai fitur backend selesai |
| 3 | Kantor 3D, kamera, keyboard, avatar, pemilihan agen, fullscreen, fallback | LULUS | Interaksi browser dan regresi unit; bukti numerik di bawah | Pertahankan regresi saat mengubah scene |
| 3 | Target 50 FPS pada perangkat uji | LULUS | 10 sampel setelah pemanasan: 61–62 FPS, rata-rata 61,9; loop render R3F, bukan timer simulasi | Ukur kembali pada perangkat sasaran; bukan jaminan semua GPU |
| 3 | Perangkat sentuh fisik dan lintas-browser | BELUM DAPAT DIVERIFIKASI | Kontrol sentuh diuji melalui emulasi pointer, bukan telepon fisik | Uji perangkat sasaran sebelum rilis publik |

## Tahap 0 — Spesifikasi

| ID | Kriteria | Status | Bukti |
| --- | --- | --- | --- |
| S-01 | Tujuan produk tertulis | LULUS | `docs/spesifikasi-produk.md` |
| S-02 | Fitur dibedakan antara terimplementasi, simulasi, dan direncanakan | LULUS | `docs/spesifikasi-produk.md` bagian 3 |
| S-03 | Arsitektur tertulis sesuai kode | LULUS | `docs/arsitektur.md` |
| S-04 | Entitas dan status terdokumentasi | LULUS | `docs/entitas-dan-status.md` |
| S-05 | Aturan kewenangan agen | LULUS | Baseline konservatif untuk prototipe: hanya state simulasi lokal; tidak ada akses file/database, layanan eksternal, penghapusan, transaksi, atau eksekusi perintah. `authority.ts` dan dialog profil menjelaskan batas; kontrol otorisasi server belum diimplementasikan |

## Tahap 1 — Fondasi

| ID | Kriteria | Status | Bukti |
| --- | --- | --- | --- |
| F-01 | Struktur direktori dan file jelas | LULUS | Lihat `docs/arsitektur.md` bagian 2 |
| F-02 | `npm run check` berhasil | LULUS | Lint, typecheck, 212/212 tes dalam 18 berkas, dan build berhasil (exit 0). `npm ls --depth=0` exit 0; manifest dan lockfile konsisten |
| F-03 | Validasi environment di server | LULUS | `src/config/env.ts`, logger di `src/server/logging/`; tes env dan redaksi lulus. Nilai rahasia tidak dibaca ke laporan |
| F-04 | `GET /api/health` mengembalikan 200 saat sehat | LULUS | `src/app/api/health/route.ts` (200, atau 503 bila tidak sehat). Diperiksa HTTP 200 di server produksi |
| F-05 | Halaman tidak ditemukan dan error | LULUS | `not-found.tsx`, `error.tsx`, `global-error.tsx` |
| F-06 | Status HTTP profil agen tidak valid | LULUS | [proxy.ts](../src/proxy.ts) memvalidasi sebelum streaming: ID acak baru dan encoding rusak menghasilkan 404 sejak permintaan pertama; enam ID valid tetap 200. `proxy.test.ts` menguji 10 kasus. Browser tidak menghasilkan error hydration pada halaman 404 |

## Tahap 2 — Desain dan navigasi

| ID | Kriteria | Status | Bukti |
| --- | --- | --- | --- |
| D-01 | Palet warna terang konsisten | LULUS | Token di `globals.css`, tes `design-tokens.test.ts` (kontras) |
| D-02 | Tipografi Fraunces dan Geist | LULUS | `layout.tsx`, build berhasil |
| D-03 | Sidebar desktop dan bottom nav mobile | LULUS | Klik navigasi pada 1280 dan 375 px mencapai URL yang benar dan `aria-current=page`; kantor memakai HUD tersendiri |
| D-04 | Tidak ada overflow horizontal pada 375px | LULUS | Dashboard, Agents, Tasks, Workflows, Histori, Reports, Settings, Office: `scrollWidth <= clientWidth` |
| D-05 | Tidak ada overflow pada 768, 1280, 1536px | LULUS | Matriks rute sama dengan D-04; diukur di browser setelah halaman tampil |
| D-06 | Fungsi tombol dan tautan lingkup prototipe | LULUS | Navigasi, pencarian/filter, mulai/jeda/lanjut tugas, penutupan notifikasi, retry health, dialog kewenangan, tabs, serta kontrol kantor diuji. Tidak ada tombol backend palsu |
| D-07 | Halaman rencana Workflows, Histori, Laporan, Pengaturan | LULUS | Rute dan tautan kembali berfungsi; `PlannedModule` menyatakan fitur belum diimplementasikan. Backend modul tetap BELUM ADA, di luar lingkup Tahap 1–3 |
| D-08 | Kondisi loading, error, dan data kosong | LULUS | Loading health terlihat; respons 503 sengaja disuntikkan di browser menghasilkan pesan error, retry dengan API asli pulih. Pencarian kosong dan fallback WebGL diuji. Regresi di `dashboard-status.test.tsx` dan `office-workspace.test.tsx` |
| D-09 | Komponen UI sesuai spesifikasi | LULUS | `Button` sm/md/lg; Input, Select, Textarea, Card, Table, StatusBadge, Modal, Tooltip, Toast, Tabs, Skeleton, EmptyState, ErrorState, PageHeader. Komponen yang belum dibutuhkan halaman (Textarea/Tooltip) tersedia dan diuji tanpa memasang form/tombol palsu |
| D-10 | Keyboard dialog dan tabs | LULUS | Dialog native `:modal`, Escape/tombol tutup, fokus kembali ke pemicu; panah/Home/End dan hubungan tab-panel diuji. Perilaku keyboard browser terintegrasi juga diverifikasi |

## Tahap 3 — Dashboard dan Virtual Office 3D

| ID | Kriteria | Status | Bukti |
| --- | --- | --- | --- |
| V-01 | Dashboard dapat dibuka dan diberi label simulasi | LULUS | Diperiksa di browser; label DEMO tampil |
| V-02 | Kantor dirender 3D | LULUS | Canvas memenuhi 1280×800, tanpa pageerror |
| V-03 | Kantor terang dan hangat | LULUS | Recolor hangat pada scene; diperiksa secara visual |
| V-04 | Kamera dapat diputar, di-zoom, dan mengikuti avatar | LULUS | Drag mengubah posisi proyeksi label; zoom mengubah skala label; reset memulihkan tampilan. Kamera orang ketiga ikut bergeser 1,976 unit saat W, jarak zoom tetap 7,4673. Regresi `office-camera-interaction.test.tsx` |
| V-05 | Avatar bergerak dengan WASD dan beranimasi | LULUS | Semua W/S/A/D mengubah posisi dunia; keyup menghentikan gerak. Rotasi kaki saat berjalan berubah 0,594 ke -0,255 radian lalu 0 saat berhenti. Tes logika mencakup panah, tabrakan, dan batas kantor |
| V-06 | Tombol E memilih agen terdekat | LULUS | Dari spawn tidak membuka panel; setelah berjalan ke dekat DARA membuka DARA Analytics. Tes radius 3, luar radius, filter, repeat, dan input isian lulus |
| V-07 | Agen dapat dipilih dan detailnya tampil | LULUS | Klik avatar RISA membuka detail tanpa mengubah posisi pemain; daftar agen dan fokus kamera berfungsi. Filter Error menyisakan label RISA saja. Di mobile memilih agen menutup drawer |
| V-08 | Status agen tidak mengaku pekerjaan AI nyata | LULUS | Label DEMO dan SIMULASI pada dashboard, direktori agen, dan halaman tugas |
| V-09 | Navigasi kembali ke dashboard | LULUS | Tiga kali bolak-balik Office–Dashboard pada build akhir tanpa `pageerror`/`removeChild` |
| V-10 | Tidak ada error console penting | LULUS | Build dan uji browser normal tanpa `pageerror`. Preload font opsional dinonaktifkan, font tetap terpakai. Peringatan `THREE.Clock` dari dependensi tetap tercatat, bukan disembunyikan. HTTP 404/503 pada pengujian negatif memang disengaja |
| V-11 | Target 50 FPS pada perangkat uji | LULUS | Meter menghitung frame R3F per detik. Build akhir, 1280×800, seluruh kantor dan enam agen, setelah pemanasan: 10 sampel 61–62 FPS, rerata 61,9. Simulasi dijeda saat sampling, animasi render tetap berjalan. Bukan benchmark lintas-perangkat |
| V-12 | Tampilan menyesuaikan ukuran layar | LULUS | Canvas mengisi viewport pada 375/768/1280/1536 px tanpa overflow. Pada 375×812: tombol atas berakhir y=89,6; panel detail mulai y=128 dan berhenti y=572, dapat digulir tanpa menutupi kontrol |
| V-13 | Klik lantai, layar penuh, dan kontrol sentuh | LULUS | Klik lantai membuat goal lalu berhenti dekat titik tujuan; Fullscreen API masuk/keluar. Emulasi coarse pointer: tombol Maju menggerakkan z dari 0 ke -1,952 dan berhenti setelah dilepas |
| V-14 | Fallback WebGL dan pemulihan context lost | LULUS | WebGL diblokir di browser: pesan fallback, kamera disabled, daftar/detail tetap berfungsi. Event context lost menampilkan error; muat ulang memasang canvas baru. Modifikasi pengujian dipulihkan |

## Cara mengulang pemeriksaan

1. Dari direktori proyek di Windows: `cmd /c "npm run check"`.
2. Jalankan `cmd /c "npm run start"` bila port 3000 belum dipakai, lalu buka dashboard dan kantor.
3. Uji ID agen acak yang belum pernah dibuka; HTTP harus 404, enam ID valid 200.
4. Uji kontrol dan fallback sesuai V-04–V-14, bukan sekadar keberadaan tombol. Uji browser pada laporan ini dijalankan lewat alat browser/Playwright; belum ada suite E2E otomatis di repository.
5. Jalankan ulang uji perangkat nyata, browser lain, dan performa sebelum rilis publik. FPS saat startup atau ketika tab tidak aktif tidak dianggap jaminan 50 FPS.
