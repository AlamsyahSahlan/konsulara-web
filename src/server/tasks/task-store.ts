import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import {
  allowedTaskActions, canReadTask, createTaskSchema, editTaskSchema,
  MAX_ATTEMPTS, MAX_TASKS, taskActionSchema, taskValidationMessage, TASK_WORKFLOWS,
  type ManagedTask, type TaskPrincipal, type TaskStatus, type TaskSummary,
} from "@/features/tasks/task-contract";
import { createRunContext, runAgent } from "@/server/agents/runner";
import { appLogger } from "@/server/logging/app-logger";
import type { AgentProvider } from "@/server/agents/provider";
import { configuredProvider } from "@/server/agents/configured-provider";

export class TaskError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

type Session = { principal: TaskPrincipal; expiresAt: number };
type Pending = { timer: ReturnType<typeof setTimeout> | null; controller: AbortController };
const SESSION_LIFETIME = 8 * 60 * 60 * 1000;
export const SESSION_MAX_AGE_SECONDS = SESSION_LIFETIME / 1000;

// Single-process demo only. A durable queue/database must replace this before deployment.
export class TaskStore {
  private sessions = new Map<string, Session>();
  private tasks = new Map<string, ManagedTask>();
  private requests = new Map<string, { taskId: string; body: string }>();
  private pending = new Map<string, Pending>();

  constructor(private provider?: AgentProvider) {}

  session(token: string | undefined): TaskPrincipal {
    this.cleanup();
    const session = token ? this.sessions.get(token) : undefined;
    if (!session) throw new TaskError(401, "SESSION_REQUIRED", "Sesi demo tidak ada atau kedaluwarsa. Aktifkan sesi demo; data yang hilang tidak dapat dipulihkan.");
    return { ...session.principal };
  }

  openSession(token?: string) {
    this.cleanup();
    const existing = token ? this.sessions.get(token) : undefined;
    if (existing && token) return { token, principal: { ...existing.principal }, reset: false };
    if (this.sessions.size >= 100) throw new TaskError(503, "DEMO_CAPACITY", "Kapasitas sesi demo penuh. Coba setelah sesi lama kedaluwarsa.");
    const nextToken = randomBytes(32).toString("hex");
    const principal: TaskPrincipal = { ownerId: randomUUID(), workspaceId: randomUUID(), role: "operator" };
    this.sessions.set(nextToken, { principal, expiresAt: Date.now() + SESSION_LIFETIME });
    return { token: nextToken, principal: { ...principal }, reset: Boolean(token) };
  }

  isActivePrincipal(principal: TaskPrincipal) {
    this.cleanup();
    return [...this.sessions.values()].some(({ principal: session }) =>
      session.ownerId === principal.ownerId && session.workspaceId === principal.workspaceId,
    );
  }

  private cleanup() {
    for (const [token, session] of this.sessions) {
      if (session.expiresAt > Date.now()) continue;
      this.sessions.delete(token);
      for (const [id, task] of this.tasks) {
        if (task.ownerId !== session.principal.ownerId) continue;
        this.stop(id);
        this.tasks.delete(id);
      }
      for (const key of this.requests.keys()) {
        if (key.startsWith(`${session.principal.ownerId}:`)) this.requests.delete(key);
      }
    }
  }

  private owned(principal: TaskPrincipal, id: string, write = false): ManagedTask {
    const task = this.tasks.get(id);
    if (!task || !canReadTask(principal, task)) throw new TaskError(404, "TASK_NOT_FOUND", "Task tidak ditemukan atau tidak dapat diakses.");
    if (write && principal.role !== "operator") throw new TaskError(403, "ROLE_FORBIDDEN", "Role ini hanya dapat membaca task.");
    return task;
  }

  list(principal: TaskPrincipal): TaskSummary[] {
    return [...this.tasks.values()].filter((task) => canReadTask(principal, task)).map((task) => ({
      id: task.id, ownerId: task.ownerId, workspaceId: task.workspaceId,
      title: task.title, status: task.status, createdAt: task.createdAt, updatedAt: task.updatedAt,
      workflowId: task.workflowId, workflowVersion: task.workflowVersion,
      revision: task.revision, attemptCount: task.attemptCount, mode: task.mode,
    }));
  }

  get(principal: TaskPrincipal, id: string) { return structuredClone(this.owned(principal, id)); }

  private transition(task: ManagedTask, to: TaskStatus, actor: string, event: string) {
    const from = task.status;
    task.status = to;
    task.revision += 1;
    task.updatedAt = new Date().toISOString();
    task.audit.push({ id: randomUUID(), at: task.updatedAt, actor, event, from, to, revision: task.revision });
  }

  private checkRevision(task: ManagedTask, revision: number) {
    if (task.revision !== revision) throw new TaskError(409, "STALE_TASK", "Task telah berubah. Muat ulang sebelum melakukan tindakan.");
  }

  create(principal: TaskPrincipal, raw: unknown) {
    if (principal.role !== "operator") throw new TaskError(403, "ROLE_FORBIDDEN", "Role ini tidak dapat membuat task.");
    const parsed = createTaskSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", taskValidationMessage(parsed.error));
    const body = JSON.stringify(parsed.data);
    const key = `${principal.ownerId}:${parsed.data.requestId}`;
    const existing = this.requests.get(key);
    if (existing) {
      if (existing.body !== body) throw new TaskError(409, "REQUEST_CONFLICT", "ID permintaan telah digunakan untuk input berbeda.");
      return this.get(principal, existing.taskId);
    }
    if (this.list(principal).length >= MAX_TASKS) throw new TaskError(409, "TASK_LIMIT", `Demo dibatasi ${MAX_TASKS} task per sesi.`);
    const mode = parsed.data.mode ?? this.provider?.mode ?? "mock";
    const provider = this.provider ?? configuredProvider(mode);
    if (provider.mode !== mode) throw new TaskError(409, "PROVIDER_MISMATCH", "Mode provider tidak sesuai permintaan.");
    const { input, intent } = parsed.data;
    const workflow = TASK_WORKFLOWS.find((item) => item.id === input.workflowId);
    if (!workflow) throw new TaskError(422, "WORKFLOW_NOT_FOUND", "Workflow tidak ditemukan.");
    const at = new Date().toISOString();
    const task: ManagedTask = {
      ...structuredClone(input), id: randomUUID(), ownerId: principal.ownerId, workspaceId: principal.workspaceId,
      status: "draft", createdAt: at, updatedAt: at, workflowVersion: workflow.version,
      mode, revision: 1, attemptCount: 0, output: null, error: null, attempts: [],
      audit: [{ id: randomUUID(), at, actor: principal.ownerId, event: "Task demo dibuat", from: null, to: "draft", revision: 1 }],
    };
    this.tasks.set(task.id, task);
    this.requests.set(key, { taskId: task.id, body });
    if (intent === "queue") this.enqueue(task, principal.ownerId);
    return structuredClone(task);
  }

  edit(principal: TaskPrincipal, id: string, raw: unknown) {
    const task = this.owned(principal, id, true);
    const parsed = editTaskSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", taskValidationMessage(parsed.error));
    this.checkRevision(task, parsed.data.revision);
    if (task.status !== "draft") throw new TaskError(409, "INVALID_TRANSITION", "Hanya draf yang dapat diedit.");
    if (task.audit.length >= 50) throw new TaskError(409, "EDIT_LIMIT", "Batas pengeditan demo tercapai. Buat task baru.");
    Object.assign(task, structuredClone(parsed.data.input));
    task.workflowVersion = TASK_WORKFLOWS.find((workflow) => workflow.id === task.workflowId)!.version;
    this.transition(task, "draft", principal.ownerId, "Judul, instruksi, template atau data draf diperbarui");
    return structuredClone(task);
  }

  action(principal: TaskPrincipal, id: string, raw: unknown) {
    const task = this.owned(principal, id, true);
    const parsed = taskActionSchema.safeParse(raw);
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", taskValidationMessage(parsed.error));
    this.checkRevision(task, parsed.data.revision);
    const action = parsed.data.action;
    if (!allowedTaskActions(task, principal).includes(action)) throw new TaskError(409, "INVALID_TRANSITION", "Tindakan tidak aman atau tidak tersedia pada status ini.");
    if (action === "queue" || action === "retry") this.enqueue(task, principal.ownerId);
    else if (action === "cancel") {
      this.stop(id);
      const attempt = task.attempts.at(-1);
      if (attempt && !attempt.endedAt) { attempt.cancelled = true; attempt.endedAt = new Date().toISOString(); }
      task.output = null;
      task.error = null;
      this.transition(task, "cancelled", principal.ownerId, "Task dibatalkan; tidak ada efek eksternal dari mock");
    } else if (action === "complete") {
      this.transition(task, "completed", principal.ownerId, "Hasil MOCK ditinjau dan disetujui oleh operator");
    } else {
      task.output = null;
      task.error = null;
      this.transition(task, "draft", principal.ownerId, "Dikembalikan ke draf; percobaan lama tetap tersimpan");
    }
    return structuredClone(task);
  }

  private enqueue(task: ManagedTask, actor: string) {
    if (task.attemptCount >= MAX_ATTEMPTS) throw new TaskError(409, "ATTEMPT_LIMIT", `Maksimal ${MAX_ATTEMPTS} percobaan per task.`);
    task.output = null;
    task.error = null;
    task.attemptCount += 1;
    const attemptId = randomUUID();
    task.attempts.push({ id: attemptId, number: task.attemptCount, queuedAt: new Date().toISOString(), endedAt: null, result: null, cancelled: false });
    this.transition(task, "queued", actor, `Masuk antrean executor ${task.mode.toUpperCase()} satu langkah`);
    const controller = new AbortController();
    const timer = setTimeout(() => { void this.execute(task.id, attemptId, controller); }, 250);
    this.pending.set(task.id, { timer, controller });
  }

  private async execute(id: string, attemptId: string, controller: AbortController) {
    const task = this.tasks.get(id);
    if (!task || controller.signal.aborted || task.status !== "queued") return;
    const pending = this.pending.get(id);
    if (pending) pending.timer = null;
    this.transition(task, "running", "system", `Executor ${task.mode.toUpperCase()} dimulai; hanya data template yang diproses`);
    try {
      const result = await runAgent(createRunContext(task.workflowId, { taskId: id }), task.data, { provider: this.provider ?? configuredProvider(task.mode), signal: controller.signal });
      if (controller.signal.aborted || this.tasks.get(id) !== task || this.tasks.get(id)?.status !== "running" || task.attempts.at(-1)?.id !== attemptId) return;
      const attempt = task.attempts.at(-1)!;
      attempt.result = result;
      attempt.endedAt = new Date().toISOString();
      if (result.status === "succeeded") {
        task.output = result.output;
        this.transition(task, "needs_review", "system", "Output tervalidasi; menunggu tinjauan manusia");
      } else {
        task.error = { code: result.error.code, message: result.error.message };
        this.transition(task, "failed", "system", `Executor gagal: ${result.error.code}`);
      }
    } catch {
      appLogger.error("Task demo gagal", { taskId: id, code: "TASK_EXECUTION_FAILED" });
      if (!controller.signal.aborted && this.tasks.get(id) === task) {
        task.error = { code: "TASK_EXECUTION_FAILED", message: "Eksekusi task gagal. Muat ulang lalu coba ulang secara manual." };
        task.attempts.at(-1)!.endedAt = new Date().toISOString();
        this.transition(task, "failed", "system", "Kesalahan internal task");
      }
    } finally {
      if (this.pending.get(id)?.controller === controller) this.pending.delete(id);
    }
  }

  private stop(id: string) {
    const pending = this.pending.get(id);
    if (pending?.timer) clearTimeout(pending.timer);
    pending?.controller.abort();
    this.pending.delete(id);
  }

  dispose() {
    for (const id of this.pending.keys()) this.stop(id);
    this.tasks.clear(); this.sessions.clear(); this.requests.clear();
  }
}

const globalStore = globalThis as typeof globalThis & { ovisTaskStore?: TaskStore };
export const taskStore = globalStore.ovisTaskStore ??= new TaskStore();
