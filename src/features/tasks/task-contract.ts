import { z } from "zod";
import { AGENT_CATALOG } from "@/features/agent-registry/catalog";
import { AGENT_SCHEMAS } from "@/features/agent-registry/registry";
import { executionModeSchema, runResponseSchema } from "@/features/agent-registry/run-contract";

export const TASK_STATUSES = ["draft", "queued", "running", "needs_review", "completed", "failed", "cancelled"] as const;
export type TaskStatus = typeof TASK_STATUSES[number];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  draft: "Draf", queued: "Antrean", running: "Berjalan", needs_review: "Perlu ditinjau",
  completed: "Selesai", failed: "Gagal", cancelled: "Dibatalkan",
};
export const TASK_PROGRESS: Record<TaskStatus, number> = {
  draft: 0, queued: 10, running: 40, needs_review: 90, completed: 100, failed: 40, cancelled: 0,
};
export const TASK_WORKFLOWS = AGENT_CATALOG.map((agent) => ({
  id: agent.id, name: agent.name, version: agent.version,
  description: agent.description, example: AGENT_SCHEMAS[agent.id].example,
}));
export const workflowIdSchema = z.enum(["customer-support", "data-analyst", "report-generator"]);
export const principalSchema = z.strictObject({
  ownerId: z.string().uuid(), workspaceId: z.string().uuid(),
  role: z.enum(["operator", "viewer"]),
});
export type TaskPrincipal = z.infer<typeof principalSchema>;
export const MAX_TASKS = 25;
export const MAX_ATTEMPTS = 3;

export const taskInputSchema = z.strictObject({
  title: z.string().trim().min(1).max(150),
  instructions: z.string().trim().min(1).max(4000),
  workflowId: workflowIdSchema,
  data: z.unknown(),
  dataAllowed: z.literal(true),
}).superRefine((input, ctx) => {
  const parsed = AGENT_SCHEMAS[input.workflowId].input.safeParse(input.data);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 20)) {
      ctx.addIssue({
        code: "custom", path: ["data", ...issue.path],
        message: issue.code === "custom" ? issue.message : "Data wajib mengikuti tipe, field, dan batas schema template.",
      });
    }
  }
});
export type TaskInput = z.infer<typeof taskInputSchema>;
export const createTaskSchema = z.strictObject({
  mode: executionModeSchema.optional(),
  requestId: z.string().uuid(),
  intent: z.enum(["draft", "queue"]),
  input: taskInputSchema,
});
export const taskActionSchema = z.strictObject({
  action: z.enum(["queue", "retry", "cancel", "complete", "revise"]),
  revision: z.number().int().positive(),
});
export type TaskAction = z.infer<typeof taskActionSchema>["action"];
export const editTaskSchema = z.strictObject({ revision: z.number().int().positive(), input: taskInputSchema });

const taskSummaryShape = {
  id: z.string().uuid(), ownerId: z.string().uuid(), workspaceId: z.string().uuid(),
  title: z.string(), status: z.enum(TASK_STATUSES),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
  workflowId: workflowIdSchema, workflowVersion: z.string(),
  revision: z.number().int().positive(), attemptCount: z.number().int().nonnegative(),
  mode: executionModeSchema,
};
export const taskSummarySchema = z.strictObject(taskSummaryShape);
export type TaskSummary = z.infer<typeof taskSummarySchema>;
export const taskSchema = z.strictObject({
  ...taskSummaryShape,
  instructions: z.string(), data: z.unknown(), dataAllowed: z.literal(true),
  output: z.unknown().nullable(),
  error: z.strictObject({ code: z.string(), message: z.string() }).nullable(),
  attempts: z.array(z.strictObject({
    id: z.string().uuid(), number: z.number().int().positive(),
    queuedAt: z.iso.datetime(), endedAt: z.iso.datetime().nullable(),
    result: runResponseSchema.nullable(), cancelled: z.boolean(),
  })),
  audit: z.array(z.strictObject({
    id: z.string().uuid(), at: z.iso.datetime(), actor: z.string(),
    event: z.string(), from: z.enum(TASK_STATUSES).nullable(), to: z.enum(TASK_STATUSES),
    revision: z.number().int().positive(),
  })),
});
export type ManagedTask = z.infer<typeof taskSchema>;
export const taskListResponseSchema = z.strictObject({
  principal: principalSchema, tasks: z.array(taskSummarySchema), storage: z.literal("server-memory-demo"),
}).refine((value) => value.tasks.every((task) => canReadTask(value.principal, task)), "Respons memuat task di luar akses sesi.");
export const taskDetailResponseSchema = z.strictObject({
  principal: principalSchema, task: taskSchema, storage: z.literal("server-memory-demo"),
}).superRefine((value, ctx) => {
  if (!canReadTask(value.principal, value.task)) ctx.addIssue({ code: "custom", message: "Task di luar akses sesi." });
  if (value.task.output !== null && !AGENT_SCHEMAS[value.task.workflowId].output.safeParse(value.task.output).success) {
    ctx.addIssue({ code: "custom", path: ["task", "output"], message: "Output task tidak sesuai schema." });
  }
});
export const taskSessionResponseSchema = z.strictObject({ principal: principalSchema, reset: z.boolean() });

export function canReadTask(principal: TaskPrincipal, task: Pick<TaskSummary, "ownerId" | "workspaceId">) {
  return ["operator", "viewer"].includes(principal.role)
    && principal.ownerId === task.ownerId && principal.workspaceId === task.workspaceId;
}

export function allowedTaskActions(task: TaskSummary, principal: TaskPrincipal): TaskAction[] {
  if (!canReadTask(principal, task) || principal.role !== "operator") return [];
  switch (task.status) {
    case "draft": return ["queue", "cancel"];
    case "queued": case "running": return ["cancel"];
    case "needs_review": return ["complete", "cancel"];
    case "failed": return task.attemptCount < MAX_ATTEMPTS ? ["retry", "revise", "cancel"] : ["cancel"];
    case "cancelled": return task.attemptCount < MAX_ATTEMPTS ? ["revise"] : [];
    default: return [];
  }
}

export function taskValidationMessage(error: z.ZodError) {
  return error.issues.slice(0, 10).map((issue) =>
    `${issue.path.join(".") || "input"}: ${issue.code === "custom" ? issue.message : "Field wajib sesuai schema; periksa tipe, panjang, dan field tambahan."}`,
  ).join("\n");
}

export function selectTasks(tasks: readonly TaskSummary[], query: string, status: string, workflow: string, sort: string) {
  const text = query.trim().toLocaleLowerCase("id");
  return tasks.filter((task) =>
    (status === "all" || task.status === status)
    && (workflow === "all" || task.workflowId === workflow)
    && `${task.title} ${task.id}`.toLocaleLowerCase("id").includes(text),
  ).sort((a, b) => {
    if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
    if (sort === "title") return a.title.localeCompare(b.title, "id") || a.id.localeCompare(b.id);
    return b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id);
  });
}
