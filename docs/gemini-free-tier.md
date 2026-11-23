# Arsip Gemini - provider tidak lagi digunakan

Sejak penyederhanaan 20 Oktober 2026, Rintis AI hanya memakai **MOCK dan Copilot SDK**. Adapter Gemini, pilihan form, pengaturan key/Free Tier, dan jalur transportnya sudah dihapus. Dokumen ini menggantikan petunjuk aktivasi lama.

## Beralih tanpa kehilangan data

1. Pertahankan database dan backup. Tidak ada migrasi atau penghapusan riwayat untuk perubahan ini.
2. Bila konfigurasi masih memakai `AI_PROVIDER=gemini`, ubah ke `mock`, atau ikuti [panduan Copilot SDK](copilot-sdk.md) untuk login CLI dan izin kuota. Nilai provider yang tidak didukung ditolak, bukan diubah menjadi MOCK diam-diam.
3. Tidak perlu API key. Variabel key/model/Free Tier lama tidak dibaca oleh konfigurasi aktif; jangan membagikan nilai yang mungkin masih tersimpan di file privat.
4. Analisis Gemini lama tetap berlabel GEMINI dan mempertahankan model, hasil, arsip rencana, rincian biaya, desain serta laporan/PDF.
5. Plan/retry arsip ditolak dengan `ANALYSIS_MODE_RETIRED`. Gunakan **Buat analisis baru dari input ini**, pilih MOCK/Copilot SDK, lalu berikan persetujuan baru.

SQLite v4 tetap menerima mode historis tersebut untuk membaca dan memulihkan data. Pemilihan arsip, perhitungan biaya, ekspor dan backup tidak memanggil provider. Tidak ada konversi hasil Gemini menjadi hasil Copilot.
