import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AnalysisStore } from "@/server/analyses/analysis-store";
import { SqliteAnalysisRepository, ANALYSIS_DB_VERSION } from "@/server/analyses/sqlite-repository";
import { AnalysisStorageError } from "@/server/analyses/analysis-repository";
import { executeAnalysis, type AnalysisExecutor } from "@/server/analyses/executor";
import { analysisQuerySchema, analysisSchema, type AnalysisInput } from "@/features/analyses/analysis-contract";
import { aiBudgetDay, reserveCostIdr, GEMINI_AI_MODEL, BUSINESS_ANALYSIS_POLICY_VERSION } from "@/features/analyses/ai-contract";
import { reportFixture } from "./report-fixture";

const input: AnalysisInput = {
  purpose: "discover", businessStatus: "starting", capital: 2000000, businessModel: "undecided",
  interests: "Makanan", location: "Dekat kampus", targetCustomers: "Mahasiswa", resources: "Bisa memasak",
  constraints: "Takut tidak laku", initialIdea: "", unitCost: null, unitPrice: null, dataAllowed: true,
};
let directory: string;
let stores: AnalysisStore[];
const body = () => ({ requestId: crypto.randomUUID(), input });
function open(executor: AnalysisExecutor = executeAnalysis) {
  const repository = new SqliteAnalysisRepository(directory);
  const store = new AnalysisStore(executor, (principal) =>
    principal.ownerId === repository.principal.ownerId && principal.workspaceId === repository.principal.workspaceId, repository);
  stores.push(store);
  return { repository, store, principal: repository.principal };
}
function makeLegacyDatabase(file: string, version: 1 | 2 | 3) {
  const db = new DatabaseSync(file);
  try {
    // Rebuild the fixture with the actual old CHECK constraint, not just an old version number.
    db.exec(`PRAGMA foreign_keys=OFF; BEGIN;
      CREATE TABLE analyses_legacy (
        id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, workspace_id TEXT NOT NULL,
        title TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed')),
        plan_status TEXT NOT NULL CHECK(plan_status IN ('not_started','queued','running','completed','failed')),
        mode TEXT NOT NULL CHECK(mode IN ('mock','openai'${version === 3 ? ",'gemini'" : ""})),
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision > 0),
        record TEXT NOT NULL CHECK(json_valid(record))
      ) STRICT;
      INSERT INTO analyses_legacy SELECT * FROM analyses;
      DROP TABLE analyses;
      ALTER TABLE analyses_legacy RENAME TO analyses;
      CREATE INDEX analyses_created ON analyses(owner_id, workspace_id, created_at, id);
      CREATE INDEX analyses_status ON analyses(owner_id, workspace_id, status, created_at);
      CREATE INDEX analyses_updated ON analyses(owner_id, workspace_id, updated_at, id);
      ${version === 1 ? "DROP TABLE ai_calls;" : ""}
      PRAGMA user_version=${version}; COMMIT; PRAGMA foreign_keys=ON;`);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(db.prepare("SELECT sql FROM sqlite_schema WHERE name='analyses'").get()?.sql).not.toContain("copilot");
  } finally { db.close(); }
}
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "rintis-sqlite-test-")); stores = []; vi.useFakeTimers();
});
afterEach(() => {
  for (const store of stores) store.dispose();
  vi.useRealTimers(); vi.restoreAllMocks();
  rmSync(directory, { recursive: true });
});

it("root proyek dan semua subfolder public ditolak sebelum database dibuka", () => {
  const root = join(directory, "project");
  vi.spyOn(process, "cwd").mockReturnValue(root);
  const paths = [root, join(root, "public"), join(root, "public", "..private")];
  if (process.platform === "win32") paths.push(root.toUpperCase());
  for (const path of paths) {
    expect(() => { const repository = new SqliteAnalysisRepository(path); repository.close(); }).toThrow("Folder data tidak boleh");
  }
});

it("migrasi v1 menjaga record dan backup lama dapat dipulihkan tanpa mengembalikan anggaran", async () => {
  let current = open();
  const created = current.store.create(current.principal, body());
  await vi.advanceTimersByTimeAsync(0);
  const saved = current.store.get(current.principal, created.id);
  current.store.dispose();
  makeLegacyDatabase(current.repository.file, 1);
  current = open();
  expect(current.store.get(current.principal, created.id)).toEqual(saved);
  vi.useRealTimers();
  const backup = await current.repository.createBackup();
  makeLegacyDatabase(join(directory, "backups", backup.name), 1);
  current.repository.reserveAI(4999, 5000);
  await current.repository.restore(backup.name);
  expect(current.repository.aiBudget(5000).remainingIdr).toBe(1);
  expect(current.store.get(current.principal, created.id).result).toEqual(saved.result);
});

it.each([2, 3] as const)("migrasi v%s ke v4 menjaga FK, identitas, dua arsip, idempotensi, audit dan ledger OpenAI", async (version) => {
  let current = open();
  const request = body();
  const created = current.store.create(current.principal, request);
  await vi.advanceTimersByTimeAsync(0);
  let record = current.store.get(current.principal, created.id);
  for (const ideaId of ["idea-1", "idea-2"]) {
    record = current.store.action(current.principal, record.id, { action: "select", ideaId, revision: record.revision });
    current.store.action(current.principal, record.id, { action: "plan", revision: record.revision });
    await vi.advanceTimersByTimeAsync(0);
    record = current.store.get(current.principal, record.id);
  }
  record.version = "1.2.0";
  current.repository.save(record, record.revision);
  const principal = current.principal;
  const call = current.repository.reserveAI(2000, 5000);
  current.repository.reportAI(call, { input_tokens: 100, output_tokens: 200 });
  const budget = current.repository.aiBudget(5000);
  current.store.dispose();
  makeLegacyDatabase(current.repository.file, version);
  const executor = vi.fn(executeAnalysis);
  current = open(executor);
  expect(current.principal).toEqual(principal);
  expect(current.store.get(principal, record.id)).toEqual(record);
  expect(current.store.create(principal, request)).toEqual(record);
  expect(current.repository.aiBudget(5000)).toEqual(budget);
  expect(record.planVersions).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(0);
  expect(executor).not.toHaveBeenCalled();

  vi.useRealTimers();
  const backup = await current.repository.createBackup();
  makeLegacyDatabase(join(directory, "backups", backup.name), version);
  current.repository.reserveAI(3000, 5000);
  await current.repository.restore(backup.name);
  expect(current.repository.aiBudget(5000)).toMatchObject({ calls: 2, reservedIdr: 5000 });
  expect(current.store.create(principal, request).id).toBe(record.id);
  expect(current.store.get(principal, record.id).planVersions).toEqual(record.planVersions);
  current.store.dispose();
  const db = new DatabaseSync(current.repository.file, { readOnly: true });
  try {
    expect(db.prepare("PRAGMA user_version").get()?.user_version).toBe(ANALYSIS_DB_VERSION);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM requests").get()?.n).toBe(1);
    expect(db.prepare("SELECT sql FROM sqlite_schema WHERE name='analyses'").get()?.sql).toContain("'gemini'");
    expect(db.prepare("SELECT sql FROM sqlite_schema WHERE name='analyses'").get()?.sql).toContain("'copilot'");
  } finally { db.close(); }
});

it.each([2, 3] as const)("kegagalan migrasi v%s ke v4 membatalkan penyalinan tanpa kehilangan data", async (version) => {
  const current = open();
  const request = body();
  const created = current.store.create(current.principal, request);
  await vi.advanceTimersByTimeAsync(0);
  const saved = current.store.get(current.principal, created.id);
  current.store.dispose();
  makeLegacyDatabase(current.repository.file, version);
  const old = new DatabaseSync(current.repository.file);
  old.exec("DROP INDEX analyses_created; CREATE INDEX analyses_created ON retired_requests(digest)");
  const requests = old.prepare("SELECT * FROM requests").all();
  old.close();
  expect(() => open()).toThrow(AnalysisStorageError);
  const db = new DatabaseSync(current.repository.file, { readOnly: true });
  try {
    expect(db.prepare("PRAGMA user_version").get()?.user_version).toBe(version);
    expect(db.prepare("SELECT * FROM requests").all()).toEqual(requests);
    expect(JSON.parse(String(db.prepare("SELECT record FROM analyses").get()?.record))).toEqual(saved);
    expect(db.prepare("SELECT name FROM sqlite_schema WHERE name IN ('analyses_v4','requests_v4')").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally { db.close(); }
});

it("v3 berisi Gemini v1.3.0 beserta dua arsip tetap identik setelah migrasi dan backup/restore", async () => {
  let current = open();
  const record = reportFixture().analysis;
  record.ownerId = current.principal.ownerId; record.workspaceId = current.principal.workspaceId;
  record.mode = "gemini"; record.version = "1.3.0";
  for (const attempt of record.attempts) { attempt.model = GEMINI_AI_MODEL; attempt.policyVersion = BUSINESS_ANALYSIS_POLICY_VERSION; }
  const requestKey = `${record.ownerId}:${record.workspaceId}:${crypto.randomUUID()}`;
  current.repository.insert(record, requestKey, "a".repeat(64));
  const request = current.repository.request(requestKey);
  current.store.dispose();
  makeLegacyDatabase(current.repository.file, 3);
  current = open();
  expect(current.store.get(current.principal, record.id)).toEqual(record);
  expect(current.repository.request(requestKey)).toEqual(request);
  expect(current.repository.page(current.principal, analysisQuerySchema.parse({})).counts).toMatchObject({ gemini: 1, copilot: 0 });
  vi.useRealTimers();
  const backup = await current.repository.createBackup();
  makeLegacyDatabase(join(directory, "backups", backup.name), 3);
  current.repository.reserveAI(5000, 5000);
  await current.repository.restore(backup.name);
  const restored = current.store.get(current.principal, record.id);
  expect(restored).toMatchObject({ mode: "gemini", version: "1.3.0", result: record.result, attempts: record.attempts, planVersions: record.planVersions });
  expect(restored.planVersions).toHaveLength(2);
  expect(current.repository.request(requestKey)).toEqual(request);
  expect(current.repository.aiBudget(5000)).toMatchObject({ calls: 1, reservedIdr: 5000 });
});

it("cadangan biaya atomik bertahan setelah restart/restore, sukses maupun token belum diketahui", async () => {
  let current = open();
  const id = current.repository.reserveAI(2000, 5000);
  current.repository.reportAI(id, { input_tokens: 100, output_tokens: 200 });
  vi.useRealTimers();
  const backup = await current.repository.createBackup();
  current.repository.reserveAI(3000, 5000);
  expect(() => current.repository.reserveAI(1, 5000)).toThrow("anggaran");
  current.store.dispose(); current = open();
  expect(current.repository.aiBudget(5000)).toMatchObject({ reservedIdr: 5000, remainingIdr: 0, calls: 2, unreported: 1 });
  await current.repository.restore(backup.name);
  expect(current.repository.aiBudget(5000).reservedIdr).toBe(5000);
  expect(() => current.repository.reserveAI(1, 5000)).toThrow();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
  expect(current.repository.aiBudget(5000)).toMatchObject({ reservedIdr: 0, remainingIdr: 5000 });
});

it("reset harian UTC+8 dan perhitungan konservatif memiliki batas yang terukur", () => {
  expect(aiBudgetDay(new Date("2026-10-17T15:59:59Z"))).toBe("2026-10-17");
  expect(aiBudgetDay(new Date("2026-10-17T16:00:00Z"))).toBe("2026-10-18");
  expect(reserveCostIdr(10000, 4096)).toBe(687);
  expect(reserveCostIdr(65536, 4096)).toBeLessThanOrEqual(5000);
});

it("migrasi, input, hasil, versi rencana, identitas dan idempotensi tetap ada setelah koneksi dibuka ulang", async () => {
  let current = open();
  const request = body();
  const created = current.store.create(current.principal, request);
  await vi.advanceTimersByTimeAsync(0);
  let saved = current.store.get(current.principal, created.id);
  for (const ideaId of ["idea-1", "idea-2"]) {
    saved = current.store.action(current.principal, saved.id, { action: "select", ideaId, revision: saved.revision });
    current.store.action(current.principal, saved.id, { action: "plan", revision: saved.revision });
    await vi.advanceTimersByTimeAsync(0);
    saved = current.store.get(current.principal, saved.id);
  }
  const owner = current.principal;
  current.store.dispose();
  const executor = vi.fn(executeAnalysis);
  current = open(executor);
  expect(current.principal).toEqual(owner);
  expect(analysisSchema.parse(current.store.get(owner, saved.id))).toEqual(saved);
  expect(saved.planVersions).toHaveLength(2);
  expect(current.store.create(owner, request).id).toBe(saved.id);
  expect(() => current.store.create(owner, { ...request, input: { ...input, capital: 3 } })).toThrow("input berbeda");
  await vi.advanceTimersByTimeAsync(0);
  expect(executor).not.toHaveBeenCalled();
  expect(current.repository.health()).toBe("sqlite_ready");
  expect(current.store.limit).toBeNull();
  expect(() => current.store.get({ ...owner, ownerId: crypto.randomUUID() }, saved.id)).toThrow();
  expect(() => current.store.action({ ...owner, role: "viewer" }, saved.id, { action: "select", ideaId: "idea-1", revision: saved.revision })).toThrow();
});

it("queue yang terputus menjadi gagal, tidak dijalankan ulang; retry manual tetap terbatas dan idempoten", async () => {
  let current = open();
  const request = body();
  const record = current.store.create(current.principal, request);
  current.store.dispose();
  const executor = vi.fn(executeAnalysis);
  current = open(executor);
  const failed = current.store.get(current.principal, record.id);
  expect(failed).toMatchObject({ status: "failed", error: { code: "PROCESS_INTERRUPTED" } });
  expect(failed.attempts[0].finishedAt).not.toBeNull();
  expect(failed.revision).toBeGreaterThan(record.revision);
  expect(current.store.create(current.principal, request).status).toBe("failed");
  await vi.advanceTimersByTimeAsync(0);
  expect(executor).not.toHaveBeenCalled();
  current.store.action(current.principal, record.id, { action: "retry", revision: failed.revision });
  expect(() => current.store.action(current.principal, record.id, { action: "retry", revision: failed.revision })).toThrow();
  await vi.advanceTimersByTimeAsync(0);
  expect(current.store.get(current.principal, record.id).attempts).toHaveLength(2);
  expect(executor).toHaveBeenCalledOnce();
});

it("rencana yang terputus mempertahankan arsip, dan hasil proses lama tidak dapat menimpa pemulihan", async () => {
  let finish!: (value: unknown) => void;
  let current = open((operation, record, signal) => operation === "plan" && record.selectedIdeaId === "idea-2"
    ? new Promise((resolve) => { finish = resolve; }) : executeAnalysis(operation, record, signal));
  let saved = current.store.create(current.principal, body());
  await vi.advanceTimersByTimeAsync(0);
  saved = current.store.get(current.principal, saved.id);
  saved = current.store.action(current.principal, saved.id, { action: "select", ideaId: "idea-1", revision: saved.revision });
  current.store.action(current.principal, saved.id, { action: "plan", revision: saved.revision });
  await vi.advanceTimersByTimeAsync(0);
  saved = current.store.get(current.principal, saved.id);
  const archive = saved.planVersions[0];
  saved = current.store.action(current.principal, saved.id, { action: "select", ideaId: "idea-2", revision: saved.revision });
  current.store.action(current.principal, saved.id, { action: "plan", revision: saved.revision });
  await vi.advanceTimersByTimeAsync(0);
  const running = current.store.get(current.principal, saved.id);
  expect(running.planStatus).toBe("running");
  current.store.dispose(); current = open();
  const recovered = current.store.get(current.principal, saved.id);
  expect(recovered.status).toBe("completed");
  expect(recovered.planStatus).toBe("failed");
  expect(recovered.planVersions).toEqual([archive]);
  finish(await executeAnalysis("plan", running, new AbortController().signal));
  await vi.advanceTimersByTimeAsync(0);
  expect(current.store.get(current.principal, saved.id)).toEqual(recovered);
  const restored = current.store.action(current.principal, saved.id, { action: "select", ideaId: "idea-1", revision: recovered.revision });
  expect(restored.plan).toEqual(archive.plan);
  expect(restored.attempts.filter((item) => item.operation === "plan")).toHaveLength(2);
});

it("riwayat lokal melampaui 10, dipaginasi dan dicari/filter/urut di seluruh database", async () => {
  const { store, principal } = open();
  for (let index = 0; index < 56; index++) {
    store.create(principal, { ...body(), input: { ...input, initialIdea: `Ide ${String(index).padStart(2, "0")}` } });
  }
  await vi.advanceTimersByTimeAsync(0);
  const first = store.page(principal, analysisQuerySchema.parse({ sort: "title" }));
  const third = store.page(principal, analysisQuerySchema.parse({ sort: "title", page: 3 }));
  expect(first.analyses).toHaveLength(25);
  expect(first.counts).toEqual({ total: 56, pending: 0, completed: 56, failed: 0, mock: 56, openai: 0, gemini: 0, copilot: 0 });
  expect(third.analyses).toHaveLength(6);
  expect(third.analyses[0].title).toBe("Ide 50");
  expect(store.page(principal, analysisQuerySchema.parse({ q: "iDE 55" })).pagination.total).toBe(1);
  expect(store.page(principal, analysisQuerySchema.parse({ status: "failed" })).pagination.total).toBe(0);
  expect(store.page(principal, analysisQuerySchema.parse({ q: "%' OR 1=1 --" })).analyses).toEqual([]);
  expect(store.page(principal, analysisQuerySchema.parse({ page: 999 })).pagination.page).toBe(3);
});

it("backup konsisten, restore atomik, cadangan sebelum restore, revisi usang dan deduplikasi tetap terlindungi", async () => {
  const { repository, store, principal } = open();
  const request = body();
  const created = store.create(principal, request);
  await vi.advanceTimersByTimeAsync(0);
  const saved = store.get(principal, created.id);
  vi.useRealTimers();
  const copy = await repository.createBackup();
  vi.useFakeTimers();
  const removedRequest = body();
  store.create(principal, removedRequest);
  await vi.advanceTimersByTimeAsync(0);
  vi.useRealTimers();
  const before = await store.maintenance(async () => {
    const result = await repository.restore(copy.name); store.recoverInterrupted(); return result;
  });
  expect(repository.backups()).toHaveLength(2);
  const reopened = store.get(principal, created.id);
  expect(store.page(principal).counts.total).toBe(1);
  expect(reopened.result).toEqual(saved.result);
  expect(reopened.revision).toBeGreaterThan(saved.revision);
  expect(reopened.audit.at(-1)?.event).toContain("cadangan");
  expect(store.create(principal, request).id).toBe(created.id);
  expect(() => store.create(principal, removedRequest)).toThrow("pernah diproses");
  expect(() => store.action(principal, created.id, { action: "select", ideaId: "idea-1", revision: saved.revision })).toThrow("berubah");
  const db = new DatabaseSync(join(directory, "backups", before.name), { readOnly: true });
  try { expect(db.prepare("SELECT COUNT(*) AS count FROM analyses").get()?.count).toBe(2); } finally { db.close(); }
});

it("restore diblokir selama proses aktif dan file rusak tidak mengganti data", async () => {
  const { repository, store, principal } = open();
  const created = store.create(principal, body());
  await expect(store.maintenance(async () => "unsafe")).rejects.toThrow("Tunggu");
  await vi.advanceTimersByTimeAsync(0);
  vi.useRealTimers();
  const copy = await repository.createBackup();
  const backupFile = join(directory, "backups", copy.name);
  const bytes = readFileSync(backupFile);
  writeFileSync(backupFile, "not a database");
  await expect(repository.restore(copy.name)).rejects.toThrow();
  expect(store.get(principal, created.id).status).toBe("completed");
  writeFileSync(backupFile, bytes);
  await expect(repository.restore("..\\analyses.sqlite")).rejects.toThrow();
  expect(repository.backups()).toHaveLength(1);
});

it("database eksklusif menolak server kedua dan versi yang tidak didukung tanpa fallback memori", () => {
  const { repository, store } = open();
  expect(() => new SqliteAnalysisRepository(directory)).toThrow(AnalysisStorageError);
  expect(repository.health()).toBe("sqlite_ready");
  store.dispose();
  const db = new DatabaseSync(repository.file);
  db.exec("PRAGMA user_version=99"); db.close();
  expect(() => new SqliteAnalysisRepository(directory)).toThrow("Versi database");
  const check = new DatabaseSync(repository.file);
  try { expect(check.prepare("PRAGMA user_version").get()?.user_version).toBe(99); } finally { check.close(); }
});

it("kegagalan commit tidak ditampilkan sebagai hasil sukses dan dapat dipulihkan setelah restart", async () => {
  let current = open();
  const record = current.store.create(current.principal, body());
  const write = vi.spyOn(current.repository, "save").mockImplementation(() => {
    throw new AnalysisStorageError("STORAGE_UNAVAILABLE", "Gagal menulis database.");
  });
  await vi.advanceTimersByTimeAsync(0);
  expect(() => current.store.get(current.principal, record.id)).toThrow("Gagal menulis");
  write.mockRestore(); current.store.dispose(); current = open();
  expect(current.store.get(current.principal, record.id)).toMatchObject({ status: "failed", result: null, error: { code: "PROCESS_INTERRUPTED" } });
});
