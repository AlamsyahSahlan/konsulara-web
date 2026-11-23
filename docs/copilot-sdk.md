# Copilot SDK untuk analisis bisnis

## Cakupan

SDK Node `@github/copilot-sdk` 1.0.22 (runtime bawaan 1.0.98) dipakai hanya oleh analisis bisnis, pembuatan rencana, dan Chat Agen Konsulara (`/api/consult`, lihat [alur-konsulara.md](alur-konsulara.md)). Pemrosesan baru hanya menyediakan **MOCK dan Copilot SDK**. Laporan/PDF memakai hasil tersimpan, tidak memanggil model. Agent, Tasks dan Workflows hanya menerima MOCK; kantor virtual tetap simulasi. Data provider lama tetap tersedia sebagai arsip, bukan pilihan pemrosesan.

Tidak perlu API key atau menyalin token GitHub ke konfigurasi/browser. SDK menggunakan login OAuth Copilot CLI pengguna OS yang menjalankan server. Pengguna tetap perlu paket/akses yang sesuai dan izin organisasi; login berhasil tidak membuktikan kuota tak terbatas atau nol biaya.

## Mengaktifkan setelah pemeriksaan pemasangan

1. Cadangkan data pribadi sebelum menjalankan versi baru. Jika server lama masih berjalan, gunakan Pengaturan untuk membuat backup. Jika server sudah berhenti, salin file `analyses.sqlite` beserta file journal terkait (bila ada) dari folder data privat ke lokasi cadangan sebelum menjalankan kembali. Migrasi v1/v2/v3 ke v4 dilakukan saat database dibuka; isi hasil lama tidak diubah menjadi Copilot.
2. Buka **PowerShell** modern. Jika CLI belum ada, jalankan `npm.cmd install -g @github/copilot`, lalu `copilot.cmd login`. Jangan mengirim API key, token, kode login atau URL callback melalui chat.
3. Pastikan akun/organisasi mengizinkan CLI, model yang dipilih, dan penggunaan kuota untuk aplikasi ini. Default aplikasi adalah `claude-haiku-5.5`; jika tidak tersedia pada akun, pilih ID model lain yang diizinkan secara eksplisit melalui `COPILOT_MODEL`. Pemasangan tidak otomatis membeli upgrade atau menambah kuota.
4. Setelah izin dan konsekuensi kuota/biaya dipahami, ubah/tambahkan nilai berikut pada `.env.local`. Jangan menimpa pengaturan/data lain dan jangan menggandakan nama variabel:

   ```dotenv
   AI_PROVIDER=copilot
   COPILOT_MODEL=claude-haiku-5.5
   COPILOT_USAGE_CONFIRMED=true
   ANALYSIS_STORAGE=sqlite-local
   ```

5. Simpan file. Di terminal **server aplikasi milik Anda**, tekan `Ctrl+C`, lalu:

   ```powershell
   Set-Location D:\kkp
   npm.cmd run dev
   ```

6. Jika menjalankan versi produksi dengan `npm run start`, jalankan `npm run build` setelah perubahan kode sebelum memulai server. Buka <http://localhost:3000/settings> dan pastikan model yang ditampilkan sesuai pilihan. Status **dikonfigurasi** hanya menyatakan konfigurasi siap, bukan validasi hasil AI/kuota. Membuka halaman ini tidak menjalankan model.
7. Untuk uji AI yang disetujui sendiri: buka Analisis Bisnis, pilih **Copilot SDK**, gunakan data usaha fiktif/non-sensitif, baca dan centang kedua persetujuan, lalu jalankan sekali. Aksi ini memakai jatah akun. Jangan ulangi otomatis jika gagal.
8. Tinjau hasil sebagai hipotesis, pilih ide, lalu konfirmasi lagi bila meminta rencana. Membuka arsip dan mengunduh PDF tidak menambah panggilan model.

Untuk kembali tanpa AI, pilih MOCK di form atau set `AI_PROVIDER=mock` dan restart. Mengubah konfigurasi tidak mengubah label atau sumber analisis lama. Arsip Gemini/OpenAI tidak dapat menjalankan plan/retry; gunakan **Buat analisis baru dari input ini** dengan MOCK/Copilot SDK dan persetujuan baru. Hasil lama tidak ditimpa. Variabel key/model/budget provider lama tidak lagi dipakai.

## Batas dan privasi

- Model mengikuti `COPILOT_MODEL` (default `claude-haiku-5.5`) dan dikunci selama satu percobaan, tanpa fallback ke model/provider lain. Nilai `auto` ditolak agar model dan konsekuensi kuota tidak berubah diam-diam. Daftar model dapat berubah dan berbeda menurut akun. Akun yang hanya mengizinkan pemilihan otomatis tidak didukung oleh jalur model eksplisit ini; jangan melewati pembatasan akun.
- Status konfigurasi, sesi SDK, audit dan metadata percobaan memakai ID model yang sama. Jika konfigurasi berubah setelah antrean dibuat, percobaan dihentikan sebelum prompt, bukan dialihkan. Retry atau pembuatan rencana dengan persetujuan baru menggunakan konfigurasi terbaru; metadata/hasil percobaan lama tetap utuh.
- Kuota/AI credits, tarif model dan pembelian tambahan ditentukan GitHub/organisasi. Aplikasi tidak menetapkan batas tagihan rupiah untuk Copilot dan tidak mengaktifkan pembelian tambahan; bukan pengendali tagihan organisasi.
- Maksimum aplikasi: 5 percobaan/menit dan satu runtime aktif per proses; input+instruksi+schema 64 KiB; output logis SDK 128 KiB (termasuk reasoning delta, yang tidak disimpan). Permintaan batas output 4096 token bukan batas biaya. Batas byte bukan pembatas ukuran jaringan internal SDK.
- Deadline lifecycle 30 detik termasuk startup. Abort membatalkan sesi dan menghentikan runtime; SDK timeout menunggu tidak dianggap otomatis membatalkan model. Slot ditahan sampai cleanup selesai. Biaya server yang telah terpakai tidak dijamin kembali saat dibatalkan.
- Tidak ada retry analisis atau fallback otomatis di aplikasi. Error hook meminta abort; SDK/runtime masih dapat menangani retry transport internal. Satu aksi tidak menjamin tepat satu unit kuota.
- SDK memakai native structured output. Batas numerik/panjang teks, `maxItems`, dan `minItems` di atas 1 dipindahkan dari schema transport ke deskripsi karena endpoint native tidak menerima semuanya. Struktur, field wajib, enum dan objek ketat tetap dikirim; respons selalu diperiksa lagi dengan schema Zod asli, termasuk seluruh batas nilai/jumlah/panjang serta aturan modal. Output yang melanggar tetap gagal, bukan diperbaiki atau dipotong diam-diam.
- Sesi baru memakai working/config directory sementara, bukan repository. Tools/MCP/skill/agen tambahan, discovery konfigurasi/instruksi, file hooks, host git, shared session store, remote session, memory, retrieval dan extension dimatikan. Daftar tools harus kosong sebelum prompt dikirim. Semua permintaan izin/tool ditolak.
- Child memakai allowlist variabel OS, bukan key Google/OpenAI/token GitHub/environment aplikasi. OAuth OS tetap diperlukan. Mode `empty` SDK 1.0.22 menonaktifkan keychain; adapter memakai mode autentikasi CLI reguler dengan kontrol sesi eksplisit.
- State sesi di direktori sementara dihapus setelah runtime berhenti. Operasi ini tidak menghapus login CLI. Aplikasi tidak menjalankan `session.delete` terhadap store CLI global; direktori konfigurasi sesi terisolasi dibersihkan langsung. Windows dapat membutuhkan retry cleanup saat handle file baru dilepas.
- Bila cleanup gagal, error dicatat tanpa pesan mentah provider dan Copilot diblokir sampai server direstart. Jangan deploy publik; aplikasi tetap single-user/loopback.
- Backup SQLite berisi data usaha/hasil dan harus disimpan privat. Jangan memasukkan kredensial atau data sensitif ke input. Kebijakan layanan/organisasi tetap berlaku untuk data yang dikirim.

## Pemeriksaan tanpa prompt

Tes biasa memalsukan SDK; tidak ada inference. Pemeriksaan metadata opsional menggunakan OAuth nyata, daftar model dan sesi kosong, **tanpa `send`/`sendAndWait`**:

```powershell
Set-Location D:\kkp
$env:RINTIS_COPILOT_CHECK='1'
$env:COPILOT_MODEL='claude-haiku-5.5'
npm.cmd run test -- copilot-runtime.test.ts --maxWorkers=1
Remove-Item Env:RINTIS_COPILOT_CHECK
Remove-Item Env:COPILOT_MODEL
```

Isi `COPILOT_MODEL` pada perintah sesuai konfigurasi yang ingin diuji. Tes ini memeriksa autentikasi, ketersediaan model, tools kosong dan cleanup. Tidak membaca/menampilkan token, tidak memproses profil usaha dan tidak membuktikan kuota atau kualitas AI. Uji analisis/rencana nyata harus memperoleh persetujuan terpisah.

## Uji nyata opsional dengan persetujuan

Tes berikut dinonaktifkan pada test suite biasa. Setiap eksekusi meminta **satu analisis nyata** melalui executor bisnis memakai data usaha fiktif, tanpa retry/rencana atau perubahan database pribadi. Eksekusi dapat memakai kuota akun; jalankan hanya setelah mendapat izin. Diagnostik error SDK disamarkan dan dibatasi panjangnya.

```powershell
Set-Location D:\kkp
$env:COPILOT_MODEL='claude-haiku-5.5'
$env:RINTIS_COPILOT_LIVE_CHECK='1'
npm.cmd run test -- copilot-live.test.ts --maxWorkers=1 --reporter=verbose
Remove-Item Env:RINTIS_COPILOT_LIVE_CHECK
Remove-Item Env:COPILOT_MODEL
```

Tes memeriksa bentuk hasil, jumlah ide, batas modal dan satu panggilan aplikasi. Lulus bukan bukti riset pasar, mutu semua rekomendasi atau sisa kuota; SDK dapat melakukan retry transport internal.

## Verifikasi perbaikan 20 Oktober 2026

- Pemeriksaan akun menemukan OAuth aktif, tetapi `gpt-5-mini` tidak tersedia. `claude-haiku-5.5` tersedia dan diizinkan; konfigurasi sekarang diteruskan konsisten ke status, sesi dan metadata percobaan.
- Dua permintaan uji yang disetujui mengungkap penolakan schema native (`maxItems` tidak didukung). Perbaikan memindahkan batas transport yang tidak didukung ke deskripsi tanpa melonggarkan validasi Zod hasil.
- Uji nyata terakhir melalui API produksi dengan data fiktif berhasil: tiga ide sesuai struktur tersimpan dalam sekitar 26 detik, memakai model yang dipilih, tanpa fallback atau retry otomatis. Percobaan gagal sebelumnya tetap utuh. Total permintaan uji: tiga, sesuai persetujuan; jumlah tagihan/kuota aktual tidak diverifikasi.
- Hasil ditampilkan pada browser desktop dan ponsel tanpa overflow horizontal. Ekspor PDF berhasil (`200 application/pdf`) tanpa mengubah hasil, revisi atau jumlah percobaan.
- Build, typecheck, lint dan tes regresi terkait lulus. Database pribadi tidak dipakai untuk uji AI dan riwayat yang sudah ada tidak berubah.
- Uji ini membuktikan satu alur analisis nyata, bukan akurasi riset pasar, jaminan semua input akan berhasil, atau uji pembuatan rencana nyata. Mode MOCK tetap default dan setiap pemrosesan Copilot berikutnya tetap memerlukan persetujuan.

### Catatan pemasangan awal (historis)

Hasil berikut dicatat sebelum pilihan provider disederhanakan menjadi MOCK/Copilot SDK. Referensi tes provider lama di sini bukan petunjuk untuk mengaktifkannya kembali.

- 228 tes terkait dalam 22 file lulus: provider Copilot tiruan, consent create/plan/retry, deadline 30 detik, batas byte, abort/cleanup, idempotensi, migrasi v1/v2/v3 ke v4, Gemini v1.3.0 beserta arsip, backup/restore, ledger OpenAI, UI dan PDF. Regresi provider lama tetap lulus.
- Satu pemeriksaan SDK nyata **metadata-only** lulus: OAuth terdeteksi, model tetap tersedia, daftar tools kosong, runtime/folder uji dibersihkan. Jumlah pesan AI yang dikirim oleh pemeriksaan ini: **0**.
- TypeScript, ESLint dan build produksi lulus. Build memakai MOCK dan folder data uji, bukan database pribadi.
- Browser 1440 px dan 390 px: default MOCK, Copilot belum aktif tidak dapat disubmit, consent tidak tercentang, pemberitahuan kuota/organisasi terlihat dan tidak ada overflow horizontal pada form/pengaturan yang diperiksa.
- Alur produksi MOCK melalui form, pilih ide, konfirmasi rencana, laporan/PDF HTTP 200 (`application/pdf`, header `%PDF-`) dan backup berhasil. PDF tidak mengubah revisi/attempts. Restart proses nyata mempertahankan SQLite v4, revisi 7, dua attempts, satu rencana dan satu backup pada data uji terpisah.
- Hasil analisis/rencana dari model Copilot nyata, kelayakan rekomendasi serta kuota/tagihan organisasi **belum diverifikasi**. Pemeriksaan metadata tidak menggantikannya.

## Perbaikan 21 Oktober 2026: analisis Copilot gagal `PROVIDER_UNAVAILABLE`

- **Gejala:** analisis Copilot gagal dalam sekitar 3 detik dengan pesan generik "Copilot gagal memproses permintaan".
- **Penyebab (dibuktikan lewat panggilan langsung):** analisis meminta setiap ide memuat `blueprint` dan `marketing`. Schema keluaran terstruktur menjadi terlalu besar dan model Claude menolak dengan `400 The compiled grammar is too large`. Dengan salah satunya saja schema diterima; keduanya bersama ditolak oleh semua model Claude yang diuji. Model GPT menerima schema tetapi menghasilkan 20-25 KB JSON dan butuh 66 detik atau lebih, melewati batas 30 detik dan batas 4096 token.
- **Mengapa tidak terlihat:** pesan SDK generik, sedangkan alasan sebenarnya hanya ada di hook `onErrorOccurred` dan tidak dicatat.
- **Perbaikan:** model hanya diminta menghasilkan ide inti (`copilotOpportunityResultSchema`, tanpa `blueprint` dan `marketing`; keduanya tetap opsional pada data tersimpan dan mode MOCK tetap memuatnya). Schema transport mewajibkan semua properti agar kompatibel dengan model GPT. Alasan dari penyedia kini dicatat dengan kode `COPILOT_PROVIDER_ERROR` (tanpa prompt atau data pengguna) dan galat grammar dijelaskan jelas.
- **Verifikasi:** satu analisis nyata dengan data fiktif lewat kode aplikasi, model `claude-haiku-5.5`, selesai dalam sekitar 21 detik dan lolos validasi schema. Ini bukan bukti kualitas rekomendasi.
- **Akibat:** hasil analisis Copilot belum memuat blueprint dan marketing. Untuk memuatnya perlu langkah terpisah, misalnya panggilan kedua per ide.

## Pemecahan masalah

| Gejala | Tindakan |
| --- | --- |
| Copilot belum aktif | Periksa provider/konfirmasi di `.env.local`, simpan lalu restart server yang benar |
| CLI belum login | Jalankan `copilot.cmd login` dengan pengguna Windows yang sama dengan server |
| Model tidak tersedia | Login bisa berhasil meskipun ID model tidak ada. Pilih model yang tersedia melalui `COPILOT_MODEL`, restart server, lalu berikan persetujuan retry baru. Jika jatah percobaan aplikasi habis, salin input ke analisis baru; jangan menghapus jejak kegagalan |
| Model dinonaktifkan | Minta administrator memeriksa kebijakan model/CLI; jangan melewati pembatasan akun |
| Model antrean berbeda dengan konfigurasi | Tidak ada prompt dikirim. Muat ulang dan konfirmasi percobaan baru; model percobaan lama tetap dicatat |
| Schema keluaran terstruktur ditolak | Periksa kompatibilitas schema transport, bukan mengubah profil usaha. Native structured output dapat menolak batas JSON Schema seperti `maxItems`; validasi penuh tetap harus dilakukan di aplikasi |
| Kuota/rate limit | Periksa pemakaian/kebijakan organisasi; tunggu reset bila sesuai, jangan aktifkan pembelian tanpa izin |
| Deadline atau output tidak valid | Analisis tetap gagal, tanpa MOCK sukses. Periksa input dan lakukan retry hanya dengan persetujuan baru |
| Arsip provider lama tidak dapat membuat/retry rencana | Sumber arsip tidak diubah. Baca/ekspor hasil, atau salin input ke analisis baru dengan MOCK/Copilot SDK dan persetujuan baru |
| Cleanup gagal | Hentikan server milik Anda dan jalankan ulang; jangan menghapus direktori atau mematikan proses orang lain |

## Sumber resmi

- [Copilot SDK](https://github.com/github/copilot-sdk)
- [Pemasangan Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli)
- [Autentikasi Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli)
- [Model dan harga Copilot](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)
- [Batas dan transformasi schema native structured output](https://platform.claude.com/docs/en/build-with-claude/structured-outputs#how-sdk-transformation-works)
