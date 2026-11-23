import { z } from "zod";
import { AGENT_CATALOG } from "@/features/agent-registry/catalog";
import { analystInputSchema, analystOutputSchema, reportInputSchema, reportOutputSchema, supportOutputSchema } from "@/features/agent-registry/registry";
import { executionModeSchema, runResponseSchema } from "@/features/agent-registry/run-contract";
import { canReadTask, principalSchema, type TaskPrincipal } from "@/features/tasks/task-contract";

export const WORKFLOW_VERSION = "1.0.0";
export const WORKFLOW_NAME = "Evaluasi pesan pelanggan";
export const STEP_IDS = ["receive", "validate", "redact", "classify", "aggregate", "report", "review"] as const;
export type StepId = typeof STEP_IDS[number];
export const RUN_STATUSES = ["queued", "running", "needs_review", "completed", "failed", "cancelled"] as const;
export const STEP_STATUSES = ["pending", "running", "succeeded", "failed", "blocked", "cancelled"] as const;
export const STATUS_LABELS: Record<typeof RUN_STATUSES[number] | typeof STEP_STATUSES[number], string> = {
  queued: "Antrean", pending: "Menunggu dependency", running: "Berjalan", succeeded: "Berhasil",
  failed: "Gagal", blocked: "Terblokir", cancelled: "Dibatalkan",
  needs_review: "Perlu ditinjau", completed: "Selesai",
};
export const STEP_DEFINITIONS: readonly {
  id: StepId; name: string; dependencies: readonly StepId[]; timeoutMs: number; maxAttempts: number;
  agentId: typeof AGENT_CATALOG[number]["id"] | null;
}[] = [
  { id: "receive", name: "Menerima data", dependencies: [], timeoutMs: 1000, maxAttempts: 1, agentId: null },
  { id: "validate", name: "Validasi format dan akses", dependencies: ["receive"], timeoutMs: 1000, maxAttempts: 1, agentId: null },
  { id: "redact", name: "Minimisasi data sensitif", dependencies: ["validate"], timeoutMs: 1000, maxAttempts: 1, agentId: null },
  { id: "classify", name: "Klasifikasi pesan pelanggan", dependencies: ["redact"], timeoutMs: 30000, maxAttempts: 3, agentId: "customer-support" },
  { id: "aggregate", name: "Analisis jumlah per kategori", dependencies: ["classify"], timeoutMs: 6000, maxAttempts: 3, agentId: "data-analyst" },
  { id: "report", name: "Menyusun laporan bersumber", dependencies: ["classify", "aggregate"], timeoutMs: 6000, maxAttempts: 3, agentId: "report-generator" },
  { id: "review", name: "Menyiapkan tinjauan manusia", dependencies: ["report"], timeoutMs: 1000, maxAttempts: 1, agentId: null },
];

export const workflowInputSchema = z.strictObject({
  title: z.string().trim().min(1).max(150),
  businessContext: z.string().trim().min(1).max(1000),
  messages: z.array(z.string().trim().min(1).max(1000)).min(1).max(5),
  dataAllowed: z.literal(true),
});
export type WorkflowInput = z.infer<typeof workflowInputSchema>;
export const createWorkflowSchema = z.strictObject({ requestId: z.string().uuid(), input: workflowInputSchema, mode: executionModeSchema.optional() });
export const workflowActionSchema = z.strictObject({
  action: z.enum(["retry", "cancel", "approve"]), revision: z.number().int().positive(),
});
export const WORKFLOW_EXAMPLE = {
  businessContext: "Toko kaos online. Semua respons harus ditinjau operator, tidak dikirim otomatis.",
  messages: [
    "Pesanan saya belum sampai. Hubungi contoh@example.test untuk pengecekan.",
    "Berapa harga kaos ukuran L?",
    "Tolong siapkan katalog ukuran yang tersedia.",
  ],
};
const errorSchema = z.strictObject({ code: z.string(), message: z.string(), retryable: z.boolean() });
const date = z.iso.datetime();
export const classificationSchema = z.array(z.strictObject({ messageId: z.string(), result: supportOutputSchema })).min(1).max(5);
const receiptSchema = z.strictObject({ accepted: z.literal(true), messageCount: z.number().int().min(1).max(5), rawStored: z.literal(false) });
const stepInputs = {
  receive: z.strictObject({ messageCount: z.number().int().min(1).max(5), rawStored: z.literal(false) }),
  validate: workflowInputSchema.extend({ receipt: receiptSchema }),
  redact: workflowInputSchema, classify: workflowInputSchema, aggregate: analystInputSchema, report: reportInputSchema, review: reportOutputSchema,
};
const stepOutputs = {
  receive: receiptSchema,
  validate: z.strictObject({ schemaValid: z.literal(true), accessAllowed: z.literal(true), dataAllowed: z.literal(true) }),
  redact: workflowInputSchema, classify: classificationSchema, aggregate: analystOutputSchema, report: reportOutputSchema,
  review: z.strictObject({ status: z.literal("needs_review"), reportStep: z.literal("report"), externalActions: z.literal(false) }),
};
export const stepSchema = z.strictObject({
  id: z.enum(STEP_IDS), name: z.string(), dependencies: z.array(z.enum(STEP_IDS)),
  status: z.enum(STEP_STATUSES), timeoutMs: z.number().positive(), maxAttempts: z.number().int().positive(),
  retryPolicy: z.literal("manual-transient-only"), agentId: z.string().nullable(), agentVersion: z.string().nullable(),
  startedAt: date.nullable(), finishedAt: date.nullable(), input: z.unknown().nullable(), output: z.unknown().nullable(),
  error: errorSchema.nullable(), checkpointKey: z.string().nullable(),
  attempts: z.array(z.strictObject({
    number: z.number().int().positive(), startedAt: date, finishedAt: date.nullable(),
    status: z.enum(["running", "succeeded", "failed", "cancelled"]), error: errorSchema.nullable(),
  })),
  calls: z.array(z.strictObject({
    id: z.string(), key: z.string(), result: runResponseSchema,
  })),
}).superRefine((step, ctx) => {
  if (step.input !== null && !stepInputs[step.id].safeParse(step.input).success) ctx.addIssue({ code: "custom", message: "Input step tidak sesuai kontrak." });
  if ((step.status === "succeeded" || step.output !== null) && !stepOutputs[step.id].safeParse(step.output).success) ctx.addIssue({ code: "custom", message: "Output step tidak sesuai kontrak." });
});
export type WorkflowStep = z.infer<typeof stepSchema>;
const summaryFields = {
  id: z.string().uuid(), ownerId: z.string().uuid(), workspaceId: z.string().uuid(),
  title: z.string(), version: z.literal(WORKFLOW_VERSION), mode: executionModeSchema,
  status: z.enum(RUN_STATUSES), revision: z.number().int().positive(), createdAt: date, updatedAt: date,
  completedSteps: z.number().int().min(0).max(7),
};
export const workflowSummarySchema = z.strictObject(summaryFields);
export type WorkflowSummary = z.infer<typeof workflowSummarySchema>;
export const workflowRunSchema = z.strictObject({
  ...summaryFields, input: workflowInputSchema,
  redaction: z.strictObject({ email: z.number(), phone: z.number(), credential: z.number(), numericId: z.number() }),
  steps: z.array(stepSchema).length(7), output: reportOutputSchema.nullable(), error: errorSchema.nullable(),
  audit: z.array(z.strictObject({ id: z.string().uuid(), at: date, actor: z.string(), event: z.string(), revision: z.number() })),
}).refine((run) => new Set(run.steps.map((step) => step.id)).size === STEP_IDS.length, "Workflow harus memiliki setiap ID step tepat satu kali.");
export type WorkflowRun = z.infer<typeof workflowRunSchema>;
export const workflowListSchema = z.strictObject({
  principal: principalSchema, runs: z.array(workflowSummarySchema), storage: z.literal("server-memory-demo"),
}).refine((data) => data.runs.every((run) => canReadTask(data.principal, run)), "Workflow di luar akses sesi.");
export const workflowDetailSchema = z.strictObject({
  principal: principalSchema, run: workflowRunSchema, storage: z.literal("server-memory-demo"),
}).refine((data) => canReadTask(data.principal, data.run), "Workflow di luar akses sesi.");

export function workflowActions(run: WorkflowRun, principal: TaskPrincipal) {
  if (!canReadTask(principal, run) || principal.role !== "operator") return [];
  if (run.status === "needs_review") return ["approve", "cancel"] as const;
  if (run.status === "running" || run.status === "queued") return ["cancel"] as const;
  const failed = run.steps.find((step) => step.status === "failed");
  if (run.status === "failed" && failed?.error?.retryable && failed.attempts.length < failed.maxAttempts) return ["retry", "cancel"] as const;
  if (run.status === "failed") return ["cancel"] as const;
  return [];
}

export function resolveStepOrder(definitions: readonly { id: string; dependencies: readonly string[] }[]) {
  const ids = new Set(definitions.map((step) => step.id));
  if (ids.size !== definitions.length) throw new Error("ID step duplikat.");
  if (definitions.some((step) => step.dependencies.some((id) => !ids.has(id)))) throw new Error("Dependency tidak ditemukan.");
  const ordered: string[] = [];
  while (ordered.length < definitions.length) {
    const ready = definitions.find((step) => !ordered.includes(step.id) && step.dependencies.every((id) => ordered.includes(id)));
    if (!ready) throw new Error("Dependency workflow membentuk siklus.");
    ordered.push(ready.id);
  }
  return ordered;
}
