# Tahap 4 — Registry dan Konfigurasi Agent MVP

Lingkup: registry, konfigurasi read-only berversi, schema input/output, halaman Agents/detail, executor mock server, timeout, error handling, dan riwayat percobaan tab. **Tidak ada model AI nyata atau integrasi provider eksternal.**

## Agent yang tersedia

| ID / URL | Tugas | Input | Output |
| --- | --- | --- | --- |
| `customer-support` / `/agents/customer-support` | Klasifikasi pesan dan draf respons | `message`, `businessContext` | `category`, `draft`, `needsHumanReview: true`, `limitations` |
| `data-analyst` / `/agents/data-analyst` | Statistik deskriptif tabel kecil | `question`, `numericColumns`, `rows` | `rowCount`, `statistics` (column/count/sum/min/max/mean), `summary`, `limitations` |
| `report-generator` / `/agents/report-generator` | Menata hasil sebelumnya menjadi laporan | `title`, `sources[]` dengan `sourceId`, `agentName`, `content` | `title`, `sections[]` dengan heading/sourceId/content, `limitations` |

Ketiganya memakai versi `1.0.0`, status `mock_ready`, timeout 5.000 ms, tanpa retry otomatis. Status konfigurasi berbeda dari status percobaan (`running`, `succeeded`, `failed`). `disabled` didukung oleh runner dan UI.

Enam agen kantor lama tetap ada dan tidak dipetakan secara diam-diam ke tiga agent baru. Status kantor/dashboard dan tugas di `/tasks` tetap berasal dari simulasi Tahap 3.

## Pemisahan tanggung jawab

| File | Tanggung jawab |
| --- | --- |
| `src/features/agent-registry/catalog.ts` | Metadata publik, kemampuan, instruksi, batasan, versi, status, timeout, kebijakan error |
| `src/features/agent-registry/registry.ts` | Registry gabungan konfigurasi + schema Zod + contoh input; tidak menjalankan provider |
| `src/features/agent-registry/run-contract.ts` | Kontrak response, kode error, batas body dan riwayat |
| `src/server/agents/provider.ts` | Kontrak executor server-only; saat ini hanya mode mock |
| `src/server/agents/mock-provider.ts` | Implementasi mock deterministik, tanpa jaringan eksternal atau API key |
| `src/server/agents/runner.ts` | Validasi input/output, penolakan agent nonaktif, timeout, abort, hasil dan logging metadata |
| `src/app/api/agents/[id]/runs/route.ts` | POST JSON dengan batas body 32 KiB, status HTTP dan no-store |
| `src/features/agent-registry/activity-provider.tsx` | Fetch, validasi response, running/error/result, maksimal 20 percobaan di memori tab |
| `registry-directory.tsx`, `registry-profile.tsx`, `activity-list.tsx` | Direktori, detail konfigurasi/schema, contoh input, hasil mock, dan riwayat |

API key tidak menjadi bagian konfigurasi publik. Tidak ada endpoint untuk memilih provider, menaikkan timeout, mengubah versi, atau memasukkan kredensial dari frontend.

Instruksi/batasan dapat dilihat pengguna karena bukan rahasia. Mock menjalankan algoritma terbatas, bukan menafsirkan instruksi melalui LLM. Provider nyata kelak wajib diimplementasikan hanya di server dengan kontrol akses, pembatasan penggunaan dan audit yang sesuai.

## Validasi dan perilaku mock

- Semua root input/output adalah object ketat; field tambahan ditolak.
- Customer Support: pesan 1–4.000 karakter, konteks 1–2.000 karakter. Kategori memakai kata kunci bahasa Indonesia, bukan klasifikasi semantik. Draf tidak dikirim dan tidak menjanjikan penyelesaian.
- Data Analyst: 1–100 baris, 1–10 kolom numerik unik, maksimal 20 field per baris. Kolom numerik wajib ada di setiap baris, berupa angka finite, bukan string/null; nilai absolut maksimal 1 triliun. Tidak ada pengisian nilai kosong otomatis. Statistik memakai number JavaScript, bukan aritmetika akuntansi desimal.
- Report Generator: 1–10 sumber, ID sumber unik, maksimal 3.000 karakter isi per sumber. Teks dipertahankan dan dirender sebagai teks, bukan HTML. Pengguna menyalin hasil sebelumnya ke `sources`; belum ada workflow antar-agent atau verifikasi ID terhadap database.
- Batas request 32 KiB dihitung dari byte stream, bukan hanya header Content-Length. Batas total ini berlaku walaupun setiap field secara individual masih valid.
- JSON Schema terlihat di detail. Refinement lintas-field (kelengkapan kolom numerik dan ID unik) diperiksa Zod di server walaupun tidak seluruhnya terwakili JSON Schema.
- Deadline 5 detik berlaku pada pemanggilan executor setelah input tervalidasi; timer dibersihkan setelah selesai. AbortSignal diteruskan ke executor; adapter masa depan wajib menghormatinya. Promise timeout tidak dapat menghentikan kode sinkron yang memblokir event loop, sehingga mock dibatasi ukuran data.
- Frontend membatasi waktu menunggu response hingga timeout konfigurasi + 2 detik untuk overhead jaringan. Tidak ada retry otomatis yang dapat menggandakan tugas.
- Input/output tidak ditulis ke log aplikasi. Log hanya memuat nama event, run ID, agent ID, versi (untuk sukses), dan kode kegagalan. Exception internal dan output invalid tidak dipantulkan ke pengguna.

## Kontrak API

`POST /api/agents/{id}/runs`, `Content-Type: application/json`. Body adalah input agent langsung (tanpa wrapper `input`).

Contoh body Customer Support:

```json
{
  "message": "Pesanan kaos saya belum sampai. Tolong bantu periksa.",
  "businessContext": "Toko kaos online. Operator memeriksa pesanan secara manual."
}
```

Response sukses:

```json
{
  "runId": "UUID",
  "agentId": "customer-support",
  "configVersion": "1.0.0",
  "mode": "mock",
  "startedAt": "ISO-8601 UTC",
  "durationMs": 2,
  "status": "succeeded",
  "output": {
    "category": "keluhan",
    "draft": "DRAF MOCK ...",
    "needsHumanReview": true,
    "limitations": ["..."]
  }
}
```

ID/waktu/durasi di atas ilustrasi, bukan nilai tetap. Header `x-correlation-id` sama dengan run ID, dan `Cache-Control: no-store`.

Response gagal memiliki metadata yang sama, `status: "failed"`, dan `error: { code, message, issues? }`, tanpa output. Agent tidak dikenal memiliki `configVersion: null`.

| HTTP | Kode | Arti |
| --- | --- | --- |
| 400 | `INVALID_JSON` | JSON/UTF-8 tidak valid |
| 404 | `AGENT_NOT_FOUND` | Tidak ada di registry MVP |
| 409 | `AGENT_DISABLED` | Konfigurasi nonaktif |
| 413 | `PAYLOAD_TOO_LARGE` | Body melebihi 32 KiB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Bukan application/json |
| 422 | `INVALID_INPUT` | Input tidak sesuai schema; ada path field |
| 504 | `TIMEOUT` | Executor melewati deadline |
| 408 | `CANCELLED` | Request dibatalkan |
| 502 | `INVALID_OUTPUT` | Output executor ditolak schema |
| 500 | `EXECUTION_FAILED` | Kegagalan internal dengan pesan publik aman |

## Cara memeriksa

1. Jalankan server sesuai README, buka `/agents`. Tiga kartu MVP berada di atas enam agen simulasi.
2. Buka setiap kartu melalui tombol Detail. Periksa role, kemampuan, status, versi, timeout, instruksi/batasan, serta buka Input schema / Output schema.
3. Klik **Jalankan mock** dengan contoh input. Periksa hasil JSON, label MOCK, run ID, durasi, dan aktivitas.
4. Customer Support: ganti pesan menjadi `"Barang rusak"` untuk kategori keluhan. Ubah input menjadi `{}` untuk error schema; isi `{` untuk error JSON lokal.
5. Data Analyst: gunakan satu kolom berisi `-4`, `0`, `10`. Jumlah harus 6, rata-rata 2, minimum -4, maksimum 10. Ubah satu angka menjadi string untuk memastikan penolakan.
6. Report Generator: salin teks hasil sebelumnya ke `sources[].content`. Output harus mempertahankan sourceId dan isi. Kosongkan sources untuk error.
7. Setelah menjalankan, kembali ke direktori. Aktivitas tetap ada di tab yang sama. Reload menghapus aktivitas karena belum ada database.
8. Buka enam profil lama, dashboard dan kantor. ID agen acak baru harus tetap menghasilkan HTTP 404, bukan soft 404.

Jalankan semua pemeriksaan dengan `cmd /c "npm run check"`. Tes fokus:

```powershell
npm.cmd run test -- tests\unit\agent-registry.test.ts tests\unit\agent-runner.test.ts tests\unit\agent-route.test.ts tests\unit\agent-registry-ui.test.tsx tests\unit\proxy.test.ts
```

Tes mencakup schema dan batas data, konfigurasi nonaktif, statistik eksak, klasifikasi mock, sumber laporan, error output/provider, timeout tepat 5.000 ms, abort, redaksi log, HTTP, UI loading/hasil/error, riwayat 20 item, dan kompatibilitas proxy sembilan profil.

## Hasil verifikasi 16 Oktober 2026

| Pemeriksaan | Hasil / bukti |
| --- | --- |
| ESLint | `npm run lint`: lulus, exit 0 |
| TypeScript | `npm run typecheck`: lulus, exit 0 |
| Seluruh tes | `npm run test -- --maxWorkers=2`: **260 tes / 22 berkas lulus** |
| Build produksi | `npm run build`: lulus, exit 0; route detail lama/baru dan API terbangun |
| HTTP | Direktori, sembilan profil valid, dashboard, office dan health: 200; ID tidak dikenal/malformed: 404 |
| Customer Support di browser | Contoh pesan menghasilkan kategori keluhan dan draf berlabel MOCK dengan tinjauan manusia wajib |
| Data Analyst di browser | Nilai -4, 0, 10 menghasilkan count 3, sum 6, min -4, max 10, mean 2 |
| Report Generator di browser | Contoh menghasilkan section dengan sourceId dan isi sumber tetap utuh, disertai batasan mock |
| Error dan pemulihan | `{}` ditolak HTTP 422 dengan pesan field bahasa Indonesia; `{` ditolak sebelum fetch; hasil sukses lama disembunyikan saat JSON invalid; contoh valid dapat dijalankan kembali |
| Riwayat | Percobaan sukses/gagal terlihat, bertahan saat navigasi client dan hilang setelah reload |
| Responsivitas | Direktori dan detail dengan schema terbuka diuji pada viewport 375, 768, 1280 px; scrollWidth tidak melebihi clientWidth; tampilan direktori juga ditinjau lewat screenshot |
| Regresi navigasi | Profil MVP ke profil Manager lama, kantor dengan canvas 1280 x 900, dashboard, dan kembali ke Agents; tidak ada pageerror pada alur ini |
| Aksesibilitas form | ID label/input/deskripsi unik memakai useId agar halaman yang disimpan Next tidak menduplikasi ID; dilindungi tes UI |

Percobaan awal `npm run check` berhenti pada tujuh timeout tes UI saat paralelisme default. Lint dan TypeScript saat itu lulus. Seluruh pemeriksaan kemudian dijalankan ulang dengan maksimal dua worker dan berhasil seperti tabel di atas; timeout dan assertion tes tidak dilonggarkan. Ini bukan klaim bahwa perintah awal berhasil.

Browser memakai build produksi lokal. HTTP 422 sengaja dipicu pada pengujian negatif; pesan resource error untuk request tersebut memang diharapkan. Peringatan dependency THREE.Clock pada kantor sudah ada sebelumnya. Pengujian ini tidak menggantikan pengujian perangkat fisik/lintas browser, uji beban, atau audit keamanan produksi.

## Batas kesiapan

- Konfigurasi dikelola di kode dan read-only di UI, bukan editor konfigurasi live.
- Riwayat hanya milik tab, bukan audit log permanen atau daftar pekerjaan lintas pengguna.
- API belum memiliki autentikasi/rate limit. Gunakan lokal dengan data contoh; jangan aktifkan provider berbayar atau memublikasikan endpoint ini sebagai layanan produksi sebelum kontrol tersebut dibuat.
- Belum ada model AI nyata, database, job queue, orkestrasi, integrasi email, ekspor PDF, maupun tiga avatar MVP baru.
- Halaman `/reports` tetap placeholder; hasil Report Generator ditampilkan di detail agent. Ini tidak mengklaim modul laporan persisten selesai.
