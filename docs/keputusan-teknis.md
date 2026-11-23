# Keputusan Teknis

Format: konteks, keputusan, dan dampak. Nomor KT dipakai sebagai referensi.

## KT-01 — Palet terang

- **Konteks:** Spesifikasi meminta kantor yang terang dan tidak gelap.
- **Keputusan:** Mode gelap dihapus. `color-scheme: light`.
- **Dampak:** Tidak ada variasi tema gelap. Sesuai spesifikasi.

## KT-02 — Kontras warning

- **Konteks:** Warna warning di spesifikasi `#B7791F` memiliki kontras sekitar 3.2:1 di atas latar terang.
- **Keputusan:** Teks warning memakai `#8A5A12`.
- **Dampak:** Memenuhi WCAG AA untuk teks normal. Tes di `tests/unit/design-tokens.test.ts`.
- **Deviasi:** Dari nilai di spesifikasi.

## KT-03 — Hover aksen

- **Konteks:** Hover aksen di spesifikasi kurang kontras terhadap teks.
- **Keputusan:** `accent-hover` memakai `#A3834D`. `accent-foreground` berwarna gelap.
- **Deviasi:** Dari nilai di spesifikasi.

## KT-04 — Warna brand dan fokus

- **Keputusan:** `brand` dan `focus` memakai `#1F4D45`. Warna sukses memakai `#286E50`.
- **Alasan:** Kontras yang cukup dan konsisten dengan palet hangat.

## KT-05 — Sembilan item navigasi

- **Konteks:** Spesifikasi menyebut tujuh item navigasi.
- **Keputusan:** Sembilan item dipertahankan. Beranda dan Histori tetap ada.
- **Alasan:** Menghapus rute yang sudah berfungsi melanggar aturan proyek.
- **Deviasi:** Dari jumlah di spesifikasi.

## KT-06 — Label status dalam bahasa Indonesia

- **Keputusan:** Label status (Menganggur, Berpikir, Bekerja, Berkolaborasi, Error) ditampilkan dalam bahasa Indonesia. Nilai internal tetap bahasa Inggris (`idle`, `working`, dan seterusnya).
- **Alasan:** Seluruh UI berbahasa Indonesia.

## KT-07 — Font Fraunces

- **Keputusan:** Fraunces untuk judul (`font-serif`), Geist untuk teks umum.
- **Alasan:** Sesuai spesifikasi desain.

## KT-08 — Batas client di AppShell

- **Konteks:** Build gagal dengan pesan "Functions cannot be passed directly to Client Components" pada `/_not-found`.
- **Keputusan:** `AppShell` diberi `"use client"` karena meneruskan `NAV_ITEMS` (ikon lucide berupa fungsi) ke `SidebarNav`.
- **Dampak:** Build berhasil.

## KT-09 — Portal untuk `Html` di kantor 3D

- **Konteks:** Navigasi dari `/office` ke `/dashboard` menyebabkan error `NotFoundError: removeChild`.
- **Keputusan:** `Html` dari drei memakai `portal` yang menunjuk ke ref milik React.
- **Dampak:** Navigasi keluar dari `/office` tidak lagi menimbulkan error.

## KT-10 — Filter agen sebagai fungsi murni

- **Keputusan:** `filterAgents(agents, query, status)` berada di `src/features/agents/agent-filter.ts`.
- **Alasan:** Dapat diuji tanpa DOM. Diuji di `tests/unit/agents-navigation.test.tsx`.

## KT-11 — Kontrol keyboard di kantor

- **Keputusan:** WASD untuk gerak, tombol E untuk memilih agen terdekat dalam radius `INTERACT_RADIUS`. Input dari elemen input atau textarea diabaikan (`isTypingTarget`).
- **Alasan:** Mencegah avatar bergerak saat pengguna mengetik.

## KT-12 — Pemeriksaan Windows PowerShell

- **Keputusan:** Skrip npm dijalankan melalui `cmd /c "npm run <skrip>"`.
- **Alasan:** `npm.ps1` diblokir oleh kebijakan eksekusi PowerShell.

## KT-13 — Status 404 sebelum streaming

- **Konteks:** Profil agen tidak valid menghasilkan soft 404 pada permintaan pertama dengan Cache Components.
- **Keputusan:** `src/proxy.ts` memvalidasi ID statis sebelum streaming dan me-rewrite ke `/_not-found` dengan status 404. `notFound()` di halaman tetap dipertahankan.
- **Dampak:** ID tidak dikenal dan encoding rusak menghasilkan 404. Nav hanya menandai profil agen valid, sehingga rewrite tidak menyebabkan perbedaan hydration.

## KT-14 — Kewenangan konservatif untuk prototipe

- **Keputusan:** Agen hanya boleh memperbarui simulasi lokal. Tidak ada akses data pengguna atau aksi eksternal. Aturan ditampilkan dalam dialog profil.
- **Batas:** Kebijakan bukan otorisasi produksi; alat AI nyata, autentikasi, persetujuan, dan audit server belum dibuat. Tidak ada pekerjaan Tahap 4 dalam perubahan ini.

## KT-15 — UI reusable tanpa kontrol palsu

- **Keputusan:** Modal memakai `<dialog>.showModal()` native agar fokus/modalitas ditangani browser; Escape eksplisit juga didukung pada browser tertanam. Tabs memakai roving focus dan panah/Home/End.
- **Dampak:** StatusBadge dipakai lintas halaman agen, PageHeader/Toast pada tugas, ErrorState pada health, Table/Tabs/Modal pada kewenangan. Textarea dan Tooltip tersedia sebagai primitif teruji, tidak dipaksakan menjadi fitur baru.
- **Notifikasi:** Toast tidak hilang otomatis agar tidak terlewat pembaca layar; dapat ditutup pengguna.

## KT-16 — Interaksi kantor dan pengukuran performa

- **Keputusan:** Pointer down/up pada avatar dan zona furnitur dihentikan agar tidak memerintahkan pemain berjalan; drag tidak dianggap klik. Filter menyembunyikan label dan avatar, juga membatasi interaksi E.
- **Kamera:** Mode manual hanya akibat interaksi kontrol nyata. Kamera orang ketiga ikut berpindah bersama target tanpa mengubah jarak zoom.
- **Responsif:** Panel detail/drawer memiliki ruang terpisah dari HUD atas dan kontrol bawah, serta area gulir sendiri.
- **Pengukuran:** Meter menghitung frame R3F aktual; target 50 FPS dinyatakan tercapai hanya pada perangkat/skenario uji, tidak digeneralisasi ke seluruh GPU.

## KT-17 — Font sesuai pemakaian

- **Keputusan:** `preload: false` pada font di root layout. Keluarga font, subset, dan `next/font` tetap dipertahankan.
- **Alasan:** Subset/font yang tidak digunakan pada rute kantor memunculkan warning preload. Browser tetap mengunduh font yang benar-benar dipakai lewat CSS; tidak ada warning yang disembunyikan dengan patch console.

## KT-18 — Registry MVP terpisah dari kantor dan provider

- **Konteks:** Tahap 4 meminta Customer Support, Data Analyst, dan Report Generator tanpa menghapus fitur sebelumnya.
- **Keputusan:** Tiga ID baru dalam registry publik; enam definisi kantor tetap utuh. Definisi memakai Zod dan konfigurasi read-only v1.0.0, terpisah dari executor di `src/server/agents/` dengan `server-only`.
- **Routing:** `/agents` menampilkan kedua kelompok; proxy, static params, metadata dan navigasi mengenal sembilan profil.
- **Keamanan data:** Tidak ada API key di frontend; input/output tidak dicatat di log. Belum ada provider nyata atau otorisasi produksi.

## KT-19 — Mock eksplisit, timeout dan aktivitas lokal

- **Keputusan:** Executor mock deterministik melalui POST JSON dengan input/output validation; timeout 5 detik dan abort; tidak ada retry otomatis. Body 32 KiB untuk membatasi kerja sinkron.
- **Aktivitas:** Riwayat 20 percobaan dalam memori tab, bertahan pada navigasi client dan hilang saat reload. Bukan database maupun audit log global.
- **Batas:** Kontrak provider hanya mengizinkan mode mock saat ini. Provider nyata memerlukan perubahan eksplisit beserta pengujian/kontrol akses; tidak dapat diaktifkan dengan mengisi API key atau request frontend.

## KT-20 — Identitas Rintis AI dan arah produk bisnis

- **Konteks:** Pengguna menetapkan tujuan produk: membantu pemula menemukan peluang bisnis berdasarkan modal, kebutuhan pasar dan kondisi usaha, sekaligus memahami risiko.
- **Keputusan:** Nama publik Rintis AI, tagline "Temukan peluang. Rintis dengan arah.", logo orisinal monogram R dengan tunas, palet hijau hutan/krem/emas. Sidebar, header mobile, HUD kantor, metadata, favicon dan beranda memakai identitas yang sama.
- **Kejujuran fitur:** Beranda membedakan arah pengembangan dari kemampuan demo yang ada. Contoh pre-order/modal hanya ilustrasi, bukan rekomendasi personal atau hasil analisis pasar. Tidak ada jaminan keuntungan.
- **Kompatibilitas:** ID agent, route, paket/service `ovis-ai` dan cookie task tidak diganti. Nama tampilan OVIS Manager menjadi Rintis Manager; dokumentasi audit lama tetap menjadi rekam historis.
- **Batas merek:** Nama/domain belum dicek ketersediaan atau pendaftaran mereknya. Logo SVG dibuat untuk proyek ini, bukan mengambil aset pihak ketiga.
- **Verifikasi 16 Oktober 2026:** lint, TypeScript, build produksi dan 22 tes terarah dalam empat berkas lulus. Beranda ditinjau lewat screenshot desktop/mobile; lebar 375/768/1280/1440 tidak overflow. Judul tab, favicon SVG/ICO dan ikon Apple diverifikasi. HUD kantor setelah penyesuaian wordmark compact tidak menutupi drawer pada lebar 320/375/768/1280; navigasi kantor, dashboard, agent dan task tidak menghasilkan pageerror dalam alur uji. Peringatan dependency THREE.Clock tetap merupakan catatan lama.
