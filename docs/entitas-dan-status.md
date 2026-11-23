# Entitas dan Status

## Mode aktif dan arsip - 20 Oktober 2026

`ActiveAnalysisMode` hanya `mock | copilot`; create analisis memakai schema ini. `AnalysisMode` pada record tetap menerima `mock | openai | gemini | copilot` agar data/backup lama tidak rusak. Plan/retry pada mode historis ditolak `409 ANALYSIS_MODE_RETIRED` sebelum revisi atau attempts bertambah. Pilih arsip, keuangan, desain, laporan dan penghapusan tidak menjalankan provider. Kontrak eksekusi agent/task/workflow hanya menerima `mock`.

`GET /api/analysis-ai` sekarang berbentuk `{ modes: ["mock", "copilot"], copilot: { ... } }`, tanpa status key/anggaran provider lama. `/api/status` memakai `analysisModes`, `copilotEnabled` dan `copilotTimeoutMs`. Ready/enabled hanya kesiapan konfigurasi; bukan pemeriksaan kuota, login atau hasil AI nyata. SQLite tetap v4 dan record tetap v1.7.0, tanpa migrasi hasil lama.

## Pembaruan desain dan hapus proyek

`Analysis` v1.7.0 menerima v1.2.0-v1.6.0 dan menambahkan `promotion?: { updatedAt, input }`. Satu set berisi copy publik, sumber ide nullable, template/palet/ilustrasi, serta ukuran poster dan spanduk terpisah (`width`, `height`, `unit`). Desain hanya boleh ditambahkan ke analisis completed; sumber ide, bila ada, harus masih tersimpan. Aksi promotion memakai revisi dan tidak mengubah input/result/attempts/rencana. Baca [ukuran dan batas ekspor](desain-promosi.md).

`DELETE /api/analyses/{id}` menerima `{ revision, confirmed: true }` dan mengembalikan `{ id, deleted: true }`. Operator/owner, Origin/akses lokal, body, revisi dan proses aktif diperiksa. Penghapusan proyek tersedia pula saat batas audit mutasi tercapai karena tidak menambah isi record. Proyek hilang dari semua list/detail/ekspor; ID request dan digest retired mencegah pemrosesan ulang tidak sengaja, sedangkan ledger biaya AI tetap ada. Backup lama/berkas unduhan terpisah tidak dihapus dan pemulihan backup dapat mengembalikan proyek.

## Pembaruan penghapusan per ide

`Analysis` v1.6.0 menerima record v1.2.0/v1.3.0/v1.4.0/v1.5.0. Action `delete-idea` menghapus satu ide dan rencana/keuangannya, menambah `deletedIdeaIds` opsional, revisi serta audit. Ide lain dan attempts tidak berubah. Jika yang dihapus merupakan ide aktif, `selectedIdeaId`, `plan`, dan `activePlanVersion` menjadi null serta `planStatus=not_started`. Status analisis tetap completed, termasuk ketika seluruh ide dihapus.

Result kosong hanya valid setelah penghapusan; output baru dari AI tidak boleh kosong. Summary riwayat menyertakan ID/judul ide tersisa. Versi arsip dapat mempunyai celah setelah penghapusan, tetapi tidak dipakai ulang dan tetap dipetakan ke percobaan suksesnya. Profil dan ringkasan awal tidak ditulis ulang. SQLite tetap v4. Lihat [perilaku dan batas penghapusan](tahap-8-riwayat-analisis.md).

## Pembaruan rincian keuangan

Kontrak baru `Analysis` v1.5.0 membaca v1.2.0/v1.3.0/v1.4.0 dan menambahkan `financials` opsional. Tiap lembar menyimpan `ideaId`, `updatedAt` dan `input` pengguna: produk, bahan/harga, jumlah produksi/penjualan, biaya operasional/pengeluaran awal, konfirmasi kelengkapan dan observasi lokasi. Maksimal tiga lembar dengan ID ide unik yang harus ada dalam hasil analisis.

Action `{ action: "finance", ideaId, revision, input }` memakai otorisasi dan revisi yang sama; hanya hasil completed dapat dilengkapi. Simpan menambah revisi/audit tanpa mengubah hasil AI, attempts, pilihan ide atau arsip, dan tidak memanggil provider. Nol harus eksplisit; isian belum diketahui tetap null. Perhitungan deterministik diturunkan ulang, bukan output browser yang dipercayai server.

`BusinessReport` sekarang mendukung kartu metrik dan tabel umum, dengan model konten yang sama untuk web/PDF. Pada laporan arsip, rincian merupakan suplemen terbaru pada snapshot revisi, bukan isi asli arsip. SQLite tetap v4; rincian ikut backup/restore dalam JSON record. Lihat [rumus, batas dan penggunaan](tahap-11-laporan-pdf.md).

## Pembaruan Copilot SDK

Integrasi Copilot sebelumnya memperkenalkan record v1.4.0 yang membaca v1.2.0/v1.3.0. SQLite v4 memperluas CHECK mode dengan migrasi transaksi dua tabel ber-FK. Versi database dan backup v1/v2/v3 tetap didukung, tanpa menghapus data lama atau mengurangi ledger historis. Pembatasan mode aktif kini terpisah dari schema penyimpanan, sebagaimana dijelaskan di atas.

`GET /api/analysis-ai` menambah `copilot`: `ready`, `reason`, `model` dari `COPILOT_MODEL` (default `claude-haiku-5.5`), `usageConfirmed`, `authentication=local-cli-login`, `liveVerification=not_verified`, `requestsPerMinute=5`. Ready berarti konfigurasi, bukan bukti login/kuota/tagihan atau kualitas AI. Endpoint ini tidak menjalankan SDK. Login dan izin model diperiksa sebelum prompt pada percobaan yang disetujui pengguna. Counts menambah `copilot`. Create/plan/retry memerlukan consent pengiriman data, izin akun/organisasi dan penggunaan kuota; model/policy dicatat dalam attempts/audit. Model percobaan lama tidak diubah ketika konfigurasi berganti. Select, arsip, laporan dan PDF tetap read-only terhadap provider. Lihat [panduan Copilot](copilot-sdk.md).

## Arsip pembaruan Gemini (provider tidak lagi aktif)

`AnalysisMode` adalah `mock | openai | gemini`; mode agent/task/workflow tetap `mock | openai`. Record baru memakai v1.3.0, sementara v1.2.0 tetap diterima. SQLite v3 memperluas CHECK mode tanpa mengubah isi hasil, arsip, audit, request-id, identitas atau ledger OpenAI. Migrasi menyalin kedua tabel berelasi sebelum mengganti tabel lama dalam satu transaksi; kegagalan membatalkan seluruh perubahan. Restore menerima backup v1/v2/v3 dan tidak mengurangi reservasi OpenAI.

`GET /api/analysis-ai` mempertahankan status/anggaran OpenAI dan menambah objek `gemini`: `ready`, `reason`, `model`, `keyConfigured`, `freeTierConfirmed`, `billingVerification=user-confirmation-only`, `liveVerification=not_verified`, `requestsPerMinute=5`. Field ready hanya kesiapan konfigurasi. Counts daftar menambah `gemini`; laporan/PDF menjaga mode/model/policy sumber. Consent create/plan/retry mencakup pengiriman ke Google, penggunaan konten Free Tier dan konfirmasi project; select/arsip/laporan tidak memanggil model. Lihat [panduan Gemini](gemini-free-tier.md).

## Pembaruan Tahap 11

`BusinessReport` adalah proyeksi read-only dari `Analysis`, bukan record database baru. Isinya ID/revisi/judul/mode/versi rencana, identitas snapshot dan blok teks/field/daftar/biaya. Pratinjau dan PDF memakai pembangun konten yang sama. Tidak ada penambahan attempts, audit atau reservasi biaya saat ekspor.

`GET /api/analyses/[id]/report?revision=N&planVersion=M` menghasilkan PDF privat. Revisi wajib; versi opsional (default rencana aktif). Analisis harus completed dengan result; rencana belum selesai tidak direkayasa. Arsip memilih ide dan provenance versinya sendiri. Error `STALE_REPORT` atau `REPORT_UNAVAILABLE` berstatus 409; tidak dikembalikan sebagai PDF sukses. Lihat [Tahap 11](tahap-11-laporan-pdf.md).

## Arsip pembaruan Tahap 10 (provider tidak lagi aktif)

Migrasi SQLite versi 2 menambah `ai_calls`: ID panggilan, hari UTC+8, model, versi harga, cadangan IDR dan token input/output nullable. Reservasi tidak dihapus oleh restore/restart. `Analysis` v1.2.0 tetap kompatibel dengan record lama; attempts baru boleh menyimpan `model` dan `policyVersion`. Tidak ada migrasi hasil MOCK menjadi OpenAI.

Create menerima `allowExternalAI` selain mode. OpenAI baru memerlukan persetujuan eksplisit; action plan/retry memerlukan persetujuan ulang, select tidak memanggil provider. Persetujuan dan model dicatat di audit. Endpoint `GET /api/analysis-ai` memberi status konfigurasi, model dan ringkasan anggaran, tidak memberi secret. Error `BUDGET_EXCEEDED`/`BUDGET_UNAVAILABLE` bukan sukses atau fallback MOCK. Lihat [Tahap 10](tahap-10-ai-nyata.md).

## Pembaruan Tahap 9

Analisis default disimpan dalam SQLite lokal. ownerId/workspaceId diterbitkan server dan disimpan di metadata database untuk satu pengguna lokal, bukan identitas login atau cookie sesi. Record bisnis v1.2.0 tetap dipakai. Metadata pagination/counts/storage/limit ditambahkan ke response daftar; mode lokal tidak dibatasi sepuluh record.

Tabel SQLite versi 1: `metadata`, `analyses`, `requests`, `retired_requests`. Tabel terakhir mencegah request lama yang hasilnya tidak termasuk pemulihan cadangan dijalankan ulang diam-diam. Record queued/running saat restart menjadi failed dengan `PROCESS_INTERRUPTED`, timestamp selesai, revisi baru dan audit; hasil/arsip sukses tetap ada. Lihat [Tahap 9](tahap-9-penyimpanan-lokal.md). Bagian Tahap 8 di bawah mencatat mode memori yang masih tersedia; Tasks/Workflows tetap menggunakan sesi demo.

## Pembaruan Tahap 8

`Analysis` menyimpan input bisnis, hasil peluang terstruktur, selectedIdeaId, plan, mode/version, owner/workspace sesi demo, timestamps, revision, attempts dan audit. Status analisis: queued/running/completed/failed; planStatus memiliki tambahan not_started. Result/plan belum selesai atau gagal bernilai null, bukan hasil contoh sukses. Selesai berarti diproses, bukan kelayakan bisnis disahkan. Semua data hanya memori server selama sesi aktif; lihat [Tahap 8](tahap-8-riwayat-analisis.md).

Kontrak analisis v1.1.0 menambahkan planVersions (maksimal tiga snapshot sukses) dan activePlanVersion. Berganti ide mempertahankan arsip; memilih ide dengan rencana tersimpan mengaktifkan snapshot tanpa attempt/provider baru. Batas tiga percobaan plan tetap per analisis. Salin input membuat record baru dengan consent baru, bukan edit record lama.

Kontrak v1.2.0 menambahkan purpose, businessModel dan unitCost/unitPrice nullable. Purpose develop mewajibkan initialIdea. Request lama mendapat default discover/undecided/null; biaya 0 tetap berbeda dari belum diketahui. Selisih harga/biaya per unit dihitung langsung dari input, bukan hasil riset pasar atau prediksi laba.

Dokumen ini merangkum simulasi kantor Tahap 3, registry/executor mock Tahap 4, Task Management demo Tahap 5, dan workflow Tahap 6. Tidak ada eksekusi model AI nyata.

Pembaruan Tahap 7: `RunResponse`, `ManagedTask` dan `WorkflowRun` sekarang mengenal mode `mock | openai`. Default/form tetap mock; OpenAI opt-in API memerlukan konfigurasi server. Provider nyata belum diverifikasi. Schema step juga memeriksa bentuk input/output sesuai ID step. Lihat [kontrak API Tahap 7](tahap-7-backend-api-ai.md).

## 1. Agen (`Agent`)

Sumber: `src/features/agents/definitions.ts` (`AGENTS`, `findAgent`).

| Field | Keterangan |
| --- | --- |
| `id` | Pengenal unik, dipakai di URL `/agents/[id]` |
| `name` | Nama tampilan |
| `role` | Peran agen dalam kantor |
| `responsibilities` | Daftar tanggung jawab yang direncanakan |
| `status` | `not_implemented` untuk eksekusi nyata; status aktivitas kantor dihitung terpisah dari simulasi |

Jumlah agen saat ini: 6 (data statis).

## 2. Status Agen (`AgentStatus`)

Sumber: `src/features/office/types.ts`.

| Nilai | Arti | Label di UI |
| --- | --- | --- |
| `idle` | Tidak sedang bekerja | Siaga |
| `thinking` | Sedang merencanakan (simulasi) | Berpikir |
| `working` | Sedang mengerjakan tugas (simulasi) | Bekerja |
| `collaborating` | Sedang berkolaborasi (simulasi) | Berkolaborasi |
| `error` | Skenario gagal yang dijalankan manual | Gagal - simulasi |

Catatan: nilai-nilai ini menggambarkan keadaan simulasi, bukan proses AI nyata.

## 3. Tugas (`OfficeTask`)

Sumber: `src/features/office/types.ts`.

| Field | Keterangan |
| --- | --- |
| `title` | Judul tugas |
| `agentId` | Agen yang ditugaskan |
| `startedAt` | Waktu mulai dalam detik simulasi (`SimSeconds`) |
| `progress` | Progres 0–100 |
| `status` | `TaskStatus` |

## 4. Status Tugas (`TaskStatus`)

| Nilai | Arti |
| --- | --- |
| `running` | Sedang berjalan dalam simulasi |
| `completed` | Selesai dalam simulasi |
| `failed` | Gagal dalam simulasi |

Tugas simulasi kantor hanya dapat dijeda dan dilanjutkan. Ini berbeda dari task terkelola Tahap 5 yang mendukung cancel.

## 5. Aktivitas (`ActivityEvent`)

| Field | Keterangan |
| --- | --- |
| `tone` | `ActivityTone`: `neutral`, `info`, `success`, `warning`, `danger` |

Aktivitas ditampilkan di HUD kantor dan dashboard sebagai data simulasi.

## 6. State Simulasi (`SimulationState`)

Berisi agen, tugas, aktivitas, waktu simulasi, dan status jeda. State ini hanya ada di memori browser dan hilang saat halaman dimuat ulang.

## 7. Status Implementasi Fitur (`ImplementationStatus`)

Sumber: `src/types/implementation-status.ts` dan `src/features/status/feature-status.ts`.

| Nilai | Arti |
| --- | --- |
| `implemented` | Berfungsi dan sudah diverifikasi |
| `partial` | Sebagian berfungsi, atau masih berupa simulasi |
| `not_implemented` | Belum ada kode fungsional |

## 8. Status Tahap Dokumen

| Status | Arti |
| --- | --- |
| LULUS | Sudah diverifikasi dengan bukti |
| PERLU PERBAIKAN | Ada, tetapi ada masalah yang harus diperbaiki |
| BELUM ADA | Belum diimplementasikan |
| BELUM DAPAT DIVERIFIKASI | Ada, tetapi belum bisa diuji di lingkungan ini |

## 9. Registry MVP dan Percobaan Eksekusi

Sumber: `src/features/agent-registry/catalog.ts`, `registry.ts`, `run-contract.ts`.

- `RegistryAgentId`: `customer-support`, `data-analyst`, `report-generator`.
- Konfigurasi: nama, deskripsi, role, kemampuan, instruksi, batasan, version, timeoutMs, status, mode, errorPolicy.
- `RegistryStatus`: `mock_ready` (siap uji mock) atau `disabled` (ditolak sebelum eksekusi).
- `AGENT_REGISTRY`: konfigurasi + input/output schema Zod + contoh input. Sembilan ID profil unik, tetapi hanya tiga ID registry diterima endpoint mock.
- `RunResponse`: runId, agentId, configVersion, mode `mock`, startedAt UTC, durationMs, status `succeeded` dengan output atau `failed` dengan error.
- `AgentActivity`: ID lokal, runId server bila response tersedia, agentId, version, at, status `running/succeeded/failed`, pesan, durasi, dan output sukses. Riwayat maksimal 20 item dalam memori tab, tidak persisten.

## 10. Task Management Tahap 5

`ManagedTask` di `src/features/tasks/task-contract.ts` memiliki UUID, ownerId/workspaceId, title/instructions/data/dataAllowed, status, createdAt/updatedAt, workflowId/workflowVersion, revision, attemptCount, output/error, attempts/audit dan mode mock.

Status: `draft`, `queued`, `running`, `needs_review`, `completed`, `failed`, `cancelled`. Role: operator dan viewer, selalu dibatasi owner/workspace yang sama. Riwayat ini disimpan di memori server sesi delapan jam, berbeda dari riwayat agent langsung yang ada di memori tab. Kontrak, transisi dan batasnya ada di [Tahap 5](tahap-5-task-management.md).
- Parsing JSON/ukuran gagal di frontend ditampilkan sebelum pengiriman dan tidak dibuat seolah-olah ada eksekusi server. Error schema dari server masuk riwayat percobaan gagal.

## 11. Workflow Orchestration Tahap 6

`WorkflowRun` di `src/features/workflows/workflow-contract.ts` menyimpan UUID, owner/workspace, judul/versi, input tersamarkan, jumlah redaksi, revision, timestamps, status, completedSteps, steps, output/error dan audit. Run terpisah dari ManagedTask tetapi memakai principal sesi yang sama.

- Status run: `queued`, `running`, `needs_review`, `completed`, `failed`, `cancelled`.
- Status step: `pending`, `running`, `succeeded`, `failed`, `blocked`, `cancelled`.
- Setiap step menyimpan dependency, input/output, agent/versi, deadline, retryPolicy, batas percobaan, timestamp, error, attempts, checkpointKey dan receipts subpanggilan agent.
- Tujuh step succeeded berarti pemrosesan selesai, bukan persetujuan manusia. needs_review menjadi completed hanya melalui operator pemilik.
- Semua checkpoint/audit hanya memori server satu proses dan hilang saat restart/expiry. Retry manual memakai ulang keberhasilan sebelumnya; tidak ada resume lintas restart.

Schema, diagram dan recovery lengkap ada di [Tahap 6](tahap-6-workflow-orchestration.md).
