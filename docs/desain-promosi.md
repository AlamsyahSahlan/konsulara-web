# Desain Promosi - poster dan spanduk proyek

Fitur ini menghasilkan desain dari template dan ilustrasi vektor bawaan, **bukan AI gambar, foto produk, atau layanan desain eksternal**. Membuat, menyimpan dan mengunduh desain tidak memanggil model. Desain dari arsip provider lama tetap tersedia meskipun pemrosesan baru hanya MOCK/Copilot SDK.

## Alur penggunaan

1. Buka **Desain Promosi**, lalu pilih proyek analisis yang sudah selesai. Tombol **Buat poster / spanduk** juga tersedia dari Riwayat, detail proyek dan Laporan.
2. Pilih sumber: profil proyek atau satu ide yang masih tersimpan. Pilihan ini tidak mengganti ide/rencana bisnis aktif.
3. Nama, judul dan lokasi awal berasal dari proyek jika muat dalam batas kolom. Harga, penawaran dan kontak tidak direkayasa. Teks panjang perlu diringkas pengguna, bukan dipotong otomatis.
4. Isi nama usaha, judul, penawaran, harga opsional, ajakan dan kontak publik. Tombol **Gunakan judul sumber** mengganti judul hanya ketika diklik. Jika ide mempunyai rincian biaya, harga jual dapat disalin secara eksplisit; modal dan laba tidak dimasukkan ke desain.
5. Pilih template Studio modern, Judul tegas atau Elegan; warna hijau/emas, coral/krem atau navy/mint; serta ilustrasi jasa kreatif, kuliner, toko atau usaha umum.
6. Pilih **Poster** atau **Spanduk**, kemudian tentukan sendiri lebar, tinggi dan satuan. Ukuran keduanya disimpan terpisah; isi/gaya digunakan bersama dalam **satu set desain per proyek**.
7. Klik **Simpan desain**. Draf dengan teks belum lengkap boleh disimpan; desain tidak otomatis tersimpan sebelum tombol tersebut digunakan.
8. Periksa pratinjau, ejaan, harga, kontak dan keterbacaan. Centang konfirmasi pemeriksaan untuk mengaktifkan **Unduh PNG** dan **Unduh PDF vektor**.

Mengganti satuan **tidak** mengonversi angka otomatis. Contoh: untuk spanduk 3 x 1 meter, pilih `cm` dan isi lebar `300`, tinggi `100`. Angka ukuran awal adalah titik awal yang boleh diubah, bukan batas pilihan ukuran.

## Ukuran dan ekspor

| Pilihan | Perilaku |
| --- | --- |
| Piksel | Bilangan bulat 64-10.000 per sisi; luas maksimal 16.000.000 piksel. PNG memiliki dimensi tepat sesuai input yang valid |
| Sentimeter | 0,5-500 cm per sisi, maksimal dua desimal. PDF memiliki ukuran halaman tepat sesuai input |
| PNG dari cm | Dihitung dengan sasaran 150 piksel/inci, kemudian diperkecil secara proporsional bila perlu agar sisi maksimal 6.000 piksel dan luas maksimal 16 juta piksel. Ukuran PNG aktual dan peringatan ditampilkan sebelum ekspor |
| PDF dari piksel | Konversi 96 piksel per inci. Gunakan cm untuk menentukan ukuran cetak fisik |
| Pratinjau | Kanvas diperkecil mengikuti layar, bukan ukuran berkas ekspor |

PDF adalah satu halaman berisi teks/font tertanam dan bentuk vektor, bukan PNG yang diperbesar. Font Noto Sans lokal yang sudah tersedia digunakan pada pratinjau, PNG dan PDF. Tidak semua emoji/karakter Unicode didukung PDF; karakter yang tidak didukung ditolak dengan pesan, bukan diganti diam-diam. PNG memakai kemampuan font browser.

Desain memakai warna RGB. CMYK, bleed, crop marks, kualitas hasil cetak dan finishing perlu disepakati dengan percetakan. Ukuran sangat kecil atau sangat panjang tetap perlu diperiksa; jika teks tidak muat, ekspor/tata letak menampilkan error dan meminta teks diringkas. Tidak ada klaim siap cetak profesional tanpa pemeriksaan percetakan.

## Penyimpanan dan privasi

- Record `Analysis` v1.7.0 membaca v1.2.0-v1.6.0 dan menambahkan `promotion?: { updatedAt, input }`. SQLite tetap v4; tidak ada migrasi tabel baru.
- `input` menyimpan sumber ide nullable, teks publik, template/palet/ilustrasi, dan dua ukuran. Gambar/berkas ekspor tidak disimpan di database; desain dirender ulang dari input.
- Action `{ action: "promotion", revision, input }` menggunakan `POST /api/analyses/{id}`, otorisasi operator/owner, pengecekan status, revisi, batas audit dan body yang sudah ada. Retry tidak otomatis.
- Menyimpan desain tidak mengubah profil, hasil model, pilihan ide, rencana, attempts atau ledger biaya AI. Penyimpanan identik dengan revisi terkini tidak menambah revisi lagi.
- Nomor telepon/email pada kolom kontak memang untuk promosi publik sehingga tidak disamarkan seperti input analisis umum. Pola credential tetap disamarkan; teks `[RAHASIA]` harus diganti sebelum ekspor. Kontak tidak dikirim ke provider dan tidak ditulis ke log aplikasi.
- `GET /api/analyses/{id}/promotion?revision=N&kind=poster|banner` menghasilkan PDF privat dengan pemeriksaan akses/revisi, rate limit dan maksimal dua render PDF desain bersamaan. PNG dibuat di browser setelah mengecek snapshot terkini melalui API.
- Perubahan yang belum disimpan tidak boleh diekspor sebagai desain tersimpan. Reload/desain/proyek yang berubah menolak aksi atau ekspor usang.
- Menghapus **ide sumber** menghapus set desain yang terikat padanya. Desain dengan sumber profil (null) tetap ada saat ide dihapus. Menghapus **seluruh proyek** menghapus desain tersimpan juga.
- PNG/PDF yang sudah diunduh dan backup lama tidak dihapus otomatis. Restore backup lama dapat memulihkan proyek/desain; ledger OpenAI tidak dikurangi.

Katalog/portofolio, desain tempat, unggah foto/logo, editor drag-and-drop, dan AI pembuat gambar **belum tersedia**.

## Komponen terkait

- [Kontrak dan konversi ukuran](../src/features/promotions/promotion-contract.ts).
- [Tata letak dan ilustrasi bersama](../src/features/promotions/promotion-scene.ts).
- [Editor](../src/features/promotions/promotion-view.tsx), [pratinjau](../src/features/promotions/promotion-preview.tsx), dan [kanvas/PNG](../src/features/promotions/promotion-canvas.ts).
- [Renderer PDF](../src/server/promotions/promotion-pdf.ts) dan [endpoint PDF](../src/app/api/analyses/[id]/promotion/route.ts).
- [Penghapusan proyek/ide](tahap-8-riwayat-analisis.md).
