import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TaskError, TaskStore } from "@/server/tasks/task-store";
import {
  allowedTaskActions, createTaskSchema, MAX_TASKS, selectTasks, TASK_WORKFLOWS,
  taskDetailResponseSchema, taskInputSchema, type TaskPrincipal,
} from "@/features/tasks/task-contract";
import { mockAgentProvider } from "@/server/agents/mock-provider";
import type { AgentProvider } from "@/server/agents/provider";

let store: TaskStore;
let owner: TaskPrincipal;
const input = () => ({
  title: "Draf tanggapan", instructions: "Tinjau keluhan ini secara manual.",
  workflowId: "customer-support", data: TASK_WORKFLOWS[0].example, dataAllowed: true,
});
const create = (intent = "draft") => ({ requestId: randomUUID(), intent, input: input() });

beforeEach(() => {
  vi.useFakeTimers();
  store = new TaskStore();
  owner = store.openSession().principal;
});
afterEach(() => { store.dispose(); vi.useRealTimers(); });

describe("Task schema dan daftar", () => {
  it.each(TASK_WORKFLOWS)("menerima template $id dan menolak data kosong", (workflow) => {
    expect(taskInputSchema.safeParse({ ...input(), workflowId: workflow.id, data: workflow.example }).success).toBe(true);
    expect(taskInputSchema.safeParse({ ...input(), workflowId: workflow.id, data: {} }).success).toBe(false);
  });
  it.each([
    { title: "" }, { title: "a".repeat(151) }, { instructions: "" },
    { instructions: "a".repeat(4001) }, { workflowId: "unknown" }, { dataAllowed: false },
    { ownerId: randomUUID() }, { role: "admin" }, { status: "completed" },
    { data: { ...TASK_WORKFLOWS[0].example, apiKey: "not-a-secret" } },
  ])("menolak input tidak diizinkan %j", (patch) => {
    expect(taskInputSchema.safeParse({ ...input(), ...patch }).success).toBe(false);
  });
  it("pencarian, filter gabungan dan pengurutan tidak mengubah daftar sumber", () => {
    const first = store.create(owner, { ...create(), input: { ...input(), title: "Zeta" } });
    vi.advanceTimersByTime(10);
    const second = store.create(owner, { ...create(), input: { ...input(), title: "Alpha" } });
    const tasks = store.list(owner);
    expect(selectTasks(tasks, "ALP", "draft", "customer-support", "updated").map((task) => task.id)).toEqual([second.id]);
    expect(selectTasks(tasks, "", "completed", "all", "updated")).toEqual([]);
    expect(selectTasks(tasks, first.id, "all", "all", "title")[0].id).toBe(first.id);
    expect(selectTasks(tasks, "", "all", "all", "oldest")[0].id).toBe(first.id);
    expect(selectTasks(tasks, "", "all", "all", "title")[0].id).toBe(second.id);
    expect(tasks[0].id).toBe(first.id);
  });
});

describe("Owner, workspace dan role", () => {
  it("menyembunyikan task owner lain pada list, detail, edit dan action", () => {
    const task = store.create(owner, create());
    const outsider = store.openSession().principal;
    expect(store.list(outsider)).toEqual([]);
    for (const fn of [
      () => store.get(outsider, task.id),
      () => store.edit(outsider, task.id, { revision: 1, input: input() }),
      () => store.action(outsider, task.id, { revision: 1, action: "cancel" }),
      () => store.get({ ...owner, workspaceId: outsider.workspaceId }, task.id),
    ]) expect(fn).toThrow(expect.objectContaining({ status: 404 }));
  });
  it("viewer hanya membaca task milik sendiri; tidak ada bypass lewat policy UI", () => {
    const task = store.create(owner, create());
    const viewer: TaskPrincipal = { ...owner, role: "viewer" };
    expect(store.get(viewer, task.id).id).toBe(task.id);
    expect(store.list(viewer)).toHaveLength(1);
    expect(allowedTaskActions(task, viewer)).toEqual([]);
    expect(() => store.create(viewer, create())).toThrow(expect.objectContaining({ status: 403 }));
    expect(() => store.edit(viewer, task.id, { revision: 1, input: input() })).toThrow(expect.objectContaining({ status: 403 }));
    expect(() => store.action(viewer, task.id, { revision: 1, action: "cancel" })).toThrow(expect.objectContaining({ status: 403 }));
  });
  it("sesi kedaluwarsa tidak dapat dipakai dan cookie palsu tidak menjadi owner", () => {
    const session = store.openSession();
    const task = store.create(session.principal, create());
    expect(() => store.session("forged")).toThrow(expect.objectContaining({ status: 401 }));
    vi.advanceTimersByTime(8 * 60 * 60 * 1000);
    expect(() => store.session(session.token)).toThrow(expect.objectContaining({ status: 401 }));
    expect(() => store.get(session.principal, task.id)).toThrow(expect.objectContaining({ status: 404 }));
    expect(store.openSession(session.token).reset).toBe(true);
  });
  it("kontrak response menolak data lintas owner", () => {
    const task = store.create(owner, create());
    expect(taskDetailResponseSchema.safeParse({ principal: store.openSession().principal, task, storage: "server-memory-demo" }).success).toBe(false);
  });
});

describe("Lifecycle, concurrency dan audit", () => {
  it("draf dapat diedit, dijalankan, ditinjau dan diselesaikan, dengan output schema valid", async () => {
    let task = store.create(owner, create());
    expect(task.status).toBe("draft");
    task = store.edit(owner, task.id, { revision: task.revision, input: { ...input(), title: "Diubah" } });
    task = store.action(owner, task.id, { revision: task.revision, action: "queue" });
    expect(task.status).toBe("queued");
    await vi.advanceTimersByTimeAsync(250);
    task = store.get(owner, task.id);
    expect(task.status).toBe("needs_review");
    expect(task.output).toMatchObject({ category: "keluhan", needsHumanReview: true });
    expect(task.attempts[0].result?.status).toBe("succeeded");
    expect(taskDetailResponseSchema.safeParse({ principal: owner, task, storage: "server-memory-demo" }).success).toBe(true);
    task = store.action(owner, task.id, { revision: task.revision, action: "complete" });
    expect(task.status).toBe("completed");
    expect(task.audit.map((event) => event.to)).toEqual(["draft", "draft", "queued", "running", "needs_review", "completed"]);
    expect(task.audit.map((event) => event.revision)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(() => store.action(owner, task.id, { revision: task.revision, action: "retry" })).toThrow(TaskError);
  });
  it("request create idempoten; id sama dengan isi berbeda ditolak", () => {
    const body = create();
    expect(createTaskSchema.safeParse(body).success).toBe(true);
    const task = store.create(owner, body);
    expect(store.create(owner, body).id).toBe(task.id);
    expect(store.list(owner)).toHaveLength(1);
    expect(() => store.create(owner, { ...body, intent: "queue" })).toThrow(expect.objectContaining({ code: "REQUEST_CONFLICT" }));
  });
  it("revisi lama dan transisi ilegal ditolak tanpa merusak audit", () => {
    const task = store.create(owner, create());
    expect(() => store.action(owner, task.id, { revision: 1, action: "complete" })).toThrow(TaskError);
    const queued = store.action(owner, task.id, { revision: 1, action: "queue" });
    expect(() => store.action(owner, task.id, { revision: 1, action: "queue" })).toThrow(expect.objectContaining({ code: "STALE_TASK" }));
    expect(() => store.edit(owner, task.id, { revision: queued.revision, input: input() })).toThrow(TaskError);
    expect(store.get(owner, task.id).attemptCount).toBe(1);
  });
  it("cancel antrean mencegah eksekusi dan dapat dikembalikan ke draf", async () => {
    const execute = vi.fn(mockAgentProvider.execute);
    store.dispose(); store = new TaskStore({ mode: "mock", execute });
    const task = store.create(owner, create("queue"));
    const cancelled = store.action(owner, task.id, { revision: task.revision, action: "cancel" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(execute).not.toHaveBeenCalled();
    expect(store.get(owner, task.id).status).toBe("cancelled");
    expect(cancelled.attempts[0].cancelled).toBe(true);
    expect(store.action(owner, task.id, { revision: cancelled.revision, action: "revise" }).status).toBe("draft");
  });
  it("cancel running mengirim abort dan hasil yang terlambat tidak menimpa cancelled", async () => {
    let finish!: (value: unknown) => void;
    let signal: AbortSignal | undefined;
    const provider: AgentProvider = { mode: "mock", execute: async (_agent, _input, currentSignal) => {
      signal = currentSignal;
      return new Promise((resolve) => { finish = resolve; });
    } };
    store.dispose(); store = new TaskStore(provider);
    const task = store.create(owner, create("queue"));
    await vi.advanceTimersByTimeAsync(250);
    const running = store.get(owner, task.id);
    expect(running.status).toBe("running");
    store.action(owner, task.id, { revision: running.revision, action: "cancel" });
    expect(signal?.aborted).toBe(true);
    finish({ invalid: "late result" });
    await vi.advanceTimersByTimeAsync(1);
    const ended = store.get(owner, task.id);
    expect(ended.status).toBe("cancelled");
    expect(ended.output).toBeNull();
    expect(ended.audit.at(-1)?.to).toBe("cancelled");
  });
  it("timeout tepat 5 detik, error tersimpan, retry manual lalu review", async () => {
    const execute = vi.fn<AgentProvider["execute"]>()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockImplementation(mockAgentProvider.execute);
    store.dispose(); store = new TaskStore({ mode: "mock", execute });
    const task = store.create(owner, create("queue"));
    await vi.advanceTimersByTimeAsync(5249);
    expect(store.get(owner, task.id).status).toBe("running");
    await vi.advanceTimersByTimeAsync(1);
    const failed = store.get(owner, task.id);
    expect(failed.status).toBe("failed");
    expect(failed.error?.code).toBe("TIMEOUT");
    store.action(owner, task.id, { revision: failed.revision, action: "retry" });
    await vi.advanceTimersByTimeAsync(250);
    const done = store.get(owner, task.id);
    expect(done.status).toBe("needs_review");
    expect(done.error).toBeNull();
    expect(done.attempts).toHaveLength(2);
    expect(done.attempts[0].result).toMatchObject({ status: "failed", error: { code: "TIMEOUT" } });
  });
  it("batas tiga percobaan berlaku meski gagal direvisi kembali ke draf", async () => {
    store.dispose(); store = new TaskStore({ mode: "mock", execute: async () => { throw new Error("internal private failure"); } });
    const task = store.create(owner, create("queue"));
    for (let attempt = 1; attempt <= 3; attempt++) {
      await vi.advanceTimersByTimeAsync(250);
      const failed = store.get(owner, task.id);
      expect(failed.error?.message).not.toContain("private");
      if (attempt < 3) store.action(owner, task.id, { revision: failed.revision, action: "retry" });
      else {
        expect(allowedTaskActions(failed, owner)).toEqual(["cancel"]);
        expect(() => store.action(owner, task.id, { revision: failed.revision, action: "retry" })).toThrow(TaskError);
      }
    }
  });
  it("task dan snapshot response tidak bisa mengubah store dari luar", () => {
    const task = store.create(owner, create());
    task.ownerId = randomUUID();
    task.audit.length = 0;
    const stored = store.get(owner, task.id);
    expect(stored.ownerId).toBe(owner.ownerId);
    expect(stored.audit).toHaveLength(1);
  });
  it("kapasitas sesi task dibatasi secara eksplisit", () => {
    for (let index = 0; index < MAX_TASKS; index++) store.create(owner, create());
    expect(() => store.create(owner, create())).toThrow(expect.objectContaining({ code: "TASK_LIMIT" }));
  });
});
