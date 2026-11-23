# Arsip Tahap 10 - kompatibilitas provider lama

Sejak 20 Oktober 2026, pemrosesan baru hanya memakai **MOCK dan Copilot SDK**, tanpa API key. Adapter OpenAI, pilihan berbayar di form, status anggaran aktif dan konfigurasi key/model OpenAI sudah dihapus. Panduan aktivasi lama tidak berlaku.

## Konfigurasi saat ini

- `AI_PROVIDER` hanya menerima `mock` atau `copilot`. Nilai lainnya menghasilkan error konfigurasi, tanpa fallback.
- MOCK tidak menghubungi model atau membutuhkan login.
- Copilot SDK memakai login OAuth lokal melalui `copilot.cmd login`, model eksplisit dari `COPILOT_MODEL` (default `claude-haiku-5.5`), konfirmasi izin/kuota server dan persetujuan per percobaan. Model harus tersedia pada akun dan tidak diganti otomatis. Ikuti [panduan Copilot SDK](copilot-sdk.md).
- Variabel API key, model dan anggaran provider lama tidak dibaca atau diteruskan ke SDK. File konfigurasi privat pengguna tidak ditimpa.

## Riwayat dan ledger

SQLite tetap v4; record bisnis v1.2.0-v1.7.0 tetap dibaca sesuai sumbernya. Hasil OpenAI/Gemini lama tidak diganti label, dihapus, atau diproses ulang otomatis. Arsip, laporan/PDF, rincian biaya, desain promosi, penghapusan dan backup tetap memakai kontrol akses/revisi yang sama.

Analisis baru dengan mode lama ditolak `422 INVALID_INPUT`. Plan/retry arsip ditolak `409 ANALYSIS_MODE_RETIRED` sebelum revisi, audit, attempts atau model berubah. Menyalin input ke analisis baru tidak menyalin persetujuan.

Tabel `ai_calls`, metadata harga/model historis dan reservasi lama dipertahankan untuk kompatibilitas backup. Restore tidak mengurangi catatan yang sudah ada. Ini **bukan anggaran untuk Copilot**; kuota/AI credits dan biaya Copilot mengikuti akun GitHub/organisasi. Tidak ada reservasi OpenAI baru dari jalur pemrosesan aplikasi.

Agent, Tasks, Workflows dan kantor virtual tetap demo, bukan jalur alternatif untuk memanggil provider lama.
