import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import {
  analysisActionSchema, analysisInputSchema, analysisQuerySchema, analysisSchema, businessPlanSchema, promotionFor, promotionsOf,
  createAnalysisSchema, deleteProjectSchema, opportunityResultSchema, ANALYSIS_VERSION, ANALYSIS_LIMIT, ANALYSIS_ATTEMPT_LIMIT, ANALYSIS_ACTION_LIMIT, ANALYSIS_MODE_LABELS,
  isActiveAnalysisMode, RETIRED_ANALYSIS_MODE_MESSAGE, type Analysis, type AnalysisQuery,
} from "@/features/analyses/analysis-contract";
import { canReadTask, taskValidationMessage, type TaskPrincipal } from "@/features/tasks/task-contract";
import { AgentRunError } from "@/features/agent-registry/run-contract";
import { configuredBusinessExecutor } from "@/server/agents/configured-provider";
import { TaskError, taskStore } from "@/server/tasks/task-store";
import { requestContext } from "@/server/http/request-context";
import { appLogger } from "@/server/logging/app-logger";
import { redactCredentials, redactText } from "@/server/workflows/redaction";
import { withStepDeadline, WorkflowExecutionError } from "@/server/workflows/step-executor";
import { executeAnalysis, type AnalysisExecutor, type AnalysisOperation } from "@/server/analyses/executor";
import { AnalysisStorageError, MemoryAnalysisRepository, type AnalysisRepository } from "@/server/analyses/analysis-repository";
import { BUSINESS_ANALYSIS_POLICY_VERSION, COPILOT_DEADLINE_MS } from "@/features/analyses/ai-contract";
import { copilotAIStatus } from "@/server/analyses/ai-service";
import { financialInputSchema } from "@/features/analyses/finance-contract";
import { promotionInputSchema } from "@/features/promotions/promotion-contract";
import { LEDGER_MAX_ENTRIES, ledgerActionSchema, todayWita } from "@/features/ledger/ledger-contract";

function redact(value: unknown, textRedactor: (text: string) => string = redactText): unknown {
  if (typeof value === "string") return textRedactor(value);
  if (Array.isArray(value)) return value.map((item) => redact(item, textRedactor));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item, textRedactor)]));
  return value;
}

export class AnalysisStore {
  private active = new Map<string, { controller: AbortController; timer: ReturnType<typeof setTimeout> }>();
  private maintenanceActive = false;
  private fault: AnalysisStorageError | null = null;
  constructor(
    private executor: AnalysisExecutor = executeAnalysis,
    private hasSession: (principal: TaskPrincipal) => boolean = (principal) => taskStore.isActivePrincipal(principal),
    private repository: AnalysisRepository = new MemoryAnalysisRepository(),
  ) { this.recoverInterrupted(); }

  get storage() { return this.repository.storage; }
  get limit() { return this.storage === "server-memory-demo" ? ANALYSIS_LIMIT : null; }
  private prune() {
    for (const id of this.repository.prune(this.hasSession)) {
      const active = this.active.get(id);
      if (active) { clearTimeout(active.timer); active.controller.abort(); this.active.delete(id); }
    }
  }
  private authorize(principal: TaskPrincipal, write = false) {
    if (this.fault) throw this.fault;
    this.prune();
    if (!this.hasSession(principal)) throw new TaskError(401, "SESSION_REQUIRED", "Sesi analisis berakhir. Riwayat demo yang hilang tidak dapat dipulihkan.");
    if (write && principal.role !== "operator") throw new TaskError(403, "ROLE_FORBIDDEN", "Role ini hanya dapat membaca analisis.");
    if (write && this.maintenanceActive) throw new TaskError(409, "STORAGE_BUSY", "Pemulihan cadangan masih berjalan. Tunggu lalu muat ulang.");
  }
  private owned(principal: TaskPrincipal, id: string, write = false) {
    this.authorize(principal, write);
    const record = this.repository.get(id);
    if (!record || !canReadTask(principal, record)) throw new TaskError(404, "ANALYSIS_NOT_FOUND", "Analisis tidak ditemukan atau tidak dapat diakses.");
    return record;
  }
  page(principal: TaskPrincipal, query: AnalysisQuery = analysisQuerySchema.parse({})) {
    this.authorize(principal);
    return this.repository.page(principal, analysisQuerySchema.parse(query));
  }
  list(principal: TaskPrincipal) { return this.page(principal).analyses; }
  get(principal: TaskPrincipal, id: string) { return this.owned(principal, id); }
  private assertIdle(record: Analysis) {
    if (this.active.has(record.id) || [record.status, record.planStatus].some((status) => status === "queued" || status === "running")) {
      throw new TaskError(409, "ANALYSIS_BUSY", "Pemrosesan masih berjalan.");
    }
  }
  remove(principal: TaskPrincipal, id: string, raw: unknown) {
    const record = this.owned(principal, id, true);
    const parsed = deleteProjectSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", "Revisi dan konfirmasi penghapusan seluruh proyek wajib valid.");
    if (record.revision !== parsed.data.revision) throw new TaskError(409, "STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.");
    this.assertIdle(record);
    this.repository.remove(record);
    appLogger.info("Seluruh proyek analisis dihapus oleh operator", { analysisId: id, code: "PROJECT_DELETED" });
    return { id, deleted: true as const };
  }
  private touch(record: Analysis, event: string, actor = "system") {
    record.revision++;
    record.updatedAt = new Date().toISOString();
    record.audit.push({ at: record.updatedAt, event, actor });
  }
  // Catatan harian sering berubah: tidak masuk audit dan tidak dihitung pada batas 80 aksi.
  ledger(principal: TaskPrincipal, id: string, raw: unknown) {
    const record = this.owned(principal, id, true);
    const parsed = ledgerActionSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", taskValidationMessage(parsed.error));
    if (record.status !== "completed") throw new TaskError(409, "LEDGER_UNAVAILABLE", "Catatan harian hanya tersedia untuk proyek yang analisisnya selesai.");
    this.assertIdle(record);
    const action = parsed.data;
    const entries = record.ledger ?? [];
    let next = entries;
    if (action.op === "set") {
      if (action.entry.date > todayWita()) throw new TaskError(422, "INVALID_INPUT", "Tanggal catatan tidak boleh di masa depan.");
      const note = redactCredentials(action.entry.note);
      next = [...entries.filter((entry) => entry.date !== action.entry.date), { ...action.entry, note }].sort((a, b) => a.date.localeCompare(b.date));
      if (next.length > LEDGER_MAX_ENTRIES) throw new TaskError(409, "LEDGER_LIMIT", `Batas ${LEDGER_MAX_ENTRIES} hari catatan tercapai. Hapus catatan lama yang tidak diperlukan.`);
      const previous = entries.find((entry) => entry.date === action.entry.date);
      if (previous && JSON.stringify(previous) === JSON.stringify(next.find((entry) => entry.date === action.entry.date))) return record;
    } else {
      next = entries.filter((entry) => entry.date !== action.date);
      if (next.length === entries.length) return record;
    }
    const revision = record.revision;
    if (next.length) record.ledger = next; else delete record.ledger;
    record.revision++;
    record.updatedAt = new Date().toISOString();
    this.repository.save(record, revision);
    return structuredClone(record);
  }
  create(principal: TaskPrincipal, raw: unknown) {
    this.authorize(principal, true);
    const parsed = createAnalysisSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", taskValidationMessage(parsed.error));
    const mode = parsed.data.mode ?? "mock";
    const key = `${principal.ownerId}:${principal.workspaceId}:${parsed.data.requestId}`;
    const digest = createHmac("sha256", this.repository.secret).update(JSON.stringify({ input: parsed.data.input, mode })).digest("hex");
    const previous = this.repository.request(key);
    if (previous) {
      if (previous.digest !== digest) throw new TaskError(409, "REQUEST_CONFLICT", "ID permintaan sudah dipakai untuk input berbeda.");
      if (previous.id === null) throw new TaskError(409, "REQUEST_RETIRED", "Permintaan pernah diproses, tetapi proyeknya telah dihapus atau tidak termasuk cadangan yang dipulihkan. Buat analisis baru jika ingin memproses ulang.");
      return this.get(principal, previous.id);
    }
    if (this.limit !== null && this.page(principal).counts.total >= this.limit) throw new TaskError(409, "ANALYSIS_LIMIT", "Demo dibatasi sepuluh analisis per sesi.");
    if (mode !== "mock" && parsed.data.allowExternalAI !== true) throw new TaskError(422, "AI_CONSENT_REQUIRED", `Setujui pengiriman profil usaha dan ketentuan ${ANALYSIS_MODE_LABELS[mode]} sebelum melanjutkan.`);
    if (mode !== "mock") configuredBusinessExecutor(mode);
    const safe = analysisInputSchema.safeParse(redact(parsed.data.input));
    if (!safe.success) throw new TaskError(422, "REDACTED_INPUT_INVALID", "Input setelah penyamaran tidak sesuai batas schema. Kurangi panjang data.");
    const now = new Date().toISOString();
    const record: Analysis = {
      id: randomUUID(), ownerId: principal.ownerId, workspaceId: principal.workspaceId, version: ANALYSIS_VERSION,
      createdAt: now, updatedAt: now, revision: 1, mode, input: safe.data,
      title: safe.data.initialIdea || safe.data.interests, status: "queued", planStatus: "not_started",
      result: null, selectedIdeaId: null, plan: null, activePlanVersion: null, planVersions: [], error: null, planError: null, attempts: [],
      audit: [{ at: now, actor: principal.ownerId, event: "Analisis dibuat; input disamarkan sebelum disimpan" }],
    };
    this.prepareAttempt(record, "analysis");
    this.repository.insert(record, key, digest);
    this.schedule(record);
    return structuredClone(record);
  }
  action(principal: TaskPrincipal, id: string, raw: unknown) {
    const record = this.owned(principal, id, true);
    const parsed = analysisActionSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", taskValidationMessage(parsed.error));
    const revision = record.revision;
    if (revision !== parsed.data.revision) throw new TaskError(409, "STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.");
    this.assertIdle(record);
    if (record.audit.length >= ANALYSIS_ACTION_LIMIT) throw new TaskError(409, "ACTION_LIMIT", "Batas perubahan analisis tercapai.");
    const action = parsed.data;
    if (action.action === "delete-idea") {
      if (record.status !== "completed" || !record.result?.ideas.some((idea) => idea.id === action.ideaId)) {
        throw new TaskError(409, "IDEA_UNAVAILABLE", "Ide tidak tersedia atau sudah dihapus. Muat ulang analisis.");
      }
      record.result.ideas = record.result.ideas.filter((idea) => idea.id !== action.ideaId);
      record.planVersions = record.planVersions.filter((entry) => entry.plan.ideaId !== action.ideaId);
      if (record.financials) record.financials = record.financials.filter((sheet) => sheet.ideaId !== action.ideaId);
      if (promotionFor(record, action.ideaId)) {
        const kept = promotionsOf(record).filter((entry) => entry.input.sourceIdeaId !== action.ideaId);
        delete record.promotion;
        if (kept.length) record.promotions = kept; else delete record.promotions;
      }
      record.deletedIdeaIds = [...(record.deletedIdeaIds ?? []), action.ideaId];
      if (record.selectedIdeaId === action.ideaId) {
        record.selectedIdeaId = null; record.plan = null; record.activePlanVersion = null;
        record.planStatus = "not_started"; record.planError = null;
      }
      this.touch(record, `Ide ${action.ideaId} beserta rencana, rincian biaya dan desain terkait dihapus pengguna; ide lain dan percobaan AI dipertahankan`, principal.ownerId);
      this.repository.save(record, revision);
    } else if (action.action === "promotion") {
      if (record.status !== "completed" || !record.result || (action.input.sourceIdeaId !== null && !record.result.ideas.some((idea) => idea.id === action.input.sourceIdeaId))) {
        throw new TaskError(409, "PROMOTION_SOURCE_UNAVAILABLE", "Pilih proyek selesai dan ide yang masih tersimpan sebagai sumber desain.");
      }
      // Public business contacts are intentional; credentials are still masked and no provider receives this copy.
      const { photo, ...copy } = action.input; // Foto base64 divalidasi ketat oleh skema; tidak berisi teks yang perlu disamarkan.
      const safe = promotionInputSchema.safeParse({ ...(redact(copy, redactCredentials) as object), ...(photo !== undefined ? { photo } : {}) });
      if (!safe.success) throw new TaskError(422, "REDACTED_INPUT_INVALID", "Desain setelah penyamaran rahasia tidak valid. Periksa teks dan ukurannya.");
      const existing = promotionFor(record, safe.data.sourceIdeaId);
      if (existing && JSON.stringify(existing.input) === JSON.stringify(safe.data)) return record;
      const others = promotionsOf(record).filter((entry) => entry.input.sourceIdeaId !== safe.data.sourceIdeaId);
      this.touch(record, `Desain promosi ${safe.data.sourceIdeaId ?? "profil proyek"} dan ukuran poster/spanduk disimpan pengguna; tanpa panggilan AI`, principal.ownerId);
      delete record.promotion;
      record.promotions = [...others, { updatedAt: record.updatedAt, input: safe.data }];
      this.repository.save(record, revision);
    } else if (action.action === "finance") {
      if (record.status !== "completed" || !record.result?.ideas.some((idea) => idea.id === action.ideaId)) {
        throw new TaskError(409, "IDEA_UNAVAILABLE", "Perhitungan hanya dapat ditambahkan pada ide analisis yang selesai.");
      }
      const safe = financialInputSchema.safeParse(redact(action.input));
      if (!safe.success) throw new TaskError(422, "REDACTED_INPUT_INVALID", "Rincian biaya setelah penyamaran tidak valid. Periksa isian sebelum menyimpan.");
      const previous = record.financials?.find((sheet) => sheet.ideaId === action.ideaId);
      if (previous && JSON.stringify(previous.input) === JSON.stringify(safe.data)) return record;
      this.touch(record, `Rincian biaya, target penjualan dan observasi lokasi ${action.ideaId} disimpan pengguna; tanpa panggilan AI`, principal.ownerId);
      record.financials = [...(record.financials ?? []).filter((sheet) => sheet.ideaId !== action.ideaId),
        { ideaId: action.ideaId, updatedAt: record.updatedAt, input: safe.data }];
      this.repository.save(record, revision);
    } else if (action.action === "select") {
      const ideaId = action.ideaId;
      if (record.status !== "completed" || !record.result?.ideas.some((idea) => idea.id === ideaId)) throw new TaskError(409, "IDEA_UNAVAILABLE", "Pilih ide dari hasil analisis yang selesai.");
      if (record.selectedIdeaId === ideaId) return record;
      const saved = record.planVersions.findLast((entry) => entry.plan.ideaId === ideaId);
      record.selectedIdeaId = ideaId;
      record.plan = saved ? structuredClone(saved.plan) : null;
      record.activePlanVersion = saved?.version ?? null;
      record.planError = null;
      record.planStatus = saved ? "completed" : "not_started";
      this.touch(record, saved
        ? `Ide dipilih; rencana versi ${saved.version} diaktifkan kembali tanpa eksekusi model`
        : "Ide dipilih; rencana sebelumnya tetap tersedia di arsip", principal.ownerId);
      this.repository.save(record, revision);
    } else {
      if (!isActiveAnalysisMode(record.mode)) throw new TaskError(409, "ANALYSIS_MODE_RETIRED", RETIRED_ANALYSIS_MODE_MESSAGE);
      const operation = action.action === "retry" ? "analysis" : "plan";
      if (operation === "analysis" ? record.status !== "failed"
        : record.status !== "completed" || !record.selectedIdeaId || !["not_started", "failed"].includes(record.planStatus)) {
        throw new TaskError(409, "INVALID_TRANSITION", "Tindakan tidak tersedia pada status ini.");
      }
      if (record.attempts.filter((attempt) => attempt.operation === operation).length >= ANALYSIS_ATTEMPT_LIMIT) throw new TaskError(409, "ATTEMPT_LIMIT", "Maksimal tiga percobaan untuk analisis atau rencana.");
      if (record.mode !== "mock" && action.allowExternalAI !== true) throw new TaskError(422, "AI_CONSENT_REQUIRED", `Konfirmasi pengiriman data dan ketentuan ${ANALYSIS_MODE_LABELS[record.mode]} untuk percobaan ini.`);
      if (record.mode !== "mock") configuredBusinessExecutor(record.mode);
      this.touch(record, `${operation} diminta operator`, principal.ownerId);
      this.prepareAttempt(record, operation);
      this.repository.save(record, revision);
      this.schedule(record);
    }
    return structuredClone(record);
  }
  private prepareAttempt(record: Analysis, operation: AnalysisOperation) {
    const model = record.mode === "copilot" ? copilotAIStatus().model : undefined;
    if (operation === "analysis") { record.status = "queued"; record.error = null; }
    else { record.planStatus = "queued"; record.planError = null; }
    record.attempts.push({
      operation, status: "queued", startedAt: null, finishedAt: null, error: null,
      correlationId: requestContext.getStore()?.correlationId ?? randomUUID(),
      ...(model ? { model, policyVersion: BUSINESS_ANALYSIS_POLICY_VERSION } : {}),
    });
    if (record.mode === "copilot") record.audit.push({
      at: new Date().toISOString(), actor: record.ownerId, event: `Persetujuan pengiriman data GitHub Copilot, izin akun/organisasi dan penggunaan kuota/biaya: ${operation}; model ${model}; policy ${BUSINESS_ANALYSIS_POLICY_VERSION}`,
    });
  }
  private schedule(record: Analysis) {
    const controller = new AbortController();
    const timer = setTimeout(() => { void this.execute(record, controller); }, 0);
    this.active.set(record.id, { controller, timer });
  }
  private async execute(record: Analysis, controller: AbortController) {
    const principal: TaskPrincipal = { ownerId: record.ownerId, workspaceId: record.workspaceId, role: "operator" };
    const attemptIndex = record.attempts.length - 1;
    const attempt = record.attempts[attemptIndex];
    try {
      this.authorize(principal);
      if (controller.signal.aborted || this.active.get(record.id)?.controller !== controller) return;
      const revision = record.revision;
      attempt.startedAt = new Date().toISOString(); attempt.status = "running";
      if (attempt.operation === "analysis") record.status = "running"; else record.planStatus = "running";
      this.touch(record, `${attempt.operation} ${record.mode.toUpperCase()} berjalan`);
      this.repository.save(record, revision);
      const raw = await withStepDeadline(record.mode === "mock" ? 5000 : COPILOT_DEADLINE_MS, controller.signal,
        (signal) => this.executor(attempt.operation, structuredClone(record), signal));
      this.authorize(principal);
      if (controller.signal.aborted || this.active.get(record.id)?.controller !== controller) return;
      const candidate = structuredClone(record);
      if (attempt.operation === "analysis") { candidate.result = opportunityResultSchema.parse(redact(raw)); candidate.status = "completed"; }
      else {
        candidate.plan = businessPlanSchema.parse(redact(raw));
        candidate.planStatus = "completed";
        candidate.activePlanVersion = candidate.attempts.filter((attempt) => attempt.operation === "plan" && attempt.status === "completed").length + 1;
        candidate.planVersions.push({
          version: candidate.activePlanVersion,
          attemptNumber: candidate.attempts.filter((item) => item.operation === "plan").length,
          createdAt: new Date().toISOString(), plan: structuredClone(candidate.plan),
        });
      }
      candidate.attempts[attemptIndex].status = "completed";
      candidate.attempts[attemptIndex].finishedAt = new Date().toISOString();
      this.touch(candidate, `${attempt.operation} selesai; hasil backend disimpan untuk ditinjau manusia`);
      if (!analysisSchema.safeParse(candidate).success) throw new AgentRunError("INVALID_OUTPUT", "Hasil tidak sesuai ide, modal atau kontrak analisis.");
      this.repository.save(candidate, record.revision);
      appLogger.info("Hasil analisis disimpan", { analysisId: record.id, operation: attempt.operation, correlationId: attempt.correlationId, mode: record.mode });
    } catch (error) {
      if (controller.signal.aborted || this.active.get(record.id)?.controller !== controller) return;
      if (error instanceof AnalysisStorageError) { this.failStorage(error, record.id); return; }
      const failure = error instanceof AgentRunError || error instanceof WorkflowExecutionError
        ? { code: error.code, message: error.message }
        : { code: "ANALYSIS_FAILED", message: "Pemrosesan gagal atau output tidak sesuai schema. Tidak ada hasil sukses yang disimpan." };
      try {
        const current = this.repository.get(record.id);
        if (!current) throw new AnalysisStorageError("STORAGE_INVALID", "Analisis aktif tidak ditemukan di penyimpanan.");
        const revision = current.revision;
        current.attempts[attemptIndex].status = "failed";
        current.attempts[attemptIndex].error = failure;
        current.attempts[attemptIndex].finishedAt = new Date().toISOString();
        if (attempt.operation === "analysis") { current.status = "failed"; current.error = failure; }
        else { current.planStatus = "failed"; current.planError = failure; }
        this.touch(current, `${attempt.operation} gagal: ${failure.code}`);
        this.repository.save(current, revision);
        appLogger.warn("Pemrosesan analisis gagal", { analysisId: record.id, operation: attempt.operation, correlationId: attempt.correlationId, code: failure.code });
      } catch (storageError) { this.failStorage(storageError, record.id); }
    } finally {
      if (this.active.get(record.id)?.controller === controller) this.active.delete(record.id);
    }
  }
  private failStorage(error: unknown, id: string) {
    this.fault = error instanceof AnalysisStorageError ? error : new AnalysisStorageError("STORAGE_UNAVAILABLE", "Status pemrosesan tidak dapat disimpan. Periksa database lalu mulai ulang aplikasi.");
    appLogger.error("Status analisis tidak dapat disimpan; pemrosesan dihentikan", { analysisId: id, code: this.fault.code });
  }
  recoverInterrupted() {
    try { for (const record of this.repository.unfinished()) {
      const revision = record.revision;
      const failure = { code: "PROCESS_INTERRUPTED", message: "Proses terputus sebelum hasil tersimpan. Tidak diulang otomatis. Periksa riwayat sebelum mencoba lagi." };
      for (const attempt of record.attempts) {
        if (attempt.status !== "queued" && attempt.status !== "running") continue;
        attempt.status = "failed"; attempt.finishedAt = new Date().toISOString(); attempt.error = failure;
      }
      if (["queued", "running"].includes(record.status)) { record.status = "failed"; record.error = failure; }
      if (["queued", "running"].includes(record.planStatus)) { record.planStatus = "failed"; record.planError = failure; }
      this.touch(record, "Pemulihan: proses terputus ditandai gagal; tidak ada eksekusi ulang otomatis");
      this.repository.save(record, revision);
      appLogger.warn("Proses analisis terputus dipulihkan", { analysisId: record.id, code: failure.code });
    } } catch (error) {
      this.fault = error instanceof AnalysisStorageError ? error : new AnalysisStorageError("STORAGE_UNAVAILABLE", "Pemulihan proses tidak dapat disimpan. Periksa database lalu mulai ulang aplikasi.");
      appLogger.error("Pemulihan analisis terhenti", { code: this.fault.code });
      throw this.fault;
    }
  }
  async maintenance<T>(work: () => Promise<T>): Promise<T> {
    if (this.fault) throw this.fault;
    if (this.maintenanceActive || this.active.size || this.repository.unfinished().length) {
      throw new TaskError(409, "STORAGE_BUSY", "Tunggu seluruh analisis dan rencana selesai sebelum memulihkan cadangan.");
    }
    this.maintenanceActive = true;
    try { return await work(); } finally { this.maintenanceActive = false; }
  }
  dispose() {
    for (const active of this.active.values()) { clearTimeout(active.timer); active.controller.abort(); }
    this.active.clear(); this.repository.close();
  }
}
const shared = globalThis as typeof globalThis & { rintisAnalysisStore?: AnalysisStore };
export const analysisStore = shared.rintisAnalysisStore ??= new AnalysisStore();
