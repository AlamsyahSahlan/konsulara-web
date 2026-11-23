import { z } from "zod";
import { canReadTask, principalSchema } from "@/features/tasks/task-contract";
import { financialInputSchema, financialWorksheetSchema } from "@/features/analyses/finance-contract";
import { promotionInputSchema, promotionSchema } from "@/features/promotions/promotion-contract";
import { LEDGER_MAX_ENTRIES, ledgerEntrySchema } from "@/features/ledger/ledger-contract";

const text = (max = 600) => z.string().trim().min(1).max(max);
const notes = z.array(text()).min(1).max(5);
export const ANALYSIS_VERSION = "1.7.0";
export const analysisModeSchema = z.enum(["mock", "openai", "gemini", "copilot"]);
export type AnalysisMode = z.infer<typeof analysisModeSchema>;
// Provenance arsip tidak diubah ketika pilihan pemrosesan aktif dibatasi.
export const activeAnalysisModeSchema = z.enum(["mock", "copilot"]);
export type ActiveAnalysisMode = z.infer<typeof activeAnalysisModeSchema>;
export function isActiveAnalysisMode(mode: AnalysisMode): mode is ActiveAnalysisMode {
  return mode === "mock" || mode === "copilot";
}
export const RETIRED_ANALYSIS_MODE_MESSAGE = "Provider asal analisis ini tidak lagi digunakan. Hasil lama tetap tersedia. Buat analisis baru dari input ini dengan MOCK atau Copilot SDK untuk pemrosesan berikutnya.";
export const ANALYSIS_MODE_LABELS = { mock: "MOCK", openai: "OpenAI", gemini: "Gemini", copilot: "Copilot" };
export const ANALYSIS_AI_CONSENT = {
  copilot: "Saya diizinkan memakai akun/kuota Copilot ini dan setuju data contoh usaha dikirim melalui GitHub Copilot. Pemakaian mengikuti kuota, biaya dan kebijakan akun/organisasi; tidak memuat data sensitif.",
};
export const ANALYSIS_LIMIT = 10;
export const ANALYSIS_ATTEMPT_LIMIT = 3;
export const ANALYSIS_ACTION_LIMIT = 80;
export const ANALYSIS_PAGE_SIZE = 25;
export const analysisStorageSchema = z.enum(["server-memory-demo", "sqlite-local"]);
export type AnalysisStorage = z.infer<typeof analysisStorageSchema>;
export const ANALYSIS_STATUSES = ["queued", "running", "completed", "failed"] as const;
export const ANALYSIS_LABELS = { queued: "Menunggu", running: "Berjalan", completed: "Selesai", failed: "Gagal", not_started: "Belum dibuat" };
export const PURPOSE_LABELS = { discover: "Cari ide usaha baru", develop: "Kembangkan ide yang sudah ada" };
export const BUSINESS_MODEL_LABELS = {
  undecided: "Belum tahu", production: "Produksi sendiri", reseller: "Reseller",
  on_demand: "Pesanan / pre-order", service: "Jasa", other: "Lainnya",
};
export const analysisInputSchema = z.strictObject({
  purpose: z.enum(["discover", "develop"]).default("discover"),
  businessStatus: z.enum(["starting", "existing"]), capital: z.number().min(0).max(1e12),
  businessModel: z.enum(["undecided", "production", "reseller", "on_demand", "service", "other"]).default("undecided"),
  unitCost: z.number().min(0).max(1e12).nullable().default(null),
  unitPrice: z.number().min(0).max(1e12).nullable().default(null),
  interests: text(500), location: text(500), targetCustomers: text(500), resources: text(1000),
  constraints: z.string().trim().max(1000), initialIdea: z.string().trim().max(1000), dataAllowed: z.literal(true),
}).superRefine((input, ctx) => {
  if (input.purpose === "develop" && !input.initialIdea) ctx.addIssue({ code: "custom", path: ["initialIdea"], message: "Jelaskan ide usaha yang ingin dikembangkan." });
});
export type AnalysisInput = z.infer<typeof analysisInputSchema>;
const money = z.number().min(0).max(1e12);
const budgetLine = z.strictObject({ item: text(120), amount: money });
const units = z.number().min(0).max(1e7);
// Angka di sini adalah asumsi yang diberi label; laba, margin dan titik impas dihitung aplikasi dari angka ini.
export const blueprintSchema = z.strictObject({
  unit: text(40), sellingPrice: money, variableCost: money,
  monthlyUnits: z.strictObject({ low: units, base: units, high: units }),
  startupBudget: z.array(budgetLine).min(3).max(8),
  monthlyFixed: z.array(budgetLine).max(6),
  timeline: z.array(z.strictObject({ phase: text(80), period: text(40), activities: z.array(text(200)).min(1).max(4) })).min(3).max(5),
  promotion: z.array(text(200)).min(2).max(4),
  successTargets: z.array(z.strictObject({ metric: text(100), target: text(100) })).min(2).max(4),
  strengths: z.array(text(200)).min(2).max(4),
});
export type Blueprint = z.infer<typeof blueprintSchema>;
// Strategi pemasaran per ide; rupiah per kanal dihitung aplikasi dari monthlyBudget dan budgetShare (persen).
export const marketingSchema = z.strictObject({
  positioning: text(300), monthlyBudget: money,
  segments: z.array(z.strictObject({ name: text(80), need: text(200), message: text(200) })).min(1).max(3),
  channels: z.array(z.strictObject({ channel: text(80), why: text(200), tactics: z.array(text(160)).min(1).max(3), budgetShare: z.number().min(0).max(100) })).min(2).max(5),
  offers: z.array(text(200)).min(1).max(3),
  calendar: z.array(z.strictObject({ week: text(30), focus: text(100), actions: z.array(text(160)).min(1).max(4) })).length(4),
  metrics: z.array(z.strictObject({ metric: text(100), target: text(100) })).min(2).max(4),
});
export type Marketing = z.infer<typeof marketingSchema>;
export const ideaSchema = z.strictObject({
  id: z.enum(["idea-1", "idea-2", "idea-3"]), title: text(150), description: text(),
  rationale: text(), estimatedCapital: z.number().min(0).max(1e12),
  assumptions: notes, risks: notes, validationSteps: notes,
  blueprint: blueprintSchema.optional(),
  marketing: marketingSchema.optional(),
});
export type Idea = z.infer<typeof ideaSchema>;
export const opportunityResultSchema = z.strictObject({
  summary: text(1200), ideas: z.array(ideaSchema).min(1).max(3), limitations: notes,
});
// Schema yang diminta dari model Copilot: tanpa blueprint dan marketing. Keduanya opsional pada data tersimpan, tetapi
// bila ikut diminta, schema keluaran terstruktur terlalu besar bagi model Claude ("compiled grammar is too large")
// dan keluarannya melewati batas waktu 30 detik.
export const copilotOpportunityResultSchema = opportunityResultSchema.extend({
  ideas: z.array(ideaSchema.omit({ blueprint: true, marketing: true })).min(1).max(3),
});
const storedOpportunityResultSchema = opportunityResultSchema.extend({ ideas: z.array(ideaSchema).max(3) });
const ideaSummarySchema = ideaSchema.pick({ id: true, title: true });
export const businessPlanSchema = z.strictObject({
  ideaId: ideaSchema.shape.id, title: text(150), overview: text(1200),
  customers: text(), offer: text(), channels: notes, firstSteps: notes,
  costs: z.array(z.strictObject({ item: text(150), estimate: z.number().min(0).max(1e12) })).min(1).max(8),
  assumptions: notes, risks: notes, limitations: notes,
});
export type OpportunityResult = z.infer<typeof opportunityResultSchema>;
export type BusinessPlan = z.infer<typeof businessPlanSchema>;
const planVersionSchema = z.strictObject({
  version: z.number().int().min(1).max(ANALYSIS_ATTEMPT_LIMIT),
  attemptNumber: z.number().int().min(1).max(ANALYSIS_ATTEMPT_LIMIT),
  createdAt: z.iso.datetime(),
  plan: businessPlanSchema,
});
export const createAnalysisSchema = z.strictObject({
  requestId: z.string().uuid(), input: analysisInputSchema, mode: activeAnalysisModeSchema.optional(), allowExternalAI: z.boolean().optional(),
});
export const analysisActionSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("promotion"), revision: z.number().int().positive(), input: promotionInputSchema }),
  z.strictObject({ action: z.literal("delete-idea"), ideaId: ideaSchema.shape.id, revision: z.number().int().positive() }),
  z.strictObject({ action: z.literal("finance"), ideaId: ideaSchema.shape.id, revision: z.number().int().positive(), input: financialInputSchema }),
  z.strictObject({ action: z.literal("select"), ideaId: ideaSchema.shape.id, revision: z.number().int().positive() }),
  z.strictObject({ action: z.enum(["plan", "retry"]), revision: z.number().int().positive(), allowExternalAI: z.boolean().optional() }),
]);
export const deleteProjectSchema = z.strictObject({ revision: z.number().int().positive(), confirmed: z.literal(true) });
export const deletedProjectSchema = z.strictObject({ id: z.string().uuid(), deleted: z.literal(true) });
const errorSchema = z.strictObject({ code: z.string(), message: z.string() });
const summaryFields = {
  id: z.string().uuid(), ownerId: z.string().uuid(), workspaceId: z.string().uuid(),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), revision: z.number().int().positive(),
  version: z.enum(["1.2.0", "1.3.0", "1.4.0", "1.5.0", "1.6.0", ANALYSIS_VERSION]), mode: analysisModeSchema,
  status: z.enum(ANALYSIS_STATUSES), planStatus: z.enum(["not_started", ...ANALYSIS_STATUSES]),
  selectedIdeaId: ideaSchema.shape.id.nullable(), title: z.string(),
};
export const analysisSummarySchema = z.strictObject({ ...summaryFields, ideas: z.array(ideaSummarySchema).max(3) });
type PromotionRecord = z.infer<typeof promotionSchema>;
// Desain lama disimpan tunggal di `promotion`; desain baru satu per ide di `promotions` (null = profil proyek).
export const promotionsOf = (value: { promotion?: PromotionRecord; promotions?: PromotionRecord[] }): PromotionRecord[] =>
  value.promotions ?? (value.promotion ? [value.promotion] : []);
export const promotionFor = (value: { promotion?: PromotionRecord; promotions?: PromotionRecord[] }, ideaId: Idea["id"] | null) =>
  promotionsOf(value).find((entry) => entry.input.sourceIdeaId === ideaId);
export const analysisSchema = z.strictObject({
  ...summaryFields, input: analysisInputSchema, result: storedOpportunityResultSchema.nullable(),
  plan: businessPlanSchema.nullable(), error: errorSchema.nullable(), planError: errorSchema.nullable(),
  activePlanVersion: z.number().int().positive().nullable(),
  planVersions: z.array(planVersionSchema).max(ANALYSIS_ATTEMPT_LIMIT),
  financials: z.array(financialWorksheetSchema).max(3).optional(),
  promotion: promotionSchema.optional(),
  promotions: z.array(promotionSchema).max(4).optional(),
  ledger: z.array(ledgerEntrySchema).max(LEDGER_MAX_ENTRIES).optional(),
  deletedIdeaIds: z.array(ideaSchema.shape.id).max(3).optional(),
  attempts: z.array(z.strictObject({
    operation: z.enum(["analysis", "plan"]), startedAt: z.iso.datetime().nullable(), finishedAt: z.iso.datetime().nullable(),
    status: z.enum(ANALYSIS_STATUSES), error: errorSchema.nullable(), correlationId: z.string().uuid(),
    model: z.string().max(100).optional(), policyVersion: z.string().max(100).optional(),
  })).max(6),
  audit: z.array(z.strictObject({ at: z.iso.datetime(), event: z.string(), actor: z.string() })).max(100),
}).superRefine((value, ctx) => {
  const designs = promotionsOf(value);
  if (designs.length && (value.status !== "completed" || value.result === null ||
    new Set(designs.map((entry) => entry.input.sourceIdeaId)).size !== designs.length ||
    designs.some((entry) => entry.input.sourceIdeaId !== null && !value.result?.ideas.some((idea) => idea.id === entry.input.sourceIdeaId)))) {
    ctx.addIssue({ code: "custom", path: ["promotions"], message: "Desain harus unik per ide dan berasal dari proyek selesai dan ide yang masih tersimpan." });
  }
  if (value.ledger && (value.status !== "completed" || new Set(value.ledger.map((entry) => entry.date)).size !== value.ledger.length)) {
    ctx.addIssue({ code: "custom", path: ["ledger"], message: "Catatan harian hanya untuk proyek selesai dan satu catatan per tanggal." });
  }
  const deleted = value.deletedIdeaIds ?? [];
  if (deleted.length && (value.status !== "completed" || value.result === null ||
    new Set(deleted).size !== deleted.length || deleted.some((id) => value.result?.ideas.some((idea) => idea.id === id)))) {
    ctx.addIssue({ code: "custom", path: ["deletedIdeaIds"], message: "Penanda penghapusan harus unik dan tidak boleh memuat ide yang masih tersimpan." });
  }
  if (value.result?.ideas.length === 0 && !deleted.length) {
    ctx.addIssue({ code: "custom", path: ["result", "ideas"], message: "Hasil kosong hanya sah setelah seluruh ide dihapus pengguna." });
  }
  if (value.financials && (new Set(value.financials.map((sheet) => sheet.ideaId)).size !== value.financials.length ||
    value.financials.some((sheet) => !value.result?.ideas.some((idea) => idea.id === sheet.ideaId)))) {
    ctx.addIssue({ code: "custom", path: ["financials"], message: "Perhitungan harus unik dan berasal dari ide pada analisis ini." });
  }
  if (value.status === "completed" && value.result === null) ctx.addIssue({ code: "custom", message: "Hasil selesai wajib tersedia." });
  if (value.result && (new Set(value.result.ideas.map((idea) => idea.id)).size !== value.result.ideas.length || value.result.ideas.some((idea) => idea.estimatedCapital > value.input.capital))) ctx.addIssue({ code: "custom", message: "Ide duplikat atau modal melebihi input." });
  if (value.result?.ideas.some((idea) => idea.blueprint && (idea.blueprint.startupBudget.reduce((sum, row) => sum + row.amount, 0) > idea.estimatedCapital + 0.5
    || idea.blueprint.monthlyUnits.low > idea.blueprint.monthlyUnits.base || idea.blueprint.monthlyUnits.base > idea.blueprint.monthlyUnits.high))) {
    ctx.addIssue({ code: "custom", message: "Anggaran awal melebihi alokasi ide atau urutan skenario penjualan tidak valid." });
  }
  if (value.result?.ideas.some((idea) => idea.marketing && (idea.marketing.monthlyBudget > idea.estimatedCapital + 0.5
    || Math.abs(idea.marketing.channels.reduce((sum, row) => sum + row.budgetShare, 0) - 100) > 1))) {
    ctx.addIssue({ code: "custom", message: "Anggaran pemasaran melebihi alokasi ide atau pembagian kanal tidak berjumlah 100 persen." });
  }
  if (value.selectedIdeaId && !value.result?.ideas.some((idea) => idea.id === value.selectedIdeaId)) ctx.addIssue({ code: "custom", message: "Ide tidak berasal dari hasil analisis." });
  if (value.planStatus === "completed" && value.plan === null) ctx.addIssue({ code: "custom", message: "Rencana selesai wajib tersedia." });
  if (value.plan && (value.plan.ideaId !== value.selectedIdeaId || value.plan.costs.reduce((sum, cost) => sum + cost.estimate, 0) > value.input.capital)) ctx.addIssue({ code: "custom", message: "Rencana tidak sesuai ide/modal." });
  const planAttempts = value.attempts.filter((attempt) => attempt.operation === "plan");
  if (value.planVersions.some((entry, index) => {
    const expectedVersion = deleted.length ? planAttempts.slice(0, entry.attemptNumber).filter((attempt) => attempt.status === "completed").length : index + 1;
    return entry.version !== expectedVersion ||
      (deleted.length > 0 && planAttempts[entry.attemptNumber - 1]?.status !== "completed") ||
      (index > 0 && (entry.attemptNumber <= value.planVersions[index - 1].attemptNumber || entry.version <= value.planVersions[index - 1].version)) ||
      !value.result?.ideas.some((idea) => idea.id === entry.plan.ideaId) ||
      entry.plan.costs.reduce((sum, cost) => sum + cost.estimate, 0) > value.input.capital;
  })) ctx.addIssue({ code: "custom", message: "Arsip rencana tidak sesuai urutan, ide atau modal." });
  const active = value.planVersions.find((entry) => entry.version === value.activePlanVersion);
  if (value.plan
    ? !active || value.planStatus !== "completed" || JSON.stringify(active.plan) !== JSON.stringify(value.plan)
    : value.activePlanVersion !== null
  ) ctx.addIssue({ code: "custom", message: "Rencana aktif tidak sesuai versi tersimpan." });
});
export type Analysis = z.infer<typeof analysisSchema>;
export type AnalysisSummary = z.infer<typeof analysisSummarySchema>;
export const analysisQuerySchema = z.strictObject({
  q: z.string().trim().max(150).default(""),
  status: z.enum(["all", ...ANALYSIS_STATUSES]).default("all"),
  sort: z.enum(["newest", "oldest", "updated", "title"]).default("newest"),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
export type AnalysisQuery = z.infer<typeof analysisQuerySchema>;
export const analysisPageFields = {
  pagination: z.strictObject({
    page: z.number().int().positive(), pageSize: z.literal(ANALYSIS_PAGE_SIZE),
    total: z.number().int().nonnegative(), totalPages: z.number().int().positive(),
  }),
  counts: z.strictObject({
    total: z.number().int().nonnegative(), pending: z.number().int().nonnegative(),
    completed: z.number().int().nonnegative(), failed: z.number().int().nonnegative(),
    mock: z.number().int().nonnegative(), openai: z.number().int().nonnegative(), gemini: z.number().int().nonnegative(),
    copilot: z.number().int().nonnegative(),
  }),
};
export const analysisPageSchema = z.strictObject({
  analyses: z.array(analysisSummarySchema).max(ANALYSIS_PAGE_SIZE), ...analysisPageFields,
});
export type AnalysisPage = z.infer<typeof analysisPageSchema>;
export const analysisDetailSchema = z.strictObject({
  principal: principalSchema, analysis: analysisSchema, storage: analysisStorageSchema,
}).refine((value) => canReadTask(value.principal, value.analysis), "Analisis di luar akses sesi.");
export const analysisListSchema = z.strictObject({
  principal: principalSchema, analyses: z.array(analysisSummarySchema).max(ANALYSIS_PAGE_SIZE),
  storage: analysisStorageSchema, limit: z.number().int().positive().nullable(), ...analysisPageFields,
}).refine((value) => value.analyses.every((item) => canReadTask(value.principal, item)), "Riwayat di luar akses sesi.");
