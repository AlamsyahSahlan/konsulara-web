# Tahap 5 - Task Management

## Lingkup dan penyimpanan

Task Management ada di `/tasks`, detail di `/tasks/{id}`. Ini **DEMO dengan memori server satu proses**, bukan database, login akun, atau job queue produksi. Task bertahan saat navigasi dan reload browser, tetapi hilang saat server restart atau sesi kedaluwarsa setelah delapan jam. Sesi kedaluwarsa dibersihkan saat akses berikutnya.

Cookie HttpOnly `ovis_task_session` mengidentifikasi sesi browser. Tab dengan cookie yang sama berbagi owner/workspace; browser/profil privat lain mendapatkan sesi berbeda. Menghapus cookie menghilangkan akses ke task lama, bukan memulihkan data. Tidak ada fallback yang menampilkan task dari sesi lain ketika sesi hilang.

Gunakan lokal dengan data contoh. Batas kapasitas: 100 sesi aktif per proses, 25 task per sesi, tiga percobaan per task, dan batas pengeditan setelah audit mencapai 50 event. Batas kapasitas menghasilkan error eksplisit. Tidak ada eviksi diam-diam terhadap task aktif.

## Alur pengguna

1. Buka `/tasks`, klik **Aktifkan sesi demo** jika belum ada sesi.
2. Klik **Buat task baru**, isi judul dan instruksi, pilih template.
3. Isi JSON atau gunakan **Isi contoh template (mengganti data)**. Memilih template tidak menghapus data lama otomatis.
4. Konfirmasikan bahwa data boleh diproses dan tidak mengandung rahasia/data sensitif.
5. Pilih **Simpan sebagai draf** atau **Antrekan eksekusi MOCK**. Draf juga harus valid.
6. Buka detail: edit draf, antrekan, lihat output/error, percobaan dan audit.
7. Hasil valid berhenti di `needs_review`; operator harus meninjau dan mengonfirmasi sebelum `completed`.
8. Cari judul/ID, filter status/template, dan urutkan menurut pembaruan terakhir, tanggal terlama atau judul. Daftar dimuat ulang secara manual; detail queued/running diperbarui setiap detik.

Input bebas berupa instruksi disimpan untuk operator, **belum ditafsirkan AI**. Ketiga workflow adalah satu langkah yang memakai registry Tahap 4: Customer Support, Data Analyst, dan Report Generator. Data dan output mengikuti schema registry; belum ada orkestrasi multi-agent.

Halaman simulasi kantor sebelumnya tetap tersedia di `/tasks/simulation`, termasuk filter `?agent=...`. Tautan lama `/tasks?agent=...` tetap membuka simulasi. Data simulasi tidak digabung dengan task milik sesi. Dashboard, Histori, Workflows dan Reports belum menjadi ringkasan/task engine Tahap 5.

## Model dan lifecycle

Sumber: [task-contract.ts](../src/features/tasks/task-contract.ts).

Task memuat UUID, ownerId/workspaceId, judul, instruksi, data dan konfirmasi izin, status, createdAt/updatedAt, workflowId/workflowVersion, revisi, jumlah percobaan, output, error, attempts, audit dan mode `mock`.

| Status | Perilaku / tindakan |
| --- | --- |
| `draft` | Edit, antrekan, cancel |
| `queued` | Antrean dalam proses server; dapat dibatalkan sebelum executor mulai |
| `running` | Executor mock berjalan, deadline lima detik; dapat dibatalkan dengan AbortSignal |
| `needs_review` | Output telah divalidasi, menunggu operator; setujui atau cancel |
| `completed` | Terminal; tidak boleh retry/cancel/edit |
| `failed` | Error eksplisit; retry atau kembalikan ke draf jika belum tiga percobaan; cancel |
| `cancelled` | Tidak ada output aktif; dapat kembali ke draf selama belum tiga percobaan |

Progress 0/10/40/90/100 adalah **indikator tahap**, bukan estimasi kemajuan AI sebenarnya. Failed menggunakan tahap eksekusi, cancelled nol. Antrean memakai timer 250 ms agar status queued terpisah dari running; bukan jaminan durasi.

Audit ditulis server untuk pembuatan, pengeditan, antrean, mulai, hasil/error, review dan cancel, dengan ID, waktu, pelaku, status sebelum/sesudah dan revisi. Riwayat percobaan menyimpan hasil/error runner termasuk run ID; hasil lama tidak menjadi output aktif setelah retry/revisi/cancel. Audit tidak menyimpan snapshot penuh setiap perubahan input dan bukan log permanen/tahan manipulasi.

## Pembatasan akses

- Server menghasilkan owner, workspace dan role, bukan mempercayai field/header identitas dari frontend.
- `operator`: baca/buat/edit/tindakan hanya pada owner **dan** workspace yang sama.
- `viewer`: baca saja pada owner/workspace yang sama; mutasi ditolak 403. Policy diuji, tetapi demo hanya menerbitkan role operator; tidak ada UI/endpoint untuk mengganti role.
- List difilter di server. Detail/edit/action task yang tidak ada atau dimiliki sesi lain sama-sama 404. Input/output/audit tidak dikirim dalam list, hanya ringkasan.
- Cookie berumur delapan jam, HttpOnly, SameSite Strict, path `/api`, Secure ketika memakai HTTPS. Tidak pernah ditampilkan di UI atau log.
- Mutasi memerlukan Origin yang sama dengan origin URL request dan sesi valid. Proxy deployment harus mempertahankan origin publik secara benar; aplikasi ini belum dikonfigurasi untuk deployment multi-origin.
- Response memakai `Cache-Control: private, no-store`, `Vary: Cookie`, dan ID korelasi.
- Semua input root strict: override owner, workspace, role, status, output, audit atau versi ditolak.
- Frontend juga memvalidasi kontrak response dan kecocokan owner/workspace sebelum menampilkan task; ini pertahanan tambahan, bukan pengganti pemeriksaan server.

Ini isolasi **sesi demo**, bukan bukti identitas akun. Orang yang memakai profil browser yang sama berbagi akses. Belum ada login/logout akun, membership workspace, undangan, admin, atau audit keamanan produksi.

## Input, retry dan concurrency

- Body maksimal 32 KiB dihitung dari byte stream UTF-8; JSON invalid dan media type salah ditolak.
- Judul 1-150 karakter, instruksi 1-4.000, template terdaftar, data valid menurut schema registry, dan `dataAllowed: true`.
- Konfirmasi izin adalah pernyataan pengguna, **bukan deteksi otomatis PII/rahasia**.
- Pembuatan menggunakan requestId UUID untuk idempotensi per owner. Pengulangan request identik mengembalikan task yang sama; ID sama dengan body berbeda ditolak 409.
- Edit dan action wajib mengirim revisi terakhir; revisi usang ditolak 409. Tidak ada perubahan last-write-wins diam-diam.
- Tidak ada retry otomatis. Retry hanya untuk mock tanpa efek eksternal. Provider live tidak boleh dipasang tanpa rancangan idempotensi, pembatalan dan perizinan produksi.
- Cancel menghapus timer antrean atau mengirim abort ke executor. Hasil yang datang terlambat tidak menimpa task cancelled atau percobaan baru.
- Waktu tunggu frontend sepuluh detik. Kegagalan koneksi tidak berarti mutasi pasti gagal: muat ulang status sebelum mencoba lagi. Koneksi browser terputus tidak membatalkan task yang sudah diterima server.
- Input/output tidak ditulis ke logger; log error HTTP hanya metadata kode/status/korelasi.

## API

| Endpoint | Kontrak |
| --- | --- |
| `POST /api/task-session` | Body `{}`; buka/pakai sesi demo, cookie ditetapkan server |
| `GET /api/tasks` | Principal sesi + ringkasan task yang diizinkan |
| `POST /api/tasks` | `{ requestId, intent: "draft" \| "queue", input }` |
| `GET /api/tasks/{id}` | Principal + task lengkap yang diizinkan |
| `PATCH /api/tasks/{id}` | `{ revision, input }`; hanya draf |
| `POST /api/tasks/{id}` | `{ revision, action: "queue" \| "retry" \| "cancel" \| "complete" \| "revise" }` |

`input` adalah `{ title, instructions, workflowId, data, dataAllowed: true }`. Response task/list mencantumkan `storage: "server-memory-demo"`. Error berbentuk `{ error: { code, message } }`.

HTTP: 400 JSON invalid, 401 sesi tidak ada/kedaluwarsa, 403 Origin/role ditolak, 404 task tidak ditemukan/tidak diizinkan, 409 konflik revisi/transisi/kapasitas task, 413 body terlalu besar, 415 media type salah, 422 schema invalid, 503 kapasitas sesi, 500 kegagalan internal.

Halaman detail memakai shell generik tanpa data privat saat prerender; otorisasi dan 404 detail dilakukan API sebelum task ditampilkan. Status HTTP shell halaman bukan status keberadaan task privat.

## File utama

- [task-store.ts](../src/server/tasks/task-store.ts): store, sesi demo, state machine, queue/abort dan audit.
- [http.ts](../src/server/tasks/http.ts): cookie, Origin, principal, response/error.
- [json-body.ts](../src/server/http/json-body.ts): pembaca body terbatas bersama API agent dan task.
- [task-contract.ts](../src/features/tasks/task-contract.ts): schema, policy, status dan filter.
- [task-client.ts](../src/features/tasks/task-client.ts): fetch tervalidasi, batas waktu, pembatalan request lama dan polling.
- [task-manager.tsx](../src/features/tasks/task-manager.tsx), [task-form.tsx](../src/features/tasks/task-form.tsx), [task-detail.tsx](../src/features/tasks/task-detail.tsx): UI.
- [layout.tsx](../src/app/layout.tsx): Suspense untuk AppFrame/usePathname pada rute dinamis yang tidak diketahui saat build, sesuai panduan Next terpasang. Tidak mematikan Cache Components.

## Pengujian

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test -- --maxWorkers=2
npm.cmd run build
```

Tes terarah: `task-store.test.ts`, `task-route.test.ts`, `task-ui.test.tsx`, dan regresi `agent-route.test.ts`. Cakupan: tiga template, validasi, filter/sort, owner/workspace/role, sesi invalid/expiry, Origin, body byte limit, idempotensi, revision conflict, seluruh lifecycle, timeout tepat lima detik, retry terbatas, cancel queued/running dan hasil terlambat, serta UI/loading/error.

## Hasil verifikasi - 16 Oktober 2026

| Pemeriksaan | Hasil |
| --- | --- |
| Lint | `npm run lint` lulus |
| TypeScript | `npm run typecheck` lulus |
| Semua tes | `npm run test -- --maxWorkers=2`: **303 tes dalam 25 berkas lulus** |
| Build | `npm run build` lulus; halaman dan API task terbangun |
| Browser: create/edit/review | Draf dibuat dan judul diedit; queued ke needs_review, progress tahap 90; konfirmasi review menghasilkan completed/100 |
| Browser: tiga workflow | Support menghasilkan kategori keluhan/draf; Analyst untuk -4, 0, 10 menghasilkan sum 6 dan mean 2; Report mempertahankan ID dan isi sumber Analyst yang disalin |
| Browser: cancel/revisi | Cancel pada needs_review menyembunyikan output aktif, mempertahankan riwayat, dan dapat kembali ke draf |
| Browser: input/error | JSON `{` ditolak sebelum penyimpanan; gangguan fetch sengaja disimulasikan, error terlihat dan muat ulang memulihkan tampilan |
| Browser: daftar | Pencarian judul, filter completed, urutan judul A-Z menghasilkan daftar yang diharapkan |
| Isolasi HTTP produksi | Sesi cookie independen mendapat daftar kosong; GET dan cancel task sesi browser utama ditolak HTTP 404 |
| Role | Unit/API policy menguji viewer read-only, owner/workspace asing, identitas palsu dan field override; tidak mengklaim login akun tersedia |
| Penyimpanan | Reload mempertahankan task. Restart server benar-benar menghilangkan sesi/task; UI menawarkan aktivasi dan sesi baru kosong |
| Responsive | Daftar dan detail diuji pada lebar 375/768/1280; scrollWidth tidak melebihi clientWidth, termasuk judul 150 karakter tanpa spasi dan schema terbuka |
| Visual | Screenshot direktori desktop dan mobile ditinjau |
| Regresi | Navigasi simulasi tugas lama, canvas kantor 1280 x 900, dashboard, eksekusi registry Tahap 4, kembali ke Tasks: tidak ada pageerror pada alur tersebut |

Tes timeout tepat lima detik, retry, cancel queued/running, hasil terlambat dan konflik revisi dilakukan dengan unit test deterministik; tidak menambahkan tombol kegagalan palsu ke produk. Uji isolasi memakai sesi HTTP independen karena API cookie dari alat browser terpisah tidak didukung lingkungan ini.

Build awal gagal karena AppFrame/usePathname berada di luar Suspense pada rute task dinamis. Boundary diperbaiki sesuai dokumentasi Next yang terpasang; build akhir berhasil tanpa mematikan Cache Components atau melonggarkan tes/lint.

401 saat sesi hilang, 404 pada akses lintas sesi, dan request gagal saat simulasi jaringan adalah hasil pengujian negatif yang diharapkan. Peringatan dependency THREE.Clock di kantor sudah ada sebelumnya. Belum diuji pada perangkat fisik, Firefox/Safari, beban produksi, atau deployment banyak instance.

**Kesimpulan:** lingkup Task Management selesai dan terverifikasi dalam mode demo server/mock. Ini bukan klaim kesiapan penyimpanan permanen atau layanan AI produksi.

## Batas sebelum produksi

Perlu database/migrasi, autentikasi akun dan membership workspace, penyimpanan sesi bersama, queue/worker durable, rate limiting, observability, kebijakan retensi/penghapusan, dan evaluasi privacy/security. Restart atau banyak instance server tidak dapat mempertahankan/berbagi store ini. Jangan gunakan untuk data bisnis sensitif atau mengaktifkan provider berbayar dalam mode ini.
