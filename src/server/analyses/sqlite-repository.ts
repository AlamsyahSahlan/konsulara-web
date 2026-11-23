import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, closeSync, lstatSync, mkdirSync, openSync, readdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  ANALYSIS_PAGE_SIZE, analysisPageSchema, analysisSchema,
  type Analysis, type AnalysisQuery,
} from "@/features/analyses/analysis-contract";
import { backupInfoSchema, backupNameSchema, type BackupInfo } from "@/features/analyses/storage-contract";
import { principalSchema, type TaskPrincipal } from "@/features/tasks/task-contract";
import { appLogger } from "@/server/logging/app-logger";
import { AnalysisStorageError, summarize, type AnalysisRepository } from "@/server/analyses/analysis-repository";
import { AI_DAILY_LIMIT_IDR, AI_PRICING_VERSION, BUSINESS_AI_MODEL, aiBudgetDay, aiBudgetSchema, aiUsageSchema, type AIUsage } from "@/features/analyses/ai-contract";
import { AgentRunError } from "@/features/agent-registry/run-contract";

export const ANALYSIS_DB_VERSION = 4;
const aiCallSchema = z.strictObject({
  id: z.string().uuid(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), model: z.literal(BUSINESS_AI_MODEL),
  pricing: z.literal(AI_PRICING_VERSION), reserved_idr: z.number().int().positive().max(AI_DAILY_LIMIT_IDR),
  input_tokens: z.number().int().nonnegative().nullable(), output_tokens: z.number().int().nonnegative().nullable(),
});
const metadataSchema = z.strictObject({
  owner_id: z.string().uuid(), workspace_id: z.string().uuid(),
  fingerprint_key: z.string().regex(/^[a-f0-9]{64}$/),
  revision_floor: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().nonnegative()),
});
const requestRowSchema = z.strictObject({
  request_key: z.string().regex(/^[a-f0-9-]{36}:[a-f0-9-]{36}:[a-f0-9-]{36}$/),
  analysis_id: z.string().uuid(), digest: z.string().regex(/^[a-f0-9]{64}$/),
});
const retiredRowSchema = requestRowSchema.omit({ analysis_id: true });
const recordRowSchema = z.object({
  id: z.string().uuid(), owner_id: z.string().uuid(), workspace_id: z.string().uuid(),
  revision: z.number().int().positive(), title: z.string(), status: z.string(), plan_status: z.string(),
  mode: z.string(), created_at: z.string(), updated_at: z.string(), record: z.string(),
});

function storageFailure(error: unknown): never {
  if (error instanceof AnalysisStorageError || error instanceof AgentRunError) throw error;
  appLogger.error("Penyimpanan analisis lokal gagal", { code: "STORAGE_UNAVAILABLE" });
  throw new AnalysisStorageError("STORAGE_UNAVAILABLE", "Database lokal tidak dapat digunakan. Periksa ruang disk, izin folder, atau server lain yang masih berjalan. Data tidak dialihkan ke memori.");
}
function metadata(db: DatabaseSync) {
  const rows = z.array(z.object({ key: z.string(), value: z.string() })).parse(db.prepare("SELECT key, value FROM metadata").all());
  return metadataSchema.parse(Object.fromEntries(rows.map((row) => [row.key, row.value])));
}
function decode(raw: unknown): Analysis {
  const row = recordRowSchema.parse(raw);
  const record = analysisSchema.parse(JSON.parse(row.record));
  if (record.id !== row.id || record.ownerId !== row.owner_id || record.workspaceId !== row.workspace_id ||
    record.revision !== row.revision || record.title !== row.title || record.status !== row.status ||
    record.planStatus !== row.plan_status || record.mode !== row.mode ||
    record.createdAt !== row.created_at || record.updatedAt !== row.updated_at) {
    throw new AnalysisStorageError("STORAGE_INVALID", "Data dan indeks analisis tidak konsisten. Pulihkan cadangan yang valid.");
  }
  return record;
}
function serialized(record: Analysis) {
  const json = JSON.stringify(analysisSchema.parse(record));
  if (Buffer.byteLength(json, "utf8") > 2 * 1024 * 1024) throw new AnalysisStorageError("STORAGE_LIMIT", "Ukuran analisis melebihi batas aman.", 413);
  return json;
}
function version(db: DatabaseSync) {
  return z.object({ user_version: z.number().int().nonnegative() }).parse(db.prepare("PRAGMA user_version").get()).user_version;
}
function checkDatabase(db: DatabaseSync, legacy = false) {
  const current = version(db);
  if (current !== ANALYSIS_DB_VERSION && !(legacy && [1, 2, 3].includes(current))) throw new AnalysisStorageError("STORAGE_VERSION", "Versi database tidak didukung. Jangan timpa file; gunakan versi aplikasi yang sesuai.");
  const checks = db.prepare("PRAGMA quick_check").all();
  if (checks.length !== 1 || checks[0].quick_check !== "ok") throw new AnalysisStorageError("STORAGE_INVALID", "Pemeriksaan database gagal. Gunakan cadangan yang valid.");
  if (db.prepare("PRAGMA foreign_key_check").all().length) throw new AnalysisStorageError("STORAGE_INVALID", "Relasi database tidak valid.");
  if (db.prepare("SELECT name FROM sqlite_schema WHERE type IN ('trigger','view')").all().length) throw new AnalysisStorageError("STORAGE_INVALID", "Database memuat struktur yang tidak didukung.");
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((row) => row.name);
  if (JSON.stringify(tables) !== JSON.stringify([...(current >= 2 ? ["ai_calls"] : []), "analyses", "metadata", "requests", "retired_requests"])) {
    throw new AnalysisStorageError("STORAGE_INVALID", "Struktur tabel database tidak sesuai.");
  }
  return metadata(db);
}

export class SqliteAnalysisRepository implements AnalysisRepository {
  readonly storage = "sqlite-local" as const;
  readonly directory: string;
  readonly file: string;
  private db: DatabaseSync;
  private closed = false;
  private backingUp = false;

  constructor(directory: string) {
    this.directory = resolve(directory);
    this.file = join(this.directory, "analyses.sqlite");
    const publicPath = relative(join(process.cwd(), "public"), this.directory);
    const outsidePublic = publicPath === ".." || publicPath.startsWith(`..${sep}`) || isAbsolute(publicPath);
    if (relative(process.cwd(), this.directory) === "" || !outsidePublic) {
      throw new AnalysisStorageError("STORAGE_LOCATION", "Folder data tidak boleh berada di root proyek atau folder public.");
    }
    try {
      mkdirSync(this.directory, { recursive: true, mode: 0o700 });
      const db = new DatabaseSync(this.file, { timeout: 250 });
      this.db = db;
      try {
        db.exec("PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA locking_mode=EXCLUSIVE;");
        this.transaction(() => {
          const current = version(db);
          if (current === 0) {
            if (db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all().length) {
              throw new AnalysisStorageError("STORAGE_VERSION", "Database tanpa versi berisi data yang tidak dikenali. File tidak diubah.");
            }
            db.exec(`
              CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
              CREATE TABLE analyses (
                id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, workspace_id TEXT NOT NULL,
                title TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed')),
                plan_status TEXT NOT NULL CHECK(plan_status IN ('not_started','queued','running','completed','failed')),
                mode TEXT NOT NULL CHECK(mode IN ('mock','openai')),
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision > 0),
                record TEXT NOT NULL CHECK(json_valid(record))
              ) STRICT;
              CREATE TABLE requests (
                request_key TEXT PRIMARY KEY, analysis_id TEXT NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
                digest TEXT NOT NULL CHECK(length(digest)=64)
              ) STRICT;
              CREATE TABLE retired_requests (request_key TEXT PRIMARY KEY, digest TEXT NOT NULL CHECK(length(digest)=64)) STRICT;
              CREATE INDEX analyses_created ON analyses(owner_id, workspace_id, created_at, id);
              CREATE INDEX analyses_status ON analyses(owner_id, workspace_id, status, created_at);
              CREATE INDEX analyses_updated ON analyses(owner_id, workspace_id, updated_at, id);
              PRAGMA user_version=1;
            `);
            const insert = db.prepare("INSERT INTO metadata(key,value) VALUES (?,?)");
            for (const [key, value] of Object.entries({
              owner_id: randomUUID(), workspace_id: randomUUID(), fingerprint_key: randomBytes(32).toString("hex"), revision_floor: "0",
            })) insert.run(key, value);
          } else if (![1, 2, 3, ANALYSIS_DB_VERSION].includes(current)) {
            throw new AnalysisStorageError("STORAGE_VERSION", "Versi database tidak didukung. File tidak diubah.");
          }
          if (version(db) === 1) {
            checkDatabase(db, true);
            db.exec(`CREATE TABLE ai_calls (
              id TEXT PRIMARY KEY, day TEXT NOT NULL, model TEXT NOT NULL, pricing TEXT NOT NULL,
              reserved_idr INTEGER NOT NULL CHECK(reserved_idr > 0 AND reserved_idr <= 5000),
              input_tokens INTEGER CHECK(input_tokens >= 0), output_tokens INTEGER CHECK(output_tokens >= 0)
            ) STRICT;
            CREATE INDEX ai_calls_day ON ai_calls(day);
            PRAGMA user_version=2;`);
          }
          if (version(db) === 2 || version(db) === 3) {
            checkDatabase(db, true);
            // Copy both FK-related tables before replacing them; all steps share one transaction.
            db.exec(`
              CREATE TABLE analyses_v4 (
                id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, workspace_id TEXT NOT NULL,
                title TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed')),
                plan_status TEXT NOT NULL CHECK(plan_status IN ('not_started','queued','running','completed','failed')),
                mode TEXT NOT NULL CHECK(mode IN ('mock','openai','gemini','copilot')),
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision > 0),
                record TEXT NOT NULL CHECK(json_valid(record))
              ) STRICT;
              INSERT INTO analyses_v4 SELECT * FROM analyses;
              CREATE TABLE requests_v4 (
                request_key TEXT PRIMARY KEY, analysis_id TEXT NOT NULL REFERENCES analyses_v4(id) ON DELETE CASCADE,
                digest TEXT NOT NULL CHECK(length(digest)=64)
              ) STRICT;
              INSERT INTO requests_v4 SELECT * FROM requests;
              DROP TABLE requests;
              DROP TABLE analyses;
              ALTER TABLE analyses_v4 RENAME TO analyses;
              ALTER TABLE requests_v4 RENAME TO requests;
              CREATE INDEX analyses_created ON analyses(owner_id, workspace_id, created_at, id);
              CREATE INDEX analyses_status ON analyses(owner_id, workspace_id, status, created_at);
              CREATE INDEX analyses_updated ON analyses(owner_id, workspace_id, updated_at, id);
              PRAGMA user_version=4;
            `);
            checkDatabase(db);
          }
        });
        checkDatabase(db);
        db.function("rintis_lower", { deterministic: true }, (value) => {
          if (typeof value !== "string") throw new AnalysisStorageError("STORAGE_INVALID", "Indeks pencarian tidak valid.");
          return value.toLocaleLowerCase("id");
        });
        chmodSync(this.file, 0o600);
      } catch (error) { db.close(); throw error; }
    } catch (error) { storageFailure(error); }
  }

  private run<T>(work: () => T): T {
    try { return work(); } catch (error) { return storageFailure(error); }
  }
  private transaction<T>(work: () => T): T {
    return this.run(() => {
      this.db.exec("BEGIN EXCLUSIVE");
      try { const result = work(); this.db.exec("COMMIT"); return result; }
      catch (error) { this.db.exec("ROLLBACK"); throw error; }
    });
  }
  get principal(): TaskPrincipal {
    return this.run(() => {
      const data = metadata(this.db);
      return principalSchema.parse({ ownerId: data.owner_id, workspaceId: data.workspace_id, role: "operator" });
    });
  }
  get secret() { return this.run(() => Buffer.from(metadata(this.db).fingerprint_key, "hex")); }
  health() { return this.run(() => { metadata(this.db); return "sqlite_ready" as const; }); }
  aiBudget(limit: number) {
    return this.run(() => {
      const day = aiBudgetDay();
      const rows = this.db.prepare("SELECT * FROM ai_calls WHERE day=?").all(day).map((row) => aiCallSchema.parse(row));
      const reservedIdr = rows.reduce((sum, row) => sum + row.reserved_idr, 0);
      return aiBudgetSchema.parse({ day, limitIdr: limit, reservedIdr, remainingIdr: Math.max(0, limit - reservedIdr),
        calls: rows.length, unreported: rows.filter((row) => row.input_tokens === null || row.output_tokens === null).length });
    });
  }
  reserveAI(amount: number, limit: number) {
    return this.transaction(() => {
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > this.aiBudget(limit).remainingIdr) {
        throw new AgentRunError("BUDGET_EXCEEDED", "Sisa anggaran harian tidak cukup untuk cadangan biaya panggilan ini. Tidak ada request model yang dikirim. Coba besok (UTC+8) atau gunakan MOCK.");
      }
      const id = randomUUID();
      this.db.prepare("INSERT INTO ai_calls VALUES (?,?,?,?,?,NULL,NULL)").run(id, aiBudgetDay(), BUSINESS_AI_MODEL, AI_PRICING_VERSION, amount);
      return id;
    });
  }
  reportAI(id: string, usage: AIUsage) {
    this.transaction(() => {
      const value = aiUsageSchema.parse(usage);
      const updated = this.db.prepare("UPDATE ai_calls SET input_tokens=?,output_tokens=? WHERE id=? AND input_tokens IS NULL AND output_tokens IS NULL")
        .run(value.input_tokens, value.output_tokens, id);
      if (updated.changes !== 1) throw new AnalysisStorageError("BUDGET_INVALID", "Catatan pemakaian AI tidak sesuai. Cadangan biaya tetap ditahan.");
    });
  }
  get(id: string) {
    return this.run(() => { const row = this.db.prepare("SELECT * FROM analyses WHERE id=?").get(id); return row ? decode(row) : undefined; });
  }
  request(key: string) {
    return this.run(() => {
      const raw = this.db.prepare("SELECT * FROM requests WHERE request_key=?").get(key);
      if (raw) {
        const row = requestRowSchema.parse(raw);
        return { id: row.analysis_id, digest: row.digest };
      }
      const retired = this.db.prepare("SELECT * FROM retired_requests WHERE request_key=?").get(key);
      return retired ? { id: null, digest: retiredRowSchema.parse(retired).digest } : undefined;
    });
  }
  private insertRecord(record: Analysis) {
    this.db.prepare("INSERT INTO analyses VALUES (?,?,?,?,?,?,?,?,?,?,?)").run(
      record.id, record.ownerId, record.workspaceId, record.title, record.status, record.planStatus,
      record.mode, record.createdAt, record.updatedAt, record.revision, serialized(record),
    );
  }
  private noteRevision(revision: number) {
    this.db.prepare("UPDATE metadata SET value=CAST(MAX(CAST(value AS INTEGER),CAST(? AS INTEGER)) AS TEXT) WHERE key='revision_floor'").run(revision);
  }
  insert(record: Analysis, key: string, digest: string) {
    this.transaction(() => {
      this.insertRecord(record);
      this.db.prepare("INSERT INTO requests VALUES (?,?,?)").run(key, record.id, digest);
      this.noteRevision(record.revision);
    });
  }
  save(record: Analysis, expectedRevision: number) {
    this.transaction(() => {
      const result = this.db.prepare(`UPDATE analyses SET title=?,status=?,plan_status=?,mode=?,created_at=?,updated_at=?,revision=?,record=?
        WHERE id=? AND revision=? AND owner_id=? AND workspace_id=?`).run(
        record.title, record.status, record.planStatus, record.mode, record.createdAt, record.updatedAt, record.revision, serialized(record),
        record.id, expectedRevision, record.ownerId, record.workspaceId,
      );
      if (result.changes !== 1) throw new AnalysisStorageError("STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.", 409);
      this.noteRevision(record.revision);
    });
  }
  remove(record: Pick<Analysis, "id" | "revision" | "ownerId" | "workspaceId">) {
    this.transaction(() => {
      const scope = [record.id, record.revision, record.ownerId, record.workspaceId];
      if (!this.db.prepare("SELECT id FROM analyses WHERE id=? AND revision=? AND owner_id=? AND workspace_id=?").get(...scope)) {
        throw new AnalysisStorageError("STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.", 409);
      }
      this.db.prepare("INSERT OR IGNORE INTO retired_requests SELECT request_key,digest FROM requests WHERE analysis_id=?").run(record.id);
      this.db.prepare("DELETE FROM requests WHERE analysis_id=?").run(record.id);
      const removed = this.db.prepare("DELETE FROM analyses WHERE id=? AND revision=? AND owner_id=? AND workspace_id=?").run(...scope);
      if (removed.changes !== 1) throw new AnalysisStorageError("STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.", 409);
      this.noteRevision(record.revision + 1);
    });
  }
  page(principal: TaskPrincipal, query: AnalysisQuery) {
    return this.run(() => {
      const scope = [principal.ownerId, principal.workspaceId];
      const where = "owner_id=? AND workspace_id=? AND (?='all' OR status=?) AND instr(rintis_lower(title || ' ' || id),?)>0";
      const values = [...scope, query.status, query.status, query.q.toLocaleLowerCase("id")];
      const total = z.object({ total: z.number().int().nonnegative() }).parse(this.db.prepare(`SELECT COUNT(*) AS total FROM analyses WHERE ${where}`).get(...values)).total;
      const totalPages = Math.max(1, Math.ceil(total / ANALYSIS_PAGE_SIZE));
      const page = Math.min(query.page, totalPages);
      const order = { newest: "created_at DESC", oldest: "created_at ASC", updated: "updated_at DESC", title: "rintis_lower(title) ASC" }[query.sort];
      const rows = this.db.prepare(`SELECT * FROM analyses WHERE ${where} ORDER BY ${order}, id ASC LIMIT ? OFFSET ?`).all(...values, ANALYSIS_PAGE_SIZE, (page - 1) * ANALYSIS_PAGE_SIZE);
      const counts = this.db.prepare(`SELECT COUNT(*) AS total,
        COUNT(CASE WHEN status IN ('queued','running') THEN 1 END) AS pending,
        COUNT(CASE WHEN status='completed' THEN 1 END) AS completed, COUNT(CASE WHEN status='failed' THEN 1 END) AS failed,
        COUNT(CASE WHEN mode='mock' THEN 1 END) AS mock, COUNT(CASE WHEN mode='openai' THEN 1 END) AS openai,
        COUNT(CASE WHEN mode='gemini' THEN 1 END) AS gemini,
        COUNT(CASE WHEN mode='copilot' THEN 1 END) AS copilot
        FROM analyses WHERE owner_id=? AND workspace_id=?`).get(...scope);
      return analysisPageSchema.parse({ analyses: rows.map((row) => summarize(decode(row))), pagination: { page, pageSize: ANALYSIS_PAGE_SIZE, total, totalPages }, counts });
    });
  }
  unfinished() {
    return this.run(() => this.db.prepare("SELECT * FROM analyses WHERE status IN ('queued','running') OR plan_status IN ('queued','running')").all().map(decode));
  }
  prune() { return []; }

  private get backupDirectory() { return join(this.directory, "backups"); }
  private backupPath(name: string) {
    backupNameSchema.parse(name);
    const path = join(this.backupDirectory, name);
    const info = lstatSync(path);
    if (!info.isFile() || info.isSymbolicLink()) throw new AnalysisStorageError("BACKUP_INVALID", "Cadangan harus berupa file database lokal biasa.", 422);
    return path;
  }
  private backupInfo(name: string): BackupInfo {
    const info = statSync(this.backupPath(name));
    return backupInfoSchema.parse({ name, createdAt: info.mtime.toISOString(), bytes: info.size });
  }
  backups() {
    return this.run(() => {
      mkdirSync(this.backupDirectory, { recursive: true, mode: 0o700 });
      return readdirSync(this.backupDirectory).filter((name) => backupNameSchema.safeParse(name).success).sort().reverse().slice(0, 20).map((name) => this.backupInfo(name));
    });
  }
  async createBackup(): Promise<BackupInfo> {
    if (this.backingUp) throw new AnalysisStorageError("BACKUP_BUSY", "Pembuatan cadangan masih berjalan.", 409);
    this.backingUp = true;
    const name = `backup-${new Date().toISOString().replace(/[-:.]/g, "")}-${randomUUID()}.sqlite`;
    const temporary = join(this.backupDirectory, `${name}.partial`);
    let created = false;
    try {
      mkdirSync(this.backupDirectory, { recursive: true, mode: 0o700 });
      closeSync(openSync(temporary, "wx", 0o600)); created = true;
      await backup(this.db, temporary);
      const copy = new DatabaseSync(temporary, { readOnly: true });
      try { checkDatabase(copy); } finally { copy.close(); }
      renameSync(temporary, join(this.backupDirectory, name)); created = false;
      return this.backupInfo(name);
    } catch (error) { return storageFailure(error); }
    finally {
      this.backingUp = false;
      if (created) this.run(() => unlinkSync(temporary));
    }
  }
  async restore(name: string): Promise<BackupInfo> {
    const source = this.run(() => new DatabaseSync(this.backupPath(name), { readOnly: true, timeout: 250 }));
    try {
      source.exec("PRAGMA trusted_schema=OFF; BEGIN");
      const restoredMetadata = this.run(() => checkDatabase(source, true));
      const calls = version(source) >= 2 ? this.run(() => source.prepare("SELECT * FROM ai_calls").all().map((row) => aiCallSchema.parse(row))) : [];
      for (const row of source.prepare("SELECT * FROM analyses").iterate()) {
        const record = this.run(() => decode(row));
        if (record.ownerId !== restoredMetadata.owner_id || record.workspaceId !== restoredMetadata.workspace_id) {
          throw new AnalysisStorageError("BACKUP_INVALID", "Cadangan memuat identitas analisis yang tidak sesuai.", 422);
        }
      }
      for (const raw of source.prepare("SELECT * FROM requests").iterate()) {
        const row = this.run(() => requestRowSchema.parse(raw));
        if (!row.request_key.startsWith(`${restoredMetadata.owner_id}:${restoredMetadata.workspace_id}:`)) {
          throw new AnalysisStorageError("BACKUP_INVALID", "Identitas permintaan cadangan tidak sesuai.", 422);
        }
      }
      for (const raw of source.prepare("SELECT * FROM retired_requests").iterate()) this.run(() => retiredRowSchema.parse(raw));
      const before = await this.createBackup();
      this.transaction(() => {
        // Restoring analyses must never roll back already-reserved model spending.
        for (const row of calls) {
          const previous = this.db.prepare("SELECT * FROM ai_calls WHERE id=?").get(row.id);
          if (previous) {
            const current = aiCallSchema.parse(previous);
            if (current.day !== row.day || current.reserved_idr !== row.reserved_idr || current.model !== row.model || current.pricing !== row.pricing) {
              throw new AnalysisStorageError("BACKUP_CONFLICT", "Catatan biaya AI cadangan bertentangan dengan riwayat lokal.", 409);
            }
          } else this.db.prepare("INSERT INTO ai_calls VALUES (?,?,?,?,?,?,?)")
            .run(row.id, row.day, row.model, row.pricing, row.reserved_idr, row.input_tokens, row.output_tokens);
        }
        const floor = Math.max(metadata(this.db).revision_floor, restoredMetadata.revision_floor) + 1;
        this.db.exec("INSERT OR IGNORE INTO retired_requests SELECT request_key,digest FROM requests");
        this.db.exec("DELETE FROM requests; DELETE FROM analyses");
        const set = this.db.prepare("UPDATE metadata SET value=? WHERE key=?");
        for (const [key, value] of Object.entries(restoredMetadata)) set.run(String(value), key);
        set.run(String(floor), "revision_floor");
        for (const row of source.prepare("SELECT * FROM analyses").iterate()) {
          const record = decode(row);
          record.revision = Math.max(floor, record.revision + 1);
          record.updatedAt = new Date().toISOString();
          record.audit.push({ at: record.updatedAt, actor: "system", event: "Riwayat dipulihkan dari cadangan lokal; data sebelum pemulihan disimpan dalam cadangan terpisah" });
          this.insertRecord(record); this.noteRevision(record.revision);
        }
        const insert = this.db.prepare("INSERT INTO requests VALUES (?,?,?)");
        const retire = this.db.prepare("INSERT OR IGNORE INTO retired_requests VALUES (?,?)");
        for (const raw of source.prepare("SELECT * FROM retired_requests").iterate()) {
          const row = retiredRowSchema.parse(raw); retire.run(row.request_key, row.digest);
        }
        for (const raw of source.prepare("SELECT * FROM requests").iterate()) {
          const row = requestRowSchema.parse(raw);
          const previous = this.request(row.request_key);
          if (previous && previous.digest !== row.digest) throw new AnalysisStorageError("BACKUP_CONFLICT", "Sidik permintaan cadangan bertentangan dengan riwayat lokal. Pemulihan dibatalkan.", 409);
          insert.run(row.request_key, row.analysis_id, row.digest);
        }
      });
      appLogger.info("Cadangan analisis dipulihkan", { code: "BACKUP_RESTORED" });
      return before;
    } catch (error) { return storageFailure(error); }
    finally { source.close(); }
  }
  close() {
    if (this.closed) return;
    this.run(() => this.db.close()); this.closed = true;
  }
}
