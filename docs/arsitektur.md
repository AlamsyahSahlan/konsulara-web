# Arsitektur Rintis AI

## 1. Ikhtisar

Pembaruan 20 Oktober 2026: pemrosesan baru hanya **MOCK/Copilot SDK**, tanpa API key. `activeAnalysisModeSchema` membatasi create; schema record tetap membaca empat mode historis. Plan/retry provider lama ditolak sebelum mutasi atau transport; baca, pilihan arsip, keuangan, promosi, PDF dan backup tetap tersedia. Agent/task/workflow hanya MOCK. Adapter Gemini/OpenAI dan konfigurasi/status aktifnya dihapus; tidak ada migrasi database atau konversi hasil lama.

Pembaruan [Desain Promosi](desain-promosi.md): kontrak baru v1.7.0 membaca v1.2.0-v1.6.0. Input desain opsional tersimpan bersama proyek pada SQLite v4 tanpa migrasi baru. Scene vektor dan tata letak dipakai bersama oleh Canvas/PNG browser serta PDF server dengan font lokal. Poster/spanduk memiliki ukuran pengguna terpisah dan isi/gaya bersama. Tidak ada provider gambar, unggahan atau penyertaan biaya internal secara otomatis.

Pembaruan [hapus proyek/ide](tahap-8-riwayat-analisis.md): penghapusan proyek menghapus record serta merekam request-id/digest yang retired dalam satu transaksi; ledger OpenAI tidak dihapus. Aksi lama tidak membuat proyek/model kembali tanpa request baru. Penghapusan satu ide tetap tersedia, termasuk desain yang merujuk ide itu; schema result model tetap non-kosong, sedangkan penyimpanan mengizinkan nol ide dengan penanda penghapusan. Dialog konfirmasi dibagi antara riwayat dan detail. Sidebar/menu HP memuat tujuh menu termasuk Desain Promosi dan Kantor Virtual; karakter dan fitur 3D tidak dihapus.

Pembaruan [rincian keuangan](tahap-11-laporan-pdf.md): kontrak bisnis v1.5.0 membaca v1.2.0/v1.3.0/v1.4.0. Input pengguna disimpan sebagai suplemen per ide pada JSON record SQLite v4, tanpa migrasi baru. Schema dan kalkulator deterministik dibagi antara editor, laporan web dan PDF. Action finance memakai scope/revisi/validasi yang ada, tanpa provider atau perubahan hasil/rencana AI. Harga dan observasi lokasi tidak direkayasa; data kosong tetap tidak diketahui.

Pembaruan [Copilot SDK](copilot-sdk.md): adapter bisnis memakai SDK Node 1.0.22 melalui stdio runtime bawaan, dengan OAuth CLI lokal dan model eksplisit dari `COPILOT_MODEL` (default `claude-haiku-5.5`). Status, sesi, audit dan metadata memakai model konfigurasi yang sama. Model dikunci per percobaan; perubahan konfigurasi saat masih antre menghentikan percobaan sebelum prompt, tanpa fallback. Satu sesi/direktori konfigurasi sementara per percobaan, tanpa tools, discovery instruksi, MCP, skill, shared session store atau memori. Mode client reguler diperlukan untuk keychain Windows; `empty` mematikan keychain pada versi SDK ini. Lingkungan child dibatasi, session tools diverifikasi kosong sebelum prompt. Abort membatalkan sesi/mematikan runtime dan pembersihan menghapus direktori milik percobaan. SDK di-externalize pada Next. Integrasi Copilot memperkenalkan kontrak bisnis v1.4.0 dan SQLite v4, menerima record v1.2.0/v1.3.0 dan backup v1/v2/v3/v4. Record dan ledger historis dipertahankan, bukan jalur eksekusi provider lamanya.

Riwayat [integrasi Gemini](gemini-free-tier.md), kini dinonaktifkan: SQLite v3 dahulu memperluas CHECK mode dengan menyalin tabel analisis dan request-id dalam satu transaksi ber-FK. Schema historis tetap didukung untuk membaca/memulihkan hasil dan arsip, tetapi transport dan pilihan pemrosesan Gemini tidak tersedia lagi.

Pembaruan [Tahap 11](tahap-11-laporan-pdf.md): laporan dibangun dari snapshot analisis tersimpan memakai model bersama untuk web dan PDF. Renderer `pdf-lib` server-only menggunakan font lokal, tanpa AI atau layanan ekspor eksternal. Endpoint PDF memeriksa akses, revisi dan versi rencana; respons privat tidak di-cache. Tidak ada tabel baru atau perubahan lifecycle analisis.

Riwayat [Tahap 10](tahap-10-ai-nyata.md), kini dinonaktifkan: migrasi SQLite v1 ke v2 menambahkan `ai_calls` untuk reservasi OpenAI. Tabel/metadata historis tersebut tetap dibaca ketika restore dan tidak dikurangi, tetapi tidak ada lagi adapter atau jalur aktivasi OpenAI. Copilot tidak memakai ledger ini.

Aplikasi dibangun dengan Next.js 16 (App Router, Turbopack) dan React. Konfigurasi `cacheComponents` diaktifkan. Styling memakai Tailwind CSS v4 dengan token di `src/app/globals.css`. Kantor virtual 3D memakai Three.js melalui React Three Fiber dan drei.

Nama publik berubah dari OVIS AI menjadi Rintis AI untuk arah produk pendamping usaha. Komponen `src/components/brand.tsx` menyatukan wordmark dan metadata, dengan sumber logo `public/brand-mark.svg`. Favicon multiukuran, ikon Apple dan PNG unduhan diturunkan dari SVG tersebut. ID teknis service/paket/cookie lama dipertahankan; rebranding tidak mengganti backend atau menambah kemampuan AI.

## 2. Struktur Direktori

| Path | Isi |
| --- | --- |
| `src/app/` | Rute App Router, layout, halaman error, dan API `api/health` |
| `src/components/layout/` | `AppShell` (client), `SidebarNav` |
| `src/components/ui/` | Primitif UI, termasuk Modal native, Tabs keyboard, Table, Toast, Tooltip, Textarea, PageHeader, ErrorState, dan StatusBadge |
| `src/components/feature/` | Komponen lintas fitur, misalnya `PlannedModule` |
| `src/features/navigation/` | Daftar item navigasi dan logika rute aktif |
| `src/features/agents/` | Direktori agen, filter, dan halaman profil |
| `src/features/agent-registry/` | Catalog publik, schema Zod, konfigurasi MVP, kontrak run, UI detail/direktori dan riwayat tab |
| `src/features/office/` | Kantor 3D, HUD, simulasi, dan tipe |
| `src/features/tasks/` | Kontrak/policy task, form/list/detail, fetch tervalidasi dan simulasi lama |
| `src/features/workflows/` | Kontrak/graph workflow, form/list/detail, diagram dan jejak step |
| `src/features/status/` | Daftar status fitur yang jujur |
| `src/lib/` | Utilitas `cn` dan hook media query |
| `src/config/` | Validasi environment server |
| `src/server/` | Layanan health, logger dengan redaksi, dan ID korelasi |
| `src/server/agents/` | Kontrak provider server-only, mock executor, runner validasi/timeout/abort |
| `src/features/api/` | Kontrak response catalog/status/steps/outputs/review/health |
| `src/server/http/` | Batas JSON/deadline, rate limiter memori dan correlation context async |
| `src/features/analyses/`, `src/server/analyses/` | Kontrak bisnis v1.7.0 (membaca v1.2.0-v1.6.0), mode aktif MOCK/Copilot SDK dan arsip sumber lama; form/hasil/versi rencana, kalkulator biaya, hapus proyek/ide; SQLite lokal v4 atau memori demo, pagination, recovery dan backup |
| `src/server/tasks/` | Store task/sesi demo satu proses, audit, role/ownership, queue mock dan HTTP |
| `src/server/workflows/` | Scheduler dependency, masking, adapter step, checkpoint, idempotensi dan retry |
| `src/features/reports/`, `src/server/reports/` | Model laporan bersama, pratinjau/unduh/cetak dan renderer PDF A4 dengan font lokal |
| `src/features/promotions/`, `src/server/promotions/` | Kontrak desain, editor, ukuran khusus, scene/ilustrasi, PNG browser dan PDF vektor server tanpa AI |
| `public/fonts/` | Noto Sans regular/bold dan lisensi SIL OFL untuk embedding PDF |
| `src/proxy.ts` | Penolakan ID agen tidak valid sebelum response streaming |
| `tests/unit/` | Tes unit Vitest |

## 3. Diagram Komponen

```mermaid
flowchart TD
  Layout[app/layout.tsx<br/>Fraunces + Geist] --> Shell[AppShell<br/>client]
  Shell --> Sidebar[SidebarNav<br/>desktop]
  Shell --> Drawer[Modal kiri + SidebarNav<br/>seluruh menu mobile]
  Shell --> Pages[Halaman App Router]
  Pages --> Dash[/dashboard/]
  Pages --> Agents[/agents/]
  Pages --> AgentDetail[/agents/[id]/]
  Pages --> Office[/office/]
  Pages --> Tasks[/tasks/]
  Pages --> Workflows[/workflows/]
  Pages --> Analyses[/analyses, /history/]
  Pages --> Reports[/reports, /reports/id/]
  Pages --> Settings[/settings/]
  Settings --> LocalFiles[SQLite dan cadangan lokal]
  Agents --> Filter[filterAgents<br/>pure function]
  Agents --> Defs[AGENTS dan findAgent<br/>definitions.ts]
  Office --> Workspace[OfficeWorkspace]
  Workspace --> Scene[Scene 3D<br/>R3F + drei]
  Workspace --> HUD[OfficeHud]
  Workspace --> Sim[Simulasi lokal<br/>SimulationState]
  Tasks --> TaskAPI[API task<br/>cookie sesi + role + owner/workspace]
  TaskAPI --> TaskStore[Memori server demo<br/>task dan audit]
  TaskStore --> Mock[Runner agent MOCK]
  Workflows --> WorkflowAPI[API workflow<br/>sesi + role + owner/workspace]
  WorkflowAPI --> WorkflowStore[Memori server<br/>DAG + masking + checkpoint + retry]
  WorkflowStore --> Mock
  Analyses --> AnalysisAPI[API analisis<br/>scope sesi + hasil tervalidasi]
  AnalysisAPI --> AnalysisStore[SQLite lokal atau memori demo<br/>hasil + pilihan + rencana + audit]
  AnalysisStore --> LocalFiles
  Pages --> SimTasks[/tasks/simulation/]
  SimTasks --> Sim
  Reports --> AnalysisAPI
  Reports --> ReportAPI[API PDF privat<br/>scope + revisi + versi rencana]
  ReportAPI --> AnalysisStore
  ReportAPI --> PDF[Model laporan bersama + pdf-lib<br/>font lokal, tanpa AI]
```

## 4. Alur Data

- **Sumber data** saat ini adalah konstanta statis (`AGENTS` di `definitions.ts`) dan state simulasi di sisi klien.
- **Halaman server** merender shell dan konten statis. Bagian yang interaktif berada di komponen klien.
- **Kantor 3D** menjalankan simulasi tick di browser. State simulasi tidak dikirim ke server dan tidak disimpan.
- **Filter agen** adalah fungsi murni `filterAgents(agents, query, statusOf, status)`, sehingga dapat diuji tanpa DOM.
- **MVP Tahap 4:** `/agents/[id]` mengirim input JSON ke `POST /api/agents/[id]/runs`. Runner mencari konfigurasi, memvalidasi input, memanggil executor mock dengan deadline, memvalidasi output, lalu mengembalikan result/error terstruktur. Definisi tidak mengimpor executor.
- **Aktivitas MVP:** provider React di root layout menyimpan 20 percobaan terakhir dalam memori tab, terpisah dari OfficeSimulationProvider. Tidak ada penyimpanan input/output ke database atau log.
- **Routing:** halaman/proxy/nav mengenal sembilan profil (6 kantor + 3 MVP); scene kantor tetap hanya memakai enam definisi lama.
- **Task Tahap 5:** sesi cookie HttpOnly menentukan owner/workspace/operator di server; seluruh API task menerapkan scope dan role. Task dan audit ada di memori satu proses, bukan database. UI detail polling saat queued/running, output perlu review manusia. Lihat [Tahap 5](tahap-5-task-management.md).
- **Rute dinamis task:** AppFrame berada dalam Suspense karena usePathname dapat suspend pada parameter yang tidak diketahui saat prerender. Data task privat dimuat melalui API no-store, bukan dibagikan di HTML/cache statis.
- **Workflow Tahap 6:** memakai sesi task yang sama tetapi model run terpisah. Input disamarkan sebelum disimpan; tujuh step menjadwalkan dependency nyata dan memanggil runner mock melalui adapter schema. Checkpoint sukses dipakai kembali pada retry manual. Tidak ada queue durable atau jaminan exactly-once lintas restart/proses. Laporan berhenti pada needs_review. Detail privat diambil melalui API no-store. Lihat diagram dan recovery di [Tahap 6](tahap-6-workflow-orchestration.md).
- **Backend Tahap 7:** runner MOCK dipakai direct agent, task dan workflow; mode eksternal ditolak oleh kontrak create/API. Seluruh response divalidasi, endpoint steps/outputs/review memakai scope yang sama. `/api/status` mengungkap mode analisis MOCK/Copilot SDK dan kesiapan konfigurasi, bukan key atau bukti kualitas live. Rincian di [Tahap 7](tahap-7-backend-api-ai.md).
- **Analisis bisnis:** memakai HTTP/limiter yang sama dengan domain terpisah. MOCK menghasilkan template deterministik; Copilot SDK memproses profil setelah consent. Hasil, pilihan ide dan rencana disimpan setelah validasi. Data historis tidak berganti provider ketika konfigurasi berubah. Lihat [riwayat analisis](tahap-8-riwayat-analisis.md).
- **Pembaruan Tahap 9:** analisis default memakai SQLite lokal dan identitas tunggal dari metadata server, bukan cookie/ownerId browser. Mode memori tetap tersedia secara eksplisit. Transaksi menyimpan record beserta request-id, revisi dan timestamp; proses terputus menjadi failed tanpa eksekusi ulang. Lock SQLite eksklusif membatasi satu server per file. Backup konsisten dan restore melalui Pengaturan; Tasks/Workflows tidak dipindahkan. Lihat [Tahap 9](tahap-9-penyimpanan-lokal.md).

## 5. Batas Client dan Server

- Komponen yang memakai hook React atau event handler berada di sisi klien. Ikon lucide sendiri dapat dirender di server, tetapi fungsi ikon tidak boleh dikirim sebagai prop melintasi batas server–client. `AppShell` memakai `"use client"` karena meneruskan `NAV_ITEMS` ke `SidebarNav`.
- Halaman yang hanya menampilkan data statis tetap berupa server component.

## 6. Kantor 3D

- Konten `Html` dari drei dirender lewat `portal` yang menunjuk ke ref milik React. Tanpa ini, drei menambahkan elemen ke kontainer R3F dan menyebabkan error `removeChild` saat navigasi keluar dari `/office`.
- Input keyboard diabaikan saat fokus berada di elemen input (`isTypingTarget`).
- Tombol E memilih agen terdekat dalam radius `INTERACT_RADIUS`.
- Helper interaksi bersama mengabaikan isian; E menghormati filter agen. Pointer pada avatar/furnitur tidak diteruskan sebagai klik lantai.
- Kamera orang ketiga menggeser posisi bersama target sehingga zoom tidak berubah saat pemain berjalan. Perubahan kamera programatis tidak menandai mode manual.
- FPS dihitung dari callback frame R3F dan diperbarui sekitar sekali per detik; bukan jumlah tick simulasi.
- `prefers-reduced-motion` membekukan animasi dekoratif figur dan flash status, tanpa mematikan gerak yang diminta pengguna.

## 7. Konfigurasi dan Build

- `npm run check` menjalankan lint, typecheck, tes, dan build.
- Environment divalidasi di server. Nilai rahasia tidak boleh tampil di log atau UI.
- Runtime memakai `node:sqlite` tanpa driver tambahan. Skrip dev/start mengikat `127.0.0.1`; API analisis/backup memeriksa Host/Origin lokal. Ini tidak menggantikan autentikasi untuk proxy publik atau komputer bersama.
- Pada Windows PowerShell, jalankan skrip dengan `cmd /c "npm run <skrip>"` karena `npm.ps1` diblokir kebijakan eksekusi.
