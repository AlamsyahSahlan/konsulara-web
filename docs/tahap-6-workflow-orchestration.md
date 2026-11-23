# Tahap 6 - Workflow Orchestration Rintis AI

> Dokumen ini mencatat baseline MOCK Tahap 6. [Tahap 7](tahap-7-backend-api-ai.md) menambahkan API steps/outputs/review, validasi response dan rate limit. Setelah penyederhanaan 20 Oktober 2026, form dan API workflow hanya menerima MOCK; penyimpanan tetap memori. Copilot SDK hanya tersedia untuk analisis bisnis/rencana.

## Lingkup

Engine workflow menjalankan dependency, mengubah output menjadi input step berikutnya, menyimpan checkpoint, dan berhenti pada kegagalan. Ini bukan animasi progress. Agent tetap **MOCK deterministik**, bukan model AI; penyimpanan tetap **memori server satu proses**, bukan database atau queue durable.

Workflow contoh: **Evaluasi pesan pelanggan v1.0.0**. Cocok untuk menata masukan pelanggan usaha yang sudah berjalan, bukan riset pasar atau rekomendasi peluang usaha personal. Statistik tidak mewakili seluruh pasar.

Run workflow terpisah dari task satu-agent Tahap 5, tetapi menggunakan sesi cookie HttpOnly, owner/workspace dan role yang sama. Halaman `/tasks` menyediakan tautan ke `/workflows`; run tidak disalin diam-diam menjadi task atau mengubah angka simulasi dashboard.

## Diagram workflow

```mermaid
flowchart TD
  Input[Request JSON dan izin pengguna] --> Boundary{Schema + sesi/role + Origin}
  Boundary -- Ditolak --> Reject[HTTP error; run tidak dibuat]
  Boundary -- Valid --> Min[Samarkan sebelum penyimpanan]
  Min --> Receive[receive: tanda terima tanpa data mentah]
  Receive --> Validate[validate: validasi ulang format dan akses]
  Validate --> Redact[redact: minimisasi idempoten]
  Redact --> Classify[classify: Customer Support per pesan]
  Classify --> Aggregate[aggregate: tabel jumlah per kategori ke Data Analyst]
  Classify --> Report[report: Report Generator]
  Aggregate --> Report
  Report --> Review[review: siapkan hasil untuk manusia]
  Review --> NeedsReview[needs_review]
  NeedsReview -- Persetujuan operator pemilik --> Completed[completed; tidak ada tindakan eksternal]
  Classify -. Gagal .-> Failed[failed; dependency berikutnya blocked]
  Aggregate -. Gagal .-> Failed
  Report -. Gagal .-> Failed
  Failed -- Retry sementara; batas percobaan --> Resume[Mulai dari step gagal; pakai checkpoint sukses]
```

Diagram yang dapat dibaca pembaca layar juga tersedia di UI. Garis dependency laporan mencakup klasifikasi **dan** agregat, bukan sekadar urutan visual.

## Input dan pemetaan antar-agent

Body pembuatan:

```json
{
  "requestId": "UUID-yang-dibuat-client",
  "input": {
    "title": "Evaluasi pesan toko",
    "businessContext": "Toko kaos online. Operator memeriksa setiap draf.",
    "messages": [
      "Barang rusak. Hubungi contoh@example.test.",
      "Berapa harga kaos ukuran L?",
      "Tolong kirim katalog ukuran."
    ],
    "dataAllowed": true
  }
}
```

Gunakan UUID valid, bukan string ilustrasi di atas. Maksimal lima pesan, masing-masing 1.000 karakter; konteks 1.000 karakter, judul 150 karakter, request 32 KiB byte UTF-8. Root strict: client tidak boleh mengisi owner, role, status, provider, steps, versi, timeout atau output.

1. Customer Support menerima setiap pesan tersamarkan dengan konteks bisnis. ID pesan dibuat server (`message-1`, dst.). Draf **tidak dikirim**.
2. Engine memetakan kategori menjadi empat baris `{ kategori, jumlah }`: pertanyaan, keluhan, permintaan, lainnya. Kolom numerik untuk Analyst adalah `jumlah`, termasuk nol.
3. Analyst menghitung statistik empat jumlah kategori. `sum` adalah total pesan, `mean` adalah rata-rata jumlah per kategori, **bukan rata-rata sentimen/keuntungan**.
4. Report menerima dua sumber yang dibuat server dari checkpoint run yang sama: daftar ID pesan/kategori dan statistik agregat. `sourceId` menunjuk `${runId}:classify` serta `${runId}:aggregate`; tidak diambil bebas dari client.
5. Draf lengkap tetap dapat diperiksa di output/checkpoint klasifikasi. Laporan menggunakan proyeksi ringkas, bukan menyalin seluruh draf ke sumber laporan yang dibatasi 3.000 karakter. Tidak ada truncation diam-diam.
6. Step `review` selesai menyiapkan hasil, lalu run berhenti pada `needs_review`. Tujuh step berhasil **belum** berarti laporan disetujui.

## Model step dan penyimpanan

Setiap step menyimpan ID/nama, dependency, agent/versi jika ada, input/output, status, waktu mulai/selesai, timeout, batas percobaan, kebijakan retry, error, kunci checkpoint, riwayat percobaan, dan hasil subpanggilan agent.

| Step | Dependency | Timeout | Maksimal percobaan |
| --- | --- | --- | --- |
| receive | - | 1 detik | 1 |
| validate | receive | 1 detik | 1 |
| redact | validate | 1 detik | 1 |
| classify | redact | 30 detik per step; 5 detik per agent call | 3 |
| aggregate | classify | 6 detik per step; 5 detik per agent call | 3 |
| report | classify, aggregate | 6 detik per step; 5 detik per agent call | 3 |
| review | report | 1 detik untuk persiapan | 1 |

Status step: `pending`, `running`, `succeeded`, `failed`, `blocked`, `cancelled`. Input/output belum tersedia ditulis `null`, bukan hasil palsu. Waktu pada step adalah percobaan terbaru; waktu/error setiap percobaan lama tetap di `attempts`. Step yang belum mulai tidak memiliki waktu mulai.

Status run: `queued`, `running`, `needs_review`, `completed`, `failed`, `cancelled`. Progress dihitung dari jumlah step berstatus succeeded, bukan waktu yang berlalu. Menunggu persetujuan manusia tidak memakai timeout executor.

Sesi berumur delapan jam. Reload browser mempertahankan run selama server/sesi masih hidup. Restart server atau sesi kedaluwarsa menghilangkan akses/checkpoint; pembersihan sesi/run dilakukan saat akses berikutnya. Workflow dibatasi sepuluh run per sesi untuk membatasi memori.

## Privasi dan akses

- Sesi, role operator, owner dan workspace berasal dari server. Viewer hanya boleh membaca run milik owner/workspace yang sama. Tidak ada endpoint untuk memilih role.
- List disaring di server dan hanya berisi ringkasan. Detail, output tiap step, audit, retry, cancel dan review semuanya diperiksa aksesnya. Run asing/tidak ada sama-sama 404.
- Pemeriksaan Origin, body JSON terbatas, response private/no-store dan korelasi memakai helper Tahap 5.
- Format/izin diverifikasi sebelum run diterima. **Data mentah tidak disimpan untuk menunggu step redact.** Sanitasi dilakukan di boundary terlebih dahulu, lalu step validate/redact memeriksa kembali data aman tersebut. Receipt receive hanya menyimpan jumlah pesan.
- Pola email, telepon, angka panjang 12-19 digit dan kredensial berlabel (`password:`, `api_key=`, `Bearer ...`, dll.) disamarkan pada judul, konteks dan pesan. Jumlah penggantian disimpan tanpa nilai asli.
- Rule-based masking bukan DLP lengkap. Nama, alamat bebas, rahasia tanpa pola, dan semua bentuk data pribadi belum otomatis dikenali. Angka pesanan/tanggal tertentu juga dapat terkena masking. Pengguna tetap wajib menghapus data yang tidak diperlukan dan memakai data contoh.
- Output tekstual agent disamarkan sebelum dicatat sebagai checkpoint; schema diperiksa lagi setelah masking. Input/output tidak dicatat di logger. Error publik tidak memuat exception internal provider.
- Fingerprint create memakai HMAC dengan secret acak per proses. Store idempotensi menyimpan digest, bukan body mentah. Secret dan token sesi tidak dikirim ke frontend.

## Idempotensi dan retry

- Pembuatan memakai `requestId` per owner/workspace. Request identik mengembalikan run yang sama tanpa menjadwalkan ulang. ID sama dengan isi berbeda ditolak 409.
- Input run dan versi immutable. Untuk mengganti data, buat run baru.
- Setiap run memiliki satu lock eksekusi dalam proses. Mutasi membutuhkan revisi terakhir; permintaan usang atau tindakan tidak sesuai status ditolak 409.
- Kunci checkpoint memuat run, versi workflow, step, dan hash input; subpanggilan menambahkan ID pesan/agent serta versi agent. Subpanggilan sukses dikembalikan dari checkpoint pada retry.
- Retry **manual**, tanpa retry otomatis. Hanya error sementara seperti TIMEOUT, STEP_TIMEOUT dan EXECUTION_FAILED yang eligible. Maksimal tiga percobaan step termasuk percobaan pertama (dua retry). Output invalid/config/schema error perlu diperbaiki lalu dibuatkan run baru.
- Kegagalan memblokir dependency berikutnya. Retry mengaktifkan kembali step gagal dan step blocked, tidak mengulang step succeeded.
- Cancel menghapus jadwal atau mengirim AbortSignal. Hasil yang datang setelah timeout/cancel tidak boleh menimpa state/checkpoint baru. Run cancelled tidak dapat di-resume; checkpoint sukses tetap dapat dibaca selama sesi aktif.
- Ini bukan jaminan exactly-once lintas proses/restart. Provider yang mengabaikan abort dapat tetap mengerjakan panggilan lama; hasilnya diabaikan, tetapi tidak ada jaminan penghentian kerja fisik. Karena itu hanya provider MOCK tanpa efek eksternal yang diizinkan. Provider live memerlukan idempotensi eksternal, kontrol biaya dan queue durable tersendiri.
- Deadline berbasis timer tidak dapat menghentikan kode sinkron yang memblokir event loop. Ukuran input dibatasi dan mock hanya memproses data kecil.

## Recovery

| Keadaan | Tindakan |
| --- | --- |
| Input invalid / izin belum diberikan | Perbaiki form. Tidak ada run dibuat. |
| Step agent gagal sementara | Buka detail, periksa error/attempt, klik **Retry step gagal** jika tersedia. Dependency dan subpanggilan sukses dipakai kembali. |
| Retry sudah tiga percobaan | Tidak ada retry lagi. Periksa penyebab; buat run baru hanya setelah penyebab diperbaiki. |
| Output/schema/config invalid | Jangan mengubah status agar terlihat sukses. Perbaiki konfigurasi/kode lalu buat run baru. |
| Request HTTP putus saat create | Muat ulang daftar terlebih dahulu. Mengirim input sama dari form yang belum diubah memakai requestId yang sama. |
| Revisi berubah / aksi ganda | Muat ulang detail. Jangan melakukan retry otomatis terhadap mutasi. |
| Browser ditutup saat running | Engine tetap berjalan pada server lokal selama proses/sesi hidup; buka kembali detail. |
| Cancel | Baca checkpoint lama bila diperlukan; tidak ada tindakan eksternal yang perlu dibatalkan. |
| Server restart / sesi kedaluwarsa | Tidak ada resume. Aktifkan sesi baru dan buat run baru. Jangan mengklaim checkpoint telah dipulihkan. |
| needs_review | Periksa laporan, sumber dan draft; operator dapat menyetujui atau membatalkan. Persetujuan tidak mengirim pesan. |

## API dan file

| API | Fungsi |
| --- | --- |
| `GET /api/workflows` | Principal sesi + ringkasan run yang diizinkan |
| `POST /api/workflows` | `{ requestId, input }`, membuat dan mengantrekan run |
| `GET /api/workflows/{id}` | Seluruh step/checkpoint/output/audit yang diizinkan |
| `POST /api/workflows/{id}` | `{ action: "retry" \| "cancel" \| "approve", revision }` |

Endpoint memakai cookie sesi dari `POST /api/task-session`. Halaman `/workflows/{id}` adalah shell generik; keberadaan/akses run ditentukan API, bukan status HTTP shell.

Error HTTP: 400 JSON rusak, 401 sesi hilang/kedaluwarsa, 403 Origin/role ditolak, 404 run tidak ditemukan/tidak diizinkan, 409 konflik revisi/idempotensi/tindakan, 413 body terlalu besar, 415 bukan JSON, 422 schema invalid, dan 500 kesalahan internal. HTTP 201 berarti run diterima, bukan seluruh pemrosesan berhasil; hasil eksekusi selanjutnya dibaca dari status run/step.

- [workflow-contract.ts](../src/features/workflows/workflow-contract.ts): definisi/version, schema, policy dan pemeriksaan DAG.
- [workflow-store.ts](../src/server/workflows/workflow-store.ts): scheduler, state machine, idempotensi, akses dan checkpoint.
- [step-executor.ts](../src/server/workflows/step-executor.ts): deadline, pemetaan dependency dan pemanggilan agent.
- [redaction.ts](../src/server/workflows/redaction.ts): sanitasi rule-based.
- [workflow-list.tsx](../src/features/workflows/workflow-list.tsx), [workflow-form.tsx](../src/features/workflows/workflow-form.tsx), [workflow-detail.tsx](../src/features/workflows/workflow-detail.tsx): UI dan diagram.

## Pengujian

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test -- --maxWorkers=2 tests\unit\workflow-store.test.ts tests\unit\workflow-route.test.ts tests\unit\workflow-ui.test.tsx
npm.cmd run build
```

Tes mencakup alur sukses, output setiap dependency, agregasi numerik, sumber laporan, kegagalan tengah klasifikasi, reuse checkpoint prefix, batas retry, timeout tepat, cancel, hasil terlambat, create idempoten, revisi konflik, masking, akses lintas sesi/role, kontrak HTTP dan UI.

### Hasil verifikasi implementasi

- `npm run lint`, `npm run typecheck`, dan build produksi: lulus.
- **104 tes pada 9 file lulus**, dijalankan dengan dua worker: tiga suite workflow, tiga suite task, branding, agent-runner, dan agent-registry-ui. Ini pemeriksaan terarah, bukan klaim seluruh suite repository dijalankan ulang.
- Browser pada server produksi: aktivasi sesi, create, tujuh output/attempt/timestamp, input tersamarkan, sumber laporan, needs_review, konfirmasi persetujuan, cancel, reload, pencarian/filter dan validasi form diperiksa.
- Contoh tiga pesan menghasilkan satu keluhan, satu pertanyaan, satu permintaan dan nol lainnya: empat baris agregat, sum 3 dan mean 0.75. Email/nomor contoh tidak terdapat pada JSON run/trace yang disimpan.
- Profil HTTP terpisah mendapat daftar kosong; GET, retry, cancel dan approve terhadap run browser lain semuanya 404.
- Koneksi API sengaja diputus: error ditampilkan, kemudian muat ulang berhasil setelah koneksi dipulihkan. Checkbox izin wajib dipenuhi; JSON invalid ditolak.
- Detail dengan checkpoint panjang terbuka tidak menyebabkan overflow horizontal pada lebar 375, 768 dan 1280 px. Tampilan mobile juga diperiksa visual. Ini bukan pengujian perangkat fisik atau lintas-browser.
- Task Management masih dapat dibuka; kantor 3D dirender dan navigasi ke dashboard tidak menghasilkan pageerror. Warning THREE.Clock dari dependency tetap ada.
- Restart produksi benar-benar mengakhiri sesi/checkpoint lama. Setelah aktivasi sesi baru, ID run lama mendapat 404; run contoh baru berhasil mencapai needs_review.
- Failure/retry/exhaustion/timeout dan pengabaian hasil terlambat diverifikasi dengan tes engine deterministik, bukan tombol kegagalan palsu di aplikasi produksi.

Belum ada login akun, database persisten, queue multi-instance, integrasi pengiriman pesan, model AI, ataupun recovery setelah crash. Jangan gunakan mode ini untuk deployment produksi atau data pelanggan nyata.
