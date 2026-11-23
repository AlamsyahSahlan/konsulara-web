# Tahap 11 - Laporan bisnis, PDF dan cetak

## Pembaruan: rincian biaya, laba dan kecocokan lokasi

Laporan baru maupun lama dapat dilengkapi **tanpa mengulang AI**. Pilihan pengguna: harga diisi sendiri, bukan harga simulasi yang dipasang otomatis. Informasi yang belum diisi tetap tidak diketahui, bukan nol. Poster, spanduk dan desain tempat belum termasuk pembaruan ini.

1. Buka laporan analisis yang sudah selesai.
2. Pada **Lengkapi biaya & lokasi**, pilih ide yang akan dihitung, lalu **Isi / edit rincian biaya**. Ini tidak mengganti ide aktif/rencana AI.
3. Isi produk/paket, satuan (misalnya porsi), hasil satu produksi, produksi harian, harga, hari buka dan target terjual. Untuk lauk, jelaskan apakah termasuk nasi.
4. Tambahkan bahan: jumlah dalam pembelian, harga pembelian, jumlah dipakai dalam satu produksi, satuan dan sumber/tanggal harga. Satuan pembelian/pemakaian harus sama.
5. Tambahkan biaya lain **per unit terjual**, **per hari buka** atau **per bulan**. Jangan menghitung kemasan/gas dua kali. Upah pemilik tidak otomatis ditambahkan; masukkan bila ingin dihitung.
6. Isi pengeluaran awal yang memang perlu dibeli. Peralatan milik sendiri tidak harus dibeli lagi. Konfirmasi kelengkapan setiap kelompok; daftar kosong baru berarti nol jika pengguna mengonfirmasinya.
7. Isi pengamatan lokasi/pesaing, pembeda dan rencana uji pelanggan. Bedakan pengamatan sendiri dari hipotesis. Nama Alauddin atau wilayah lain saja tidak membuktikan kebutuhan, keramaian maupun harga.
8. **Simpan rincian tanpa AI**. Boleh menyimpan isian belum lengkap. Setelah tersimpan, angka yang diketahui muncul dalam kartu ringkasan, tabel bahan, pemasukan/pengeluaran harian/bulanan, skenario dan titik impas. PDF menggunakan perhitungan yang sama.

Rincian bersifat privat/internal usaha, bukan materi promosi pelanggan. Mode dan hasil AI asli tetap terlihat. Revisi dan audit bertambah saat data berubah; attempts, pilihan ide, arsip rencana dan ledger AI tidak bertambah. Unduh/cetak tetap read-only. Form mempertahankan isian saat gagal, meminta konfirmasi saat batal, dan mencegah ekspor melalui tombol ketika masih mengedit.

### Rumus dan batas perhitungan

- Biaya terpakai tiap bahan = jumlah dipakai / jumlah dalam pembelian x harga pembelian, dibulatkan dua desimal. Total bahan satu produksi dibagi hasil produksi menjadi biaya produksi per unit. Ini belum termasuk overhead.
- Produksi harian dihitung proporsional terhadap hasil satu produksi. Pengguna harus memastikan jumlah tersebut benar-benar dapat dibuat.
- Omzet = harga jual x unit terjual. Biaya produksi **seluruh unit yang dibuat** tetap dihitung, termasuk yang tidak terjual.
- Biaya operasional = biaya produksi + biaya per unit terjual + biaya hari buka + biaya bulanan. Laba/rugi operasional = omzet - biaya operasional.
- Biaya bulanan dibagi hari buka untuk tampilan harian, tetapi dihitung utuh pada hasil bulanan. Angka ditampilkan sampai dua desimal, sehingga menggandakan tampilan harian dapat berbeda karena pembulatan.
- Produksi tetap sama dalam skenario sepi/target utama/ramai; angka penjualan berasal dari pengguna. Target harus berurutan dan tidak melebihi produksi.
- Unit tidak terjual dianggap tidak menghasilkan pendapatan dan tidak dibawa ke hari berikutnya. Biayanya sudah tercakup dalam produksi, tidak ditambahkan lagi. Ini bukan model inventaris, retur atau arus kas piutang.
- Titik impas unit/hari = pembulatan ke atas `(biaya produksi harian + overhead tetap harian) / (harga - biaya tambahan per unit terjual)`. Margin nol/negatif atau BEP di atas kapasitas dinyatakan eksplisit. Ini **bukan** waktu balik modal.
- Harga minimum pada target utama = pembulatan ke atas `seluruh biaya operasional harian / unit terjual target utama`. Tidak dihitung untuk penjualan nol.
- Cadangan awal = peralatan/pengeluaran awal + pembelian bahan dalam kemasan utuh untuk satu hari + biaya satu hari + biaya penjualan target utama satu hari + biaya bulanan. Asumsinya belum ada stok awal dan biaya bulanan disiapkan di muka; bukan jadwal pembayaran nyata atau bukti modal cukup untuk sebulan. Sisa modal bukan laba.
- Pengeluaran awal/peralatan tidak dibebankan lagi seluruhnya dalam laba operasional. Pajak, bunga, cicilan, penyusutan dan biaya lain tidak direkayasa; hanya masuk jika dicatat. Karena itu angka bukan laba bersih akuntansi atau jaminan keuntungan.
- Metode hitung berversi `1.0.0` bersifat deterministik. Tidak ada riset harga/lokasi atau panggilan provider dalam kalkulator, simpan, pratinjau maupun ekspor.

### Penyimpanan dan kompatibilitas

Kontrak analisis baru v1.5.0 menerima v1.2.0/v1.3.0/v1.4.0. Field opsional `financials` menyimpan maksimal satu lembar per ide, timestamp dan input pengguna; hasil perhitungan selalu diturunkan ulang oleh helper yang sama untuk web/PDF. Hasil dan versi record lama tidak diubah diam-diam.

`POST /api/analyses/[id]` dengan `{ action: "finance", ideaId, revision, input }` memakai otorisasi, same-origin, penyamaran, batas ukuran request dan optimistic concurrency yang sudah ada. Input tidak boleh memuat hasil laba buatan browser atau persetujuan AI yang tidak relevan. Maksimal 20 bahan, 16 biaya operasional dan 12 pengeluaran awal; kelengkapan dan batas numerik divalidasi di server.

Nominal rupiah maksimal dua desimal; kuantitas bahan maksimal tiga desimal (ubah satuan bila perlu). Input rincian maksimal 30 KiB UTF-8 agar seluruh action tetap muat dalam batas API 32 KiB. Form menolak isian berlebih sebelum request tanpa membuang isian. Hasil biaya/omzet yang terlalu besar ditolak eksplisit. Pembulatan ke atas untuk kemasan/BEP memakai rasio bilangan bulat agar galat pecahan biner tidak menambah satu kemasan/porsi.

SQLite tetap **v4**, tanpa tabel/migrasi baru: JSON record yang sudah ada menampung rincian opsional. Rincian ikut backup/restore. Restore tetap tidak mengurangi reservasi OpenAI. Pada laporan arsip, rincian keuangan dilabel **isian pengguna terbaru pada revisi snapshot**, bukan data keuangan historis dari saat rencana AI dibuat.

Komponen terkait: [finance-contract.ts](../src/features/analyses/finance-contract.ts), [finance-calculations.ts](../src/features/analyses/finance-calculations.ts), [finance-editor.tsx](../src/features/analyses/finance-editor.tsx), [financial-report.ts](../src/features/reports/financial-report.ts), dan [report-content.tsx](../src/features/reports/report-content.tsx).

### Verifikasi pembaruan

- 171 tes terkait dalam 16 berkas lulus; sembilan tes UI dijalankan ulang setelah penambahan petunjuk geser tabel mobile. Typecheck, lint dan production build lulus.
- Harga/jumlah pecahan, nol versus belum diketahui, porsi tidak terjual, skenario rugi, BEP, modal kurang dan batas tepat 30 KiB UTF-8 diuji.
- Penyimpanan per ide, akses/revisi, tidak ada panggilan provider, arsip lama, SQLite restart serta backup/restore dengan ledger yang tidak berkurang diuji.
- Uji browser memakai database MOCK terpisah: isi bahan/biaya melalui form, simpan, muat ulang, batalkan draf dan restart server. Input dan tabel tetap sama; percobaan AI tidak bertambah.
- Desktop 1440 px dan mobile 390 px diperiksa tanpa overflow halaman; tabel memiliki area geser sendiri. Media cetak menyembunyikan kontrol dan menghapus lebar minimum tabel.
- PDF yang benar-benar diunduh lewat tombol browser diperiksa: delapan halaman pada dataset uji, nominal sesuai tabel, font/A4/margin terjaga, label mode per halaman dan identitas snapshot satu kali di akhir. Jumlah halaman bergantung isi laporan, bukan syarat tetap.
- Tidak ada prompt AI nyata selama pengujian. Data uji dibersihkan; analisis pengguna tidak diisi angka contoh.

## Penggunaan

1. Selesaikan analisis di **Analisis Bisnis**. Pilih ide dan buat rencana jika ingin rencana/biayanya ikut dalam laporan.
2. Buka menu kiri **Laporan**, cari analisis, lalu **Buka laporan / PDF**. Tautan yang sama tersedia pada detail analisis selesai.
3. Pilih rencana aktif atau salah satu arsip. **Unduh PDF** menghasilkan berkas A4; **Cetak laporan** memakai dialog cetak browser.
4. Jika data berubah sejak pratinjau dibuka, klik **Muat ulang laporan** sebelum mencoba ekspor kembali.

Daftar laporan memakai pencarian, urutan dan pagination server 25 item yang sama dengan riwayat, tetapi hanya menampilkan analisis completed. Hasil kosong/error/loading tidak digantikan data contoh.

## Isi dan batas klaim

- Judul, ID, revisi, tanggal dibuat/diperbarui, mode dan versi rencana.
- Profil usaha, tujuan, modal, kemampuan, lokasi, pelanggan, kendala dan input biaya/harga per unit.
- Ringkasan dan seluruh alternatif ide: alasan, alokasi modal asumsi, risiko dan langkah validasi.
- Rencana jika selesai: pelanggan, penawaran, kanal, langkah awal, biaya, asumsi dan keterbatasan.
- Total biaya dihitung dari record; modal belum dialokasikan bukan laba. Selisih biaya/harga input bukan proyeksi keuntungan.
- Analisis completed tanpa rencana tetap dapat dilaporkan; status rencana dijelaskan tanpa menciptakan angka baru.
- Label **MOCK - SIMULASI** atau **OPENAI - DRAF** tidak dihilangkan. PDF menyertakan mode dan nomor halaman pada setiap halaman.
- Arsip memakai ide dan model/policy percobaan terkait, bukan metadata rencana aktif. Metadata lama yang kosong disebut tidak tercatat.
- Tidak ada browsing, validasi harga, wawancara, riset pasar atau persetujuan kelayakan bisnis dari fitur ekspor.

PDF adalah salinan snapshot. Berkas yang sudah diunduh tidak otomatis mengikuti perubahan/restore berikutnya. Versi arsip yang hilang setelah restore menampilkan error dan tetap menyediakan pilihan laporan aktif.

## Implementasi

- [business-report.ts](../src/features/reports/business-report.ts): model konten bersama web/PDF.
- [report-view.tsx](../src/features/reports/report-view.tsx): pratinjau, pilihan versi, unduh dengan pemeriksaan respons PDF, error dan cetak.
- [report-pdf.ts](../src/server/reports/report-pdf.ts): renderer `pdf-lib` + `@pdf-lib/fontkit`, pembungkusan teks, pagination A4 dan tabel.
- [route.ts](../src/app/api/analyses/[id]/report/route.ts): ekspor privat dari record server. Next Cache Components memakai runtime Node bawaan tanpa ekspor konfigurasi runtime yang tidak kompatibel.
- [http.ts](../src/server/tasks/http.ts): `taskResponse` membagi batas request, korelasi, penanganan error dan header privat antara JSON dan PDF.
- [globals.css](../src/app/globals.css): mode cetak menyembunyikan navigasi dan tombol tanpa menghapus isi laporan.

Font Noto Sans regular/bold dibundel di [public/fonts](../public/fonts) bersama [SIL OFL 1.1](../public/fonts/OFL.txt), dari proyek [notofonts/noto-fonts](https://github.com/notofonts/noto-fonts). Ekspor tidak mengunduh font. Karakter yang tidak didukung (misalnya sebagian emoji/aksara) dan kontrol ditulis sebagai `[U+XXXX]` serta dicatat di akhir PDF; pratinjau web mempertahankan teks asli. Tidak ada karakter yang diam-diam dihapus.

## Kontrak dan privasi

`GET /api/analyses/[id]/report?revision=N&planVersion=M`

- `revision` wajib sesuai snapshot terbaru; `planVersion` opsional 1-3 dan harus ada pada record. Query tak dikenal/duplikat ditolak.
- Scope sama dengan analisis: SQLite lokal hanya loopback; mode demo memerlukan sesi yang memiliki record. Viewer yang boleh membaca juga boleh mengekspor.
- Response sukses: `application/pdf`, attachment bernama aman dari mode/UUID/revisi/versi, `private, no-store` dan `nosniff`. Error memakai JSON dan ID korelasi, bukan PDF palsu.
- Revisi usang/hasil belum selesai/arsip tidak ada: 409. Font hilang: 503. Batas ekspor: 6/menit per owner, maksimal 2 render bersamaan per proses; batas global API tetap berlaku.
- Maksimal 100 halaman dan 8 MiB. Browser membatalkan permintaan setelah 30 detik; kegagalan ditampilkan eksplisit.
- Tidak menerima HTML, URL gambar, path file atau isi laporan dari browser. Tidak ada layanan ekspor eksternal, panggilan model atau perubahan database/ledger.
- Tidak menyertakan owner/workspace, secret, correlation ID percobaan atau seluruh audit dalam dokumen. Profil usaha tetap ada: PDF tidak terenkripsi, tinjau dan lindungi berkas sebelum berbagi.
- PPT, email otomatis, template editor dan laporan gabungan lintas analisis belum dibuat.

## Verifikasi

Tes mencakup model laporan aktif/arsip/tanpa rencana, akses dan revisi, output PDF nyata yang dibaca kembali dengan `pdfjs-dist`, A4/margin/nomor halaman, teks panjang/Unicode, unduh ganda/error, pemilihan ulang setelah restore, daftar completed/pagination dan SQLite lintas restart. Regresi HTTP/sesi/task/workflow/analisis diuji terpisah.

Hasil implementasi:

| Pemeriksaan | Hasil |
| --- | --- |
| Tes terarah laporan dan regresi terkait | 101 tes / 14 berkas lulus (`--maxWorkers=2`); bukan klaim seluruh suite proyek |
| `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build` | Lulus |
| Font pada output tracing produksi | Kedua berkas Noto Sans ikut tercatat |
| Browser desktop 1440 dan mobile 390 piksel | Form MOCK -> pilih ide -> rencana -> laporan; menu kiri, arsip dan layout tanpa overflow horizontal |
| Unduhan lewat tombol browser | PDF sungguhan tersimpan; sampel 4 halaman dibaca kembali dan halaman awal/akhir dirender untuk pemeriksaan visual |
| Revisi berubah ketika pratinjau terbuka | 409 `STALE_REPORT` tampil jelas; muat ulang dan pemilihan arsip berhasil |
| Restart proses produksi dengan SQLite uji | Dua versi rencana dan revisi 11 tetap tersedia; ekspor tidak mengubah record/attempts/audit |
| Biaya pengujian | Ledger uji: 0 panggilan OpenAI, 0 IDR reservasi |
| Error browser | Tidak ada page error atau console error pada alur normal; 409 yang sengaja dipicu muncul sebagai error jaringan yang diharapkan |
| Cetak | Pemanggilan `window.print` diuji unit; media print browser menyembunyikan navigasi/tombol dan mempertahankan isi. Printer fisik dan pagination mesin cetak browser belum diuji: browser alat tidak mendukung `Page.printToPDF` |

Semua uji browser memakai database sementara terpisah; data pribadi pengguna tidak diubah. Server uji dihentikan dan berkas sementara dibersihkan. Server pengguna perlu dimulai ulang untuk memakai build baru.

Pemrosesan baru kini hanya MOCK/Copilot SDK, tanpa API key. Uji kualitas Copilot nyata memerlukan izin tersendiri. Laporan/PDF tetap dapat memakai arsip provider lama tanpa memanggilnya kembali.
