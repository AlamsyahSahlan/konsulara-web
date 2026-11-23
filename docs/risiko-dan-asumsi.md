# Risiko dan Asumsi

## 1. Risiko

| ID | Risiko | Dampak | Mitigasi saat ini | Tindakan lanjut |
| --- | --- | --- | --- | --- |
| R-01 | Pengguna mengira agen benar-benar bekerja | Keputusan salah berdasarkan data palsu | Label DEMO dan SIMULASI di dashboard, agen, dan tugas | Pertahankan label sampai ada eksekusi nyata |
| R-02 | Soft 404 pada `/agents/[id]`: permintaan pertama untuk ID tidak valid mengembalikan 200, permintaan berikutnya 404 | Mesin pencari dan monitor dapat mencatat halaman tidak valid sebagai sukses | Sudah ditutup: `proxy` menolak ID tidak valid sebelum render dan mengembalikan 404 (lihat F-06). Sisa risiko: rewrite membuat pathname server berbeda dari URL; ditangani dengan `isNavItemActive` yang hanya menandai `/agents/<id>` valid | Pantau jika ID agent ditambah atau halaman agen berubah |
| R-03 | Peringatan `THREE.Clock` deprecation | Kebisingan di console, dapat menjadi error di versi three.js mendatang | Tidak ada, berasal dari dependensi | Pantau pembaruan `@react-three/fiber` dan `three` |
| R-04 | Font preload tidak terpakai di `/office` | Unduhan/font warning yang tidak perlu | Ditutup: font dimuat sesuai pemakaian (`preload: false`); keluarga font tetap Fraunces/Geist. Browser build akhir tidak mengeluarkan warning preload pada uji kantor | Pantau waktu tampil font jika kebutuhan deployment berubah |
| R-05 | Performa 3D di perangkat lemah | Animasi patah-patah | Meter FPS aktual tersedia; 61–62 FPS pada 10 sampel build akhir setelah pemanasan di perangkat uji | Uji GPU/browser/perangkat fisik sasaran; hasil lokal bukan jaminan universal |
| R-06 | Data simulasi hilang saat reload | Pengguna kehilangan konteks | Tidak ada | Diperlukan penyimpanan saat tahap database |
| R-07 | Tidak ada autentikasi | Halaman dapat diakses siapa pun yang punya URL | Tidak ada | Diperlukan saat tahap autentikasi |
| R-08 | `npm.ps1` diblokir di Windows PowerShell | Perintah npm gagal dijalankan | Gunakan `cmd /c "npm run <skrip>"` | Dokumentasikan di README (sudah) |
| R-09 | Kebijakan prototipe dianggap otorisasi produksi | Agen nyata kelak dapat diberi akses terlalu luas | Kantor simulasi dan executor MVP mock tidak memiliki alat eksternal atau izin data. Instruksi bukan pengganti kontrol akses | Sebelum AI nyata, wajib kontrol otorisasi server, persetujuan, batas biaya, dan audit |
| R-10 | Cakupan uji dianggap mencakup semua perangkat | Masalah khusus GPU, layar sentuh, atau browser terlewat | Uji Chromium terintegrasi, empat viewport, dan emulasi coarse pointer dicatat terpisah dari perangkat fisik | Uji lintas-browser dan perangkat nyata sebelum rilis publik |
| R-11 | Endpoint mock digunakan sebagai layanan publik tanpa autentikasi | Penyalahgunaan kapasitas/masukan sensitif | Body 32 KiB, data numerik terbatas, timeout, tanpa provider berbayar; UI meminta data contoh | Tambahkan autentikasi, rate limit dan kebijakan retensi sebelum deployment publik |
| R-12 | Output mock atau riwayat tab dianggap hasil AI/audit permanen | Keputusan bisnis keliru atau kehilangan riwayat | Label MOCK di direktori, detail, hasil, aktivitas; penjelasan algoritma dan keterbatasan; tidak ada riwayat buatan | Provider nyata dan penyimpanan persisten merupakan tahap terpisah |

## 2. Asumsi

- Enam agen kantor tetap statis. Registry MVP menambahkan tiga konfigurasi berversi yang read-only di UI, bukan mengganti avatar/peran kantor.
- Browser pengguna mendukung WebGL. Jika tidak, aplikasi menampilkan pesan fallback.
- Font Fraunces dan Geist dapat diunduh saat build. Build berhasil di lingkungan ini.
- Aplikasi dijalankan sebagai build produksi (`npm run start`) untuk pemeriksaan performa.
- Pengguna berbahasa Indonesia. Seluruh teks UI menggunakan bahasa Indonesia.

## 3. Hal yang Belum Diketahui

- Performa aktual di GPU kelas menengah.
- Kompatibilitas perangkat sentuh fisik, Firefox, dan Safari; belum diuji. Interaksi kamera, WASD, E, klik, fullscreen, dan fallback pada browser Chromium sudah diuji (lihat kriteria penerimaan).
