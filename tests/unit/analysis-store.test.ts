import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AnalysisStore } from "@/server/analyses/analysis-store";
import { executeAnalysis } from "@/server/analyses/executor";
import * as providerConfig from "@/server/agents/configured-provider";
import { TaskStore } from "@/server/tasks/task-store";
import { analysisSchema, type AnalysisInput } from "@/features/analyses/analysis-contract";

const input: AnalysisInput = {
  purpose: "discover", businessModel: "undecided", unitCost: null, unitPrice: null,
  businessStatus: "starting", capital: 1000000, interests: "Jasa desain", location: "Bandung",
  targetCustomers: "Usaha kecil", resources: "Laptop dan kemampuan desain", constraints: "Waktu terbatas", initialIdea: "", dataAllowed: true,
};
let sessions: TaskStore;
let store: AnalysisStore;
beforeEach(() => { vi.useFakeTimers(); sessions = new TaskStore(); store = new AnalysisStore(executeAnalysis, (principal) => sessions.isActivePrincipal(principal)); });
afterEach(() => { store.dispose(); sessions.dispose(); vi.useRealTimers(); });
const body = () => ({ requestId: crypto.randomUUID(), input });

it("tujuan pengembangan, model dan biaya tersimpan; ide wajib dan angka invalid ditolak", async () => {
  const owner = sessions.openSession().principal;
  for (const fields of [
    { purpose: "develop", initialIdea: "" }, { unitCost: -1 }, { unitPrice: 1e12 + 1 }, { businessModel: "invalid" },
  ]) expect(() => store.create(owner, { ...body(), input: { ...input, ...fields } })).toThrow();
  const profile = { ...input, purpose: "develop", initialIdea: "Kaos komunitas kampus", businessModel: "on_demand", unitCost: 50000.5, unitPrice: 75000.75 };
  const record = store.create(owner, { ...body(), input: profile });
  await vi.advanceTimersByTimeAsync(0);
  const saved = analysisSchema.parse(store.get(owner, record.id));
  expect(saved.input).toEqual(profile);
  expect(saved.status).toBe("completed");
  expect(saved.result?.summary).toContain("Kaos komunitas kampus");
  expect(saved.result?.summary).toContain("MOCK");
  expect(saved.result?.ideas[0].title).toBe("Uji penawaran sederhana (MOCK)");
  expect(saved.result?.ideas[0].description).toContain("Kaos komunitas kampus");
  const transport = vi.fn<ReturnType<typeof providerConfig.configuredBusinessExecutor>>().mockResolvedValue(saved.result);
  const adapter = vi.spyOn(providerConfig, "configuredBusinessExecutor").mockReturnValue(transport);
  try {
    await executeAnalysis("analysis", { ...saved, mode: "copilot" }, new AbortController().signal);
    expect(adapter).toHaveBeenCalledWith("copilot", undefined);
    expect(transport).toHaveBeenCalledOnce();
    for (const call of transport.mock.calls) {
      expect(call[1]).toEqual({ input: profile, selectedIdea: null });
      expect(call[0].instructions.join(" ")).toContain("jangan beralih ke usaha lain");
    }
  } finally { adapter.mockRestore(); }
});

it("menyimpan input/status/output backend, pilihan ide dan plan tanpa eksekusi ganda", async () => {
  const owner = sessions.openSession().principal;
  const request = body();
  const record = store.create(owner, request);
  expect(record.status).toBe("queued");
  expect(store.create(owner, request).id).toBe(record.id);
  await vi.advanceTimersByTimeAsync(0);
  let current = analysisSchema.parse(store.get(owner, record.id));
  expect(current.status).toBe("completed");
  expect(current.result?.ideas).toHaveLength(2);
  expect(current.input).toEqual(input);
  expect(current.attempts).toHaveLength(1);
  expect(current.result?.limitations.join(" ")).toContain("MOCK");
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-1", revision: current.revision });
  current = store.action(owner, record.id, { action: "plan", revision: current.revision });
  expect(current.plan).toBeNull();
  expect(current.planStatus).toBe("queued");
  expect(() => store.action(owner, record.id, { action: "plan", revision: current.revision })).toThrow();
  await vi.advanceTimersByTimeAsync(0);
  current = analysisSchema.parse(store.get(owner, record.id));
  expect(current.planStatus).toBe("completed");
  expect(current.plan?.ideaId).toBe("idea-1");
  expect(current.activePlanVersion).toBe(1);
  expect(current.planVersions[0]).toMatchObject({ version: 1, attemptNumber: 1, plan: { ideaId: "idea-1" } });
  current.plan!.title = "Mutasi client";
  expect(store.get(owner, record.id).plan?.title).not.toBe("Mutasi client");
  expect(store.list(owner)).toHaveLength(1);
  expect(store.list(owner)[0]).not.toHaveProperty("input");
});

it("isolasi owner/workspace, viewer read-only, requestId konflik dan revisi usang", async () => {
  const a = sessions.openSession().principal;
  const b = sessions.openSession().principal;
  const request = body();
  const record = store.create(a, request);
  expect(store.list(b)).toEqual([]);
  expect(() => store.get(b, record.id)).toThrow();
  expect(() => store.create({ ...a, role: "viewer" }, body())).toThrow();
  expect(() => store.create(a, { ...request, input: { ...input, capital: 2 } })).toThrow();
  await vi.advanceTimersByTimeAsync(0);
  const current = store.get(a, record.id);
  expect(store.get({ ...a, role: "viewer" }, record.id).id).toBe(record.id);
  expect(() => store.action({ ...a, role: "viewer" }, record.id, { action: "select", ideaId: "idea-1", revision: current.revision })).toThrow();
  expect(() => store.action(a, record.id, { action: "select", ideaId: "idea-3", revision: current.revision })).toThrow();
  expect(() => store.action(a, record.id, { action: "select", ideaId: "idea-1", revision: 1 })).toThrow();
});

it("gagal tersimpan tanpa exception sensitif, retry dibatasi tiga percobaan", async () => {
  store.dispose();
  const executor = vi.fn().mockRejectedValue(new Error("private@example.test secret=hidden"));
  store = new AnalysisStore(executor, (principal) => sessions.isActivePrincipal(principal));
  const owner = sessions.openSession().principal;
  const record = store.create(owner, body());
  for (let i = 0; i < 3; i++) {
    await vi.advanceTimersByTimeAsync(0);
    const current = store.get(owner, record.id);
    expect(current.status).toBe("failed");
    expect(current.result).toBeNull();
    expect(JSON.stringify(current)).not.toMatch(/private@|hidden/);
    if (i < 2) store.action(owner, record.id, { action: "retry", revision: current.revision });
  }
  const current = store.get(owner, record.id);
  expect(() => store.action(owner, record.id, { action: "retry", revision: current.revision })).toThrow();
  expect(executor).toHaveBeenCalledTimes(3);
});

it("plan gagal tidak merusak hasil analisis; retry plan dan ganti ide dicatat", async () => {
  store.dispose();
  let fail = true;
  store = new AnalysisStore(async (op, record, signal) => {
    if (op === "plan" && fail) throw new Error("failed");
    return executeAnalysis(op, record, signal);
  }, (principal) => sessions.isActivePrincipal(principal));
  const owner = sessions.openSession().principal;
  const record = store.create(owner, body());
  await vi.advanceTimersByTimeAsync(0);
  let current = store.get(owner, record.id);
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-1", revision: current.revision });
  store.action(owner, record.id, { action: "plan", revision: current.revision });
  await vi.advanceTimersByTimeAsync(0);
  current = store.get(owner, record.id);
  expect(current.status).toBe("completed");
  expect(current.planStatus).toBe("failed");
  expect(current.result).not.toBeNull();
  fail = false;
  store.action(owner, record.id, { action: "plan", revision: current.revision });
  await vi.advanceTimersByTimeAsync(0);
  current = store.get(owner, record.id);
  expect(current.planStatus).toBe("completed");
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-2", revision: current.revision });
  expect(current.plan).toBeNull();
  expect(current.planStatus).toBe("not_started");
  expect(current.attempts.filter((attempt) => attempt.operation === "plan")).toHaveLength(2);
  expect(current.planVersions).toHaveLength(1);
  expect(current.planVersions[0].attemptNumber).toBe(2);
  store.action(owner, record.id, { action: "plan", revision: current.revision });
  await vi.advanceTimersByTimeAsync(0);
  current = analysisSchema.parse(store.get(owner, record.id));
  expect(current.planVersions).toHaveLength(2);
  expect(current.activePlanVersion).toBe(2);
  const revision = current.revision;
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-1", revision });
  expect(current.plan).toEqual(current.planVersions[0].plan);
  expect(current.activePlanVersion).toBe(1);
  expect(current.planStatus).toBe("completed");
  expect(current.attempts.filter((attempt) => attempt.operation === "plan")).toHaveLength(3);
  expect(() => store.action(owner, record.id, { action: "select", ideaId: "idea-2", revision })).toThrow("Muat ulang");
  current.planVersions[0].plan.title = "Mutasi arsip client";
  expect(store.get(owner, record.id).planVersions[0].plan.title).not.toBe("Mutasi arsip client");
});

it("batas tiga plan gagal tetap berlaku setelah ganti ide, tanpa versi sukses palsu", async () => {
  store.dispose();
  store = new AnalysisStore(async (op, record, signal) => {
    if (op === "plan") throw new Error("failed");
    return executeAnalysis(op, record, signal);
  }, (principal) => sessions.isActivePrincipal(principal));
  const owner = sessions.openSession().principal;
  const record = store.create(owner, body());
  await vi.advanceTimersByTimeAsync(0);
  let current = store.get(owner, record.id);
  for (let i = 0; i < 3; i++) {
    current = store.action(owner, record.id, { action: "select", ideaId: i % 2 ? "idea-2" : "idea-1", revision: current.revision });
    store.action(owner, record.id, { action: "plan", revision: current.revision });
    await vi.advanceTimersByTimeAsync(0);
    current = store.get(owner, record.id);
  }
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-2", revision: current.revision });
  expect(() => store.action(owner, record.id, { action: "plan", revision: current.revision })).toThrow("tiga percobaan");
  expect(current.planVersions).toEqual([]);
  expect(current.result).not.toBeNull();
});

it("batas sepuluh analisis tidak menghalangi deduplikasi permintaan yang sama", () => {
  const owner = sessions.openSession().principal;
  const first = body();
  const created = store.create(owner, first);
  for (let i = 1; i < 10; i++) store.create(owner, body());
  expect(store.list(owner)).toHaveLength(10);
  expect(() => store.create(owner, body())).toThrow("sepuluh");
  expect(store.create(owner, first).id).toBe(created.id);
});

it("kegagalan plan baru tidak merusak arsip; schema menolak arsip yang tidak cocok", async () => {
  store.dispose();
  store = new AnalysisStore(async (op, record, signal) => {
    if (op === "plan" && record.selectedIdeaId === "idea-2") throw new Error("failed");
    return executeAnalysis(op, record, signal);
  }, (principal) => sessions.isActivePrincipal(principal));
  const owner = sessions.openSession().principal;
  const record = store.create(owner, body());
  await vi.advanceTimersByTimeAsync(0);
  let current = store.get(owner, record.id);
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-1", revision: current.revision });
  store.action(owner, record.id, { action: "plan", revision: current.revision });
  await vi.advanceTimersByTimeAsync(0);
  current = store.get(owner, record.id);
  const version = current.planVersions[0];
  for (const change of [
    { activePlanVersion: 2 },
    { planVersions: [{ ...version, version: 2 }] },
    { planVersions: [{ ...version, plan: { ...version.plan, ideaId: "idea-3" } }] },
    { planVersions: [{ ...version, plan: { ...version.plan, costs: [{ item: "Uji", estimate: input.capital + 1 }] } }] },
  ]) expect(analysisSchema.safeParse({ ...current, ...change }).success).toBe(false);
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-2", revision: current.revision });
  store.action(owner, record.id, { action: "plan", revision: current.revision });
  await vi.advanceTimersByTimeAsync(0);
  current = analysisSchema.parse(store.get(owner, record.id));
  expect(current.planStatus).toBe("failed");
  expect(current.plan).toBeNull();
  expect(current.planVersions).toEqual([version]);
  current = store.action(owner, record.id, { action: "select", ideaId: "idea-1", revision: current.revision });
  expect(current.plan).toEqual(version.plan);
  expect(current.planError).toBeNull();
  expect(current.attempts.filter((attempt) => attempt.operation === "plan")).toHaveLength(2);
});

it("deadline 5 detik, output terlambat tidak menimpa status gagal", async () => {
  store.dispose();
  let resolve!: (value: unknown) => void;
  store = new AnalysisStore(() => new Promise((done) => { resolve = done; }), (principal) => sessions.isActivePrincipal(principal));
  const owner = sessions.openSession().principal;
  const record = store.create(owner, body());
  await vi.advanceTimersByTimeAsync(4999);
  expect(store.get(owner, record.id).status).toBe("running");
  await vi.advanceTimersByTimeAsync(1);
  expect(store.get(owner, record.id)).toMatchObject({ status: "failed", error: { code: "STEP_TIMEOUT" } });
  resolve(await executeAnalysis("analysis", record, new AbortController().signal));
  await vi.advanceTimersByTimeAsync(0);
  expect(store.get(owner, record.id).status).toBe("failed");
});

it("menolak schema/izin/field kepemilikan palsu serta hasil melebihi modal", async () => {
  const owner = sessions.openSession().principal;
  for (const data of [{ ...body(), ownerId: owner.ownerId }, { ...body(), input: { ...input, dataAllowed: false } }, { ...body(), input: { ...input, capital: -1 } }]) {
    expect(() => store.create(owner, data)).toThrow();
  }
  store.dispose();
  store = new AnalysisStore(async (op, record, signal) => {
    const result = await executeAnalysis(op, record, signal);
    if (typeof result === "object" && result && "ideas" in result) return { ...result, ideas: [{ id: "idea-1", title: "Ide", description: "Uji", rationale: "Uji", estimatedCapital: input.capital + 1, assumptions: ["Uji"], risks: ["Uji"], validationSteps: ["Uji"] }] };
    return result;
  }, (principal) => sessions.isActivePrincipal(principal));
  const record = store.create(owner, body());
  await vi.advanceTimersByTimeAsync(0);
  expect(store.get(owner, record.id)).toMatchObject({ status: "failed", result: null });
});

it("redaksi sebelum storage/executor dan sesi kedaluwarsa kehilangan akses", async () => {
  const owner = sessions.openSession().principal;
  const record = store.create(owner, { ...body(), input: { ...input, constraints: "Hubungi contoh@example.test; password=example-only" } });
  expect(JSON.stringify(record)).not.toMatch(/contoh@|example-only/);
  await vi.advanceTimersByTimeAsync(0);
  sessions.dispose();
  expect(() => store.get(owner, record.id)).toThrow();
  expect(store.list(sessions.openSession().principal)).toEqual([]);
});
