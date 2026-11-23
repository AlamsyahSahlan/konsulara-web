# Spesifikasi Produk Konsulara

Dokumen ini menjelaskan tujuan produk dan membedakan dengan jelas antara fitur yang **sudah diimplementasikan**, fitur yang **berupa simulasi**, dan fitur yang **baru direncanakan**.

> **Pembaruan arah produk:** produk berganti nama dari Rintis AI (sebelumnya OVIS AI) menjadi **Konsulara** (sempat bernama Sinara) dan diarahkan menjadi platform konsultasi bisnis bergaya Alodokter: cek masalah, chat agen, cari konsultan, janji, artikel, dan portal konsultan. Alur dan pemetaannya ada di [alur-konsulara.md](alur-konsulara.md). Bagian di bawah merupakan spesifikasi sebelum pivot dan tetap berlaku untuk fitur Ruang Kerja (analisis bisnis, laporan, promosi, kantor virtual).

## 1. Tujuan

Rintis AI (sebelumnya OVIS AI) ditujukan untuk membantu orang yang baru memulai bisnis menemukan peluang usaha dan menimbang saran berdasarkan modal, kebutuhan pasar, serta kondisi bisnisnya. Arah produknya adalah membantu usaha berkembang dan memahami risiko, bukan menjamin keuntungan atau menghilangkan kemungkinan rugi.

Pada tahap saat ini, kantor 3D, registry agent, Task Management dan orkestrasi workflow tetap menyediakan simulasi/demo. Analisis bisnis memiliki form, hasil, ide pilihan, rencana dan riwayat SQLite lokal. Pemrosesan baru hanya memakai **MOCK** (default, template tanpa model) atau **Copilot SDK**. Tidak ada API key yang diperlukan. Riset pasar dan kualitas rekomendasi nyata belum diverifikasi.

Copilot SDK memakai login CLI lokal, tanpa menyalin token ke form/konfigurasi. Pengguna harus diizinkan memakai akun/kuota organisasi dan menyetujui pengiriman data setiap percobaan. Kuota/AI credits dan biaya mengikuti GitHub, bukan anggaran rupiah aplikasi. Sesi analisis tidak memiliki alat, akses repository atau terminal. Arsip provider lama tetap dapat dibaca/diekspor, tetapi plan/retry ditolak; salin input ke analisis baru bila ingin memproses lagi.

Nama Rintis menekankan langkah awal dan arah usaha. Tagline: **Temukan peluang. Rintis dengan arah.** Logo monogram R bertunas menggunakan hijau hutan, krem dan aksen emas. Logo dibuat untuk proyek ini; ketersediaan nama merek/domain belum diperiksa.

## 2. Pengguna

- Calon pengusaha yang ingin mengevaluasi ide usaha sesuai modal dan sumber dayanya.
- Pemilik UMKM yang ingin memahami kebutuhan pasar, kondisi usaha dan risiko sebelum mengambil langkah berikutnya.
- Pengembang/operator yang menguji fondasi agent dan task sebelum kemampuan pendamping bisnis nyata dibangun.

## 3. Status Fitur

Status yang dipakai: **Terimplementasi** (berfungsi dan diverifikasi), **Simulasi** (perilaku kantor dibuat di browser), **Mock** (executor deterministik server tanpa model AI), **Direncanakan** (belum ada kode fungsional).

| Area | Fitur | Status | Catatan |
| --- | --- | --- | --- |
| Fondasi | Tujuh menu utama yang sama di sidebar desktop dan panel kiri mobile | Terimplementasi | Dashboard, Analisis Bisnis, Riwayat Analisis, Laporan, Desain Promosi, Kantor Virtual dan Pengaturan; halaman lainnya tetap ada. Karakter/kantor 3D tetap imersif |
| Fondasi | Validasi environment di server | Terimplementasi | Nilai rahasia tidak ditampilkan |
| Fondasi | Logging terstruktur dengan redaksi rahasia | Terimplementasi | |
| Fondasi | `GET /api/health` | Terimplementasi | Mengembalikan status 200 |
| Fondasi | Halaman 404 dan error | Terimplementasi | `not-found.tsx`, `error.tsx`, `global-error.tsx` |
| Dashboard | Ringkasan agen, tugas, dan aktivitas | Simulasi | Diberi label DEMO dan banner simulasi |
| Dashboard | Ringkasan analisis bisnis backend | Terimplementasi | Hitungan SQLite/memori, MOCK/Copilot SDK, serta jumlah arsip provider lama bila ada; terpisah dari simulasi kantor |
| Virtual Office | Kantor 3D, kamera, WASD, pilih agen dengan tombol E | Simulasi | Data agen dari `definitions.ts` dan simulasi lokal |
| Agents | Direktori dengan pencarian dan filter status | Simulasi | Label "SIMULASI" di halaman |
| Agents | Profil agen `/agents/[id]` | Simulasi | ID tidak valid ditolak dengan HTTP 404 sebelum render; profil memiliki dialog batas kewenangan |
| Agents MVP | Registry Customer Support, Data Analyst, Report Generator | Terimplementasi | Konfigurasi read-only v1.0.0, schema input/output, instruksi, batasan, status, timeout, error handling |
| Agents MVP | Uji eksekusi dan hasil di detail agent | Mock | Executor server deterministik, bukan LLM; lihat [Tahap 4](tahap-4-agent-registry.md) |
| Agents MVP | Riwayat percobaan | Terimplementasi | Maksimal 20 percobaan di memori tab, bukan audit log permanen |
| Tasks | Create/edit, template, validasi, list/search/filter/sort, detail, review, retry/cancel dan audit | Mock | Memori server demo; scope sesi/owner/workspace dan role diperiksa server, lihat [Tahap 5](tahap-5-task-management.md) |
| Tasks simulasi | Mulai, jeda, dan lanjutkan tugas kantor lama | Simulasi | `/tasks/simulation`, terpisah dari task milik sesi |
| Workflows | Dependency, masking, checkpoint, retry terbatas, cancel, detail dan review manusia | Terimplementasi | Engine nyata, agent MOCK; output/audit memori server, lihat [Tahap 6](tahap-6-workflow-orchestration.md) |
| Histori | Riwayat/filter/sort/pagination, salin profil, ide pilihan, rencana dan arsip | Terimplementasi | SQLite lokal; setiap hasil berlabel MOCK/Copilot/Gemini/OpenAI, model/policy baru dicatat per percobaan |
| Histori | Hapus satu ide atau seluruh proyek dengan konfirmasi | Terimplementasi | Hapus proyek mencakup profil/hasil/rencana/biaya/desain; hapus ide hanya mencakup ide dan dependensinya. Proyek lain, ledger, backup/PDF/PNG lama tidak ikut dihapus |
| Laporan | Analisis selesai, pratinjau/arsip, unduh PDF A4 dan cetak | Terimplementasi | Snapshot tersimpan; mode tetap jujur, tanpa panggilan AI. PPT belum tersedia. Lihat [Tahap 11](tahap-11-laporan-pdf.md) |
| Laporan | Biaya bahan/per unit, omzet/pengeluaran/laba operasional, skenario dan titik impas | Terimplementasi | Harga/target dari pengguna; tidak diisi otomatis. Dapat melengkapi analisis lama tanpa mengulang AI. Tabel yang sama masuk PDF; isian belum lengkap tidak menghasilkan laba rekaan |
| Laporan | Alasan lokasi, pengamatan pesaing dan rencana uji pelanggan | Terimplementasi | Hipotesis AI dipisahkan dari catatan pengguna; bukan riset lokasi otomatis atau bukti kelayakan |
| Promosi | Poster/spanduk proyek dengan template, ilustrasi, ukuran khusus dan ekspor | Terimplementasi | Teks/gaya editable, lebar/tinggi px atau cm ditentukan pengguna, PNG dan PDF vektor; tanpa AI gambar atau upload. Lihat [Desain Promosi](desain-promosi.md) |
| Promosi | Katalog/portofolio, desain tempat dan AI pembuat gambar | Direncanakan | Belum dibuat; laporan biaya tetap materi internal pemilik usaha |
| Pengaturan | Status SQLite, backup/pemulihan, MOCK dan konfigurasi Copilot SDK | Terimplementasi | Tanpa API key; petunjuk login CLI dan izin/kuota akun. Tidak memanggil model saat halaman dibuka |
| Multi-agent | Customer Support -> Data Analyst -> Report Generator | Mock | Pemetaan kategori menjadi agregat numerik, laporan perlu persetujuan; AI nyata belum ada |
| Data | Database PostgreSQL dan migrasi | Direncanakan | Belum ada |
| Data pribadi lokal | SQLite, migrasi, revisi, deduplikasi dan pemulihan proses terputus | Terimplementasi | Satu pengguna/satu server lokal; bukan queue durable multi-worker |
| Keamanan | Isolasi dan otorisasi task sesi demo | Terimplementasi | Operator/viewer dibatasi owner/workspace; bukan identitas akun |
| Keamanan | Login akun dan membership workspace produksi | Direncanakan | Belum ada |
| Infrastruktur | Job processing untuk tugas panjang | Direncanakan | Belum ada |
| AI | Copilot SDK untuk analisis/rencana, OAuth lokal tanpa API key, consent akun/kuota | Sebagian | Satu-satunya mode AI nyata; kualitas hasil dan kuota/tagihan belum diverifikasi. MOCK tetap default. Lihat [Copilot SDK](copilot-sdk.md) |
| Backend | API steps/outputs/review/status, validasi response, rate/size/time limits | Terimplementasi | Batas satu proses; file ditolak, belum otorisasi produksi |

Sumber kebenaran status di kode: `src/features/status/feature-status.ts`.

## 4. Batasan Produk Saat Ini

- Kantor/dashboard/tugas Tahap 3 tetap simulasi. Tiga agent MVP Tahap 4 memproses input melalui mock server deterministik, tanpa model AI nyata.
- Analisis memakai SQLite lokal persisten pada Tahap 9. Simulasi kantor/riwayat agent langsung kembali ke kondisi awal saat reload; task Tahap 5 dan workflow Tahap 6 tetap hilang saat restart/kedaluwarsa. Mode analisis memori tersedia secara eksplisit.
- Tidak ada autentikasi akun. Sesi demo task/workflow menggunakan cookie HttpOnly dan pemeriksaan role/owner/workspace di server. Masking workflow hanya rule-based, bukan deteksi seluruh data pribadi.

## 5. Di Luar Lingkup Tahap 0–3

Daftar berikut adalah batas Tahap 0–3, bukan status terbaru. Orkestrasi mock dan halaman Workflows kemudian diimplementasikan pada Tahap 6.

- Eksekusi AI nyata, integrasi provider, dan orkestrasi multi-agent.
- Database, migrasi, dan autentikasi.
- Implementasi halaman Workflows, Histori, Laporan, dan Pengaturan secara fungsional.

## 6. Kewenangan Agen — Baseline Prototipe

Semua enam agen mengikuti batas yang sama, termasuk OVIS Manager. Aturan ini dipilih sebagai baseline konservatif untuk penyelesaian Tahap 1–3, bukan izin menjalankan agen nyata.

| Tindakan | Batas saat ini |
| --- | --- |
| Memperbarui status, progres, posisi avatar, dan aktivitas | Hanya state simulasi dalam memori browser |
| Membaca/menulis file atau database pengguna | Tidak tersedia |
| Memanggil provider AI, browsing, email, atau publikasi eksternal | Tidak tersedia |
| Menghapus data, transaksi, pembayaran, dan menjalankan perintah sistem | Tidak tersedia |
| Menaikkan kewenangan atau memberi izin kepada agen lain | Tidak tersedia |

Teks yang sama ditampilkan dari `src/features/agents/authority.ts` di dialog profil. Tidak ada executor AI yang dapat mengabaikan aturan karena executor tersebut belum dibuat. Ini **bukan pengganti** kontrol keamanan server.

Sebelum integrasi nyata, rancangan wajib mencakup autentikasi, otorisasi server dengan izin minimum, daftar alat yang diizinkan, batas biaya/waktu, audit log, dan persetujuan eksplisit pengguna untuk perubahan data, pengiriman/publikasi, transaksi, atau penghapusan. Pelaksanaan kontrol tersebut berada di tahap lanjutan.

## 7. Lingkup Tahap 4 yang Disepakati

Registry dan konfigurasi tiga agent MVP mengikuti permintaan implementasi pengguna, bukan usulan sebelumnya tentang form usaha atau laporan promosi. Tiga agent dapat dikonfigurasi/ditinjau di kode dan diuji dengan mock melalui detail. Tidak ada perubahan pada enam peran kantor; keduanya terpisah. Detail kontrak, batasan, dan cara uji ada di [tahap-4-agent-registry.md](tahap-4-agent-registry.md).
