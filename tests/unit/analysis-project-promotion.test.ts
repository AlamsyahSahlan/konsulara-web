import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { analysisSchema, promotionFor, promotionsOf, type AnalysisMode } from "@/features/analyses/analysis-contract";
import { promotionExportIssues } from "@/features/promotions/promotion-contract";
import { AnalysisStore } from "@/server/analyses/analysis-store";
import { MemoryAnalysisRepository } from "@/server/analyses/analysis-repository";
import { SqliteAnalysisRepository } from "@/server/analyses/sqlite-repository";
import * as provider from "@/server/agents/configured-provider";
import { reportFixture } from "./report-fixture";
import { promotionFixture } from "./promotion-fixture";
import { financeFixture } from "./finance-fixture";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
function fixture(mode: AnalysisMode = "mock") {
  const data = reportFixture();
  data.analysis.mode = mode;
  data.analysis.financials = [{ ideaId: "idea-1", updatedAt: data.analysis.updatedAt, input: financeFixture() }];
  data.analysis.promotion = { updatedAt: data.analysis.updatedAt, input: promotionFixture() };
  const repository = new MemoryAnalysisRepository();
  repository.insert(data.analysis, "fixture-request", "fixture-digest");
  return { ...data, repository, store: new AnalysisStore(undefined, () => true, repository) };
}

it.each(["mock", "openai", "gemini", "copilot"] as const)("hapus seluruh proyek %s tanpa menghapus proyek lain atau memanggil provider", (mode) => {
  const { analysis, principal, repository, store } = fixture(mode);
  const configured = vi.spyOn(provider, "configuredBusinessExecutor").mockImplementation(() => { throw new Error("No provider allowed"); });
  const other = { ...structuredClone(analysis), id: crypto.randomUUID() };
  repository.insert(other, "other-request", "other-digest");
  try {
    expect(store.remove(principal, analysis.id, { revision: analysis.revision, confirmed: true })).toEqual({ id: analysis.id, deleted: true });
    expect(() => store.get(principal, analysis.id)).toThrow();
    expect(store.get(principal, other.id)).toEqual(other);
    expect(repository.request("fixture-request")).toEqual({ id: null, digest: "fixture-digest" });
    expect(store.page(principal).counts.total).toBe(1);
    expect(store.page(principal).analyses.map((item) => item.id)).toEqual([other.id]);
    expect(() => store.remove(principal, analysis.id, { revision: analysis.revision, confirmed: true })).toThrow();
    expect(configured).not.toHaveBeenCalled();
  } finally { store.dispose(); }
});

it("hapus proyek memerlukan konfirmasi, revisi terkini, owner dan operator; gagal tidak mengubah data", () => {
  const { analysis, principal, repository, store } = fixture();
  const input = { revision: analysis.revision, confirmed: true };
  try {
    expect(() => store.remove(principal, analysis.id, { revision: analysis.revision, confirmed: false })).toThrow();
    expect(() => store.remove(principal, analysis.id, { ...input, revision: analysis.revision - 1 })).toThrow("Analisis berubah");
    expect(() => store.remove({ ...principal, role: "viewer" }, analysis.id, input)).toThrow();
    expect(() => store.remove({ ...principal, ownerId: crypto.randomUUID() }, analysis.id, input)).toThrow();
    expect(() => store.remove({ ...principal, workspaceId: crypto.randomUUID() }, analysis.id, input)).toThrow();
    expect(store.get(principal, analysis.id)).toEqual(analysis);
    expect(repository.request("fixture-request")?.id).toBe(analysis.id);
    const capped = { ...analysis, audit: Array.from({ length: 80 }, () => ({ at: analysis.updatedAt, actor: principal.ownerId, event: "Perubahan lama" })) };
    repository.save(capped, analysis.revision);
    expect(store.remove(principal, analysis.id, input).deleted).toBe(true);
  } finally { store.dispose(); }
});

it("penghapusan menolak proses aktif dan maintenance", async () => {
  const { analysis, principal, repository, store } = fixture();
  vi.useFakeTimers();
  try {
    const expanded = structuredClone(analysis);
    expanded.result!.ideas.push({ ...expanded.result!.ideas[0], id: "idea-3", title: "Ide ketiga" });
    repository.save(expanded, analysis.revision);
    const selected = store.action(principal, analysis.id, { action: "select", ideaId: "idea-3", revision: analysis.revision });
    const queued = store.action(principal, analysis.id, { action: "plan", revision: selected.revision });
    expect(() => store.remove(principal, analysis.id, { revision: queued.revision, confirmed: true })).toThrow("masih berjalan");
    await vi.advanceTimersByTimeAsync(0);
    const completed = store.get(principal, analysis.id);
    let release: () => void = () => { throw new Error("Maintenance not started"); };
    const maintenance = store.maintenance(() => new Promise<void>((resolve) => { release = resolve; }));
    expect(() => store.remove(principal, analysis.id, { revision: completed.revision, confirmed: true })).toThrow();
    release(); await maintenance;
    expect(store.get(principal, analysis.id)).toEqual(completed);
  } finally { store.dispose(); }
});

it("request-id proyek terhapus tidak menghidupkan hasil atau panggilan model kembali", async () => {
  const { principal, analysis } = reportFixture();
  const store = new AnalysisStore(undefined, () => true);
  const payload = { requestId: crypto.randomUUID(), input: analysis.input };
  vi.useFakeTimers();
  try {
    const first = store.create(principal, payload);
    await vi.advanceTimersByTimeAsync(0);
    const ready = store.get(principal, first.id);
    store.remove(principal, first.id, { revision: ready.revision, confirmed: true });
    expect(() => store.create(principal, payload)).toThrow("proyeknya telah dihapus");
    expect(store.page(principal).counts.total).toBe(0);
  } finally { store.dispose(); }
});

it("tombstone memori mengikuti umur sesi, bukan menyimpan data proyek terhapus selamanya", () => {
  const { analysis, repository, store } = fixture();
  try {
    repository.remove(analysis);
    expect(repository.request("fixture-request")?.id).toBeNull();
    repository.prune(() => false);
    expect(repository.request("fixture-request")).toBeUndefined();
  } finally { store.dispose(); }
});

it.each(["mock", "openai", "gemini", "copilot"] as const)("desain %s menyimpan ukuran/kontak publik tanpa mengubah AI atau mereset percobaan", (mode) => {
  const { analysis, principal, repository, store } = fixture(mode);
  const configured = vi.spyOn(provider, "configuredBusinessExecutor").mockImplementation(() => { throw new Error("No provider allowed"); });
  try {
    const input = promotionFixture();
    input.sizes.poster = { width: 1599, height: 2345, unit: "px" };
    input.sizes.banner = { width: 420, height: 125.5, unit: "cm" };
    const saved = store.action(principal, analysis.id, { action: "promotion", revision: analysis.revision, input });
    expect(promotionFor(saved, "idea-1")?.input).toEqual(input);
    expect(saved).toMatchObject({ mode, version: "1.2.0", revision: 11, input: analysis.input, result: analysis.result,
      selectedIdeaId: analysis.selectedIdeaId, planVersions: analysis.planVersions, attempts: analysis.attempts, financials: analysis.financials });
    expect(store.action(principal, analysis.id, { action: "promotion", revision: saved.revision, input })).toEqual(saved);
    expect(() => store.action(principal, analysis.id, { action: "promotion", revision: analysis.revision, input })).toThrow("Analisis berubah");
    expect(repository.request("fixture-request")?.id).toBe(analysis.id);
    expect(configured).not.toHaveBeenCalled();
    const redacted = store.action(principal, analysis.id, { action: "promotion", revision: saved.revision, input: { ...input, offer: "token=contoh-rahasia" } });
    expect(promotionFor(redacted, "idea-1")?.input.offer).toBe("[RAHASIA]");
    expect(promotionFor(redacted, "idea-1")?.input.contact).toBe(input.contact);
    expect(promotionExportIssues(promotionFor(redacted, "idea-1")!.input)).toContain("Ganti teks rahasia yang telah disamarkan sebelum mengunduh.");
    const removedIdea = store.action(principal, analysis.id, { action: "delete-idea", ideaId: "idea-1", revision: redacted.revision });
    expect(removedIdea.promotion).toBeUndefined();
    expect(promotionsOf(removedIdea)).toEqual([]);
  } finally { store.dispose(); }
});

it("desain profil tetap tersedia tanpa ide; sumber yang hilang tidak dapat dipalsukan", () => {
  const { analysis, principal, store } = fixture();
  try {
    let record = analysis;
    for (const idea of analysis.result!.ideas) record = store.action(principal, analysis.id, { action: "delete-idea", ideaId: idea.id, revision: record.revision });
    const input = { ...promotionFixture(), sourceIdeaId: null };
    const saved = store.action(principal, analysis.id, { action: "promotion", revision: record.revision, input });
    expect(promotionFor(analysisSchema.parse(saved), null)?.input.sourceIdeaId).toBeNull();
    expect(() => store.action(principal, analysis.id, { action: "promotion", revision: saved.revision, input: promotionFixture() })).toThrow();
    expect(() => store.action({ ...principal, role: "viewer" }, analysis.id, { action: "promotion", revision: saved.revision, input })).toThrow();
    expect(analysisSchema.safeParse({ ...saved, promotions: [{ ...saved.promotions![0], input: promotionFixture() }] }).success).toBe(false);
    expect(store.get(principal, analysis.id)).toEqual(saved);
  } finally { store.dispose(); }
});

it("setiap ide punya desain sendiri: simpan terpisah, ubah satu tidak mengubah lainnya, hapus ide hanya menghapus desainnya", () => {
  const { analysis, principal, store } = fixture();
  try {
    expect(promotionsOf(analysis)).toHaveLength(1);
    const first = { ...promotionFixture(), sourceIdeaId: "idea-1" as const, headline: "Poster ide satu", template: "studio" as const };
    const second = { ...promotionFixture(), sourceIdeaId: "idea-2" as const, headline: "Poster ide dua", template: "bold" as const, palette: "coral" as const };
    let record = store.action(principal, analysis.id, { action: "promotion", revision: analysis.revision, input: first });
    record = store.action(principal, analysis.id, { action: "promotion", revision: record.revision, input: second });
    expect(record.promotion).toBeUndefined();
    expect(promotionsOf(record).map((entry) => entry.input.sourceIdeaId).sort()).toEqual(["idea-1", "idea-2"]);
    expect(promotionFor(record, "idea-1")?.input.headline).toBe("Poster ide satu");
    expect(promotionFor(record, "idea-2")?.input.template).toBe("bold");
    record = store.action(principal, analysis.id, { action: "promotion", revision: record.revision, input: { ...first, headline: "Poster ide satu (revisi)" } });
    expect(promotionsOf(record)).toHaveLength(2);
    expect(promotionFor(record, "idea-2")?.input.headline).toBe("Poster ide dua");
    expect(analysisSchema.safeParse({ ...record, promotions: [...promotionsOf(record), promotionsOf(record)[0]] }).success).toBe(false);
    record = store.action(principal, analysis.id, { action: "delete-idea", ideaId: "idea-1", revision: record.revision });
    expect(promotionsOf(record).map((entry) => entry.input.sourceIdeaId)).toEqual(["idea-2"]);
  } finally { store.dispose(); }
});

it("SQLite: desain dan penghapusan persisten, request retired, backup dapat memulihkan, anggaran tidak dikembalikan", async () => {
  const directory = mkdtempSync(join(tmpdir(), "rintis-project-promotion-"));
  let repository = new SqliteAnalysisRepository(directory);
  let store = new AnalysisStore(undefined, () => true, repository);
  const principal = repository.principal;
  const record = { ...reportFixture().analysis, ownerId: principal.ownerId, workspaceId: principal.workspaceId };
  const key = `${principal.ownerId}:${principal.workspaceId}:${crypto.randomUUID()}`;
  repository.insert(record, key, "a".repeat(64));
  try {
    const saved = store.action(principal, record.id, { action: "promotion", revision: record.revision, input: promotionFixture() });
    const backup = await repository.createBackup();
    repository.reserveAI(5000, 5000);
    const budget = repository.aiBudget(5000);
    store.dispose();
    repository = new SqliteAnalysisRepository(directory); store = new AnalysisStore(undefined, () => true, repository);
    expect(store.get(principal, record.id)).toEqual(saved);
    store.remove(principal, record.id, { revision: saved.revision, confirmed: true });
    expect(repository.aiBudget(5000)).toEqual(budget);
    store.dispose();
    repository = new SqliteAnalysisRepository(directory); store = new AnalysisStore(undefined, () => true, repository);
    expect(repository.get(record.id)).toBeUndefined();
    expect(repository.request(key)).toEqual({ id: null, digest: "a".repeat(64) });
    expect(store.page(principal).counts.total).toBe(0);
    await repository.restore(backup.name);
    expect(store.get(principal, record.id).promotions).toEqual(saved.promotions);
    expect(store.get(principal, record.id).revision).toBeGreaterThan(saved.revision);
    expect(repository.request(key)?.id).toBe(record.id);
    expect(repository.aiBudget(5000)).toEqual(budget);
  } finally { store.dispose(); rmSync(directory, { recursive: true }); }
});
