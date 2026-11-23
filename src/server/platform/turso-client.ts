import "server-only";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";

import { PlatformError } from "@/server/platform/errors";

export type CapturedWrite = {
  sql: string;
  args: SQLInputValue[];
};

type TursoArg =
  | { type: "null" }
  | { type: "integer"; value: string }
  | { type: "float"; value: number }
  | { type: "text"; value: string }
  | { type: "blob"; base64: string };

type TursoPipelineRequest =
  | { type: "execute"; stmt: { sql: string; args?: TursoArg[] } }
  | { type: "close" };

type TursoColumn = { name: string; decltype?: string | null };
type TursoExecuteResult = {
  cols: TursoColumn[];
  rows: TursoArg[][];
  affected_row_count: number;
  last_insert_rowid?: string | null;
};

type TursoPipelineResponse = {
  results: Array<
    | { type: "ok"; response: { type: "execute"; result: TursoExecuteResult } | { type: "close" } }
    | { type: "error"; error: { message?: string; code?: string } }
  >;
};

export function resolveTursoPipelineUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  const httpBase = trimmed.startsWith("libsql://")
    ? `https://${trimmed.slice("libsql://".length)}`
    : trimmed;
  return httpBase.endsWith("/v2/pipeline") ? httpBase : `${httpBase}/v2/pipeline`;
}

export function encodeTursoArg(val: unknown): TursoArg {
  if (val === null || val === undefined) return { type: "null" };
  if (val instanceof Uint8Array || Buffer.isBuffer(val)) {
    return { type: "blob", base64: Buffer.from(val).toString("base64") };
  }
  if (typeof val === "bigint") return { type: "integer", value: String(val) };
  if (typeof val === "boolean") return { type: "integer", value: val ? "1" : "0" };
  if (typeof val === "number") {
    return Number.isInteger(val) ? { type: "integer", value: String(val) } : { type: "float", value: val };
  }
  return { type: "text", value: String(val) };
}

export function decodeTursoValue(cell: TursoArg): SQLInputValue {
  switch (cell.type) {
    case "null": return null;
    case "integer": return Number(cell.value);
    case "float": return Number(cell.value);
    case "blob": return new Uint8Array(Buffer.from(cell.base64, "base64"));
    case "text":
    default: return cell.value;
  }
}

type SerializedArg =
  | { k: "n" }
  | { k: "i" | "f" | "t" | "b"; v: string | number };

function serializeArgsForLog(args: readonly SQLInputValue[]): string {
  const encoded: SerializedArg[] = args.map((item) => {
    if (item === null || item === undefined) return { k: "n" };
    if (item instanceof Uint8Array || Buffer.isBuffer(item)) {
      return { k: "b", v: Buffer.from(item).toString("base64") };
    }
    if (typeof item === "bigint") return { k: "i", v: String(item) };
    if (typeof item === "number") return Number.isInteger(item) ? { k: "i", v: item } : { k: "f", v: item };
    return { k: "t", v: String(item) };
  });
  return JSON.stringify(encoded);
}

function deserializeArgsFromLog(json: string): SQLInputValue[] {
  const parsed = JSON.parse(json) as SerializedArg[];
  return parsed.map((item) => {
    if (item.k === "n") return null;
    if (item.k === "b") return new Uint8Array(Buffer.from(String(item.v), "base64"));
    if (item.k === "i" || item.k === "f") return Number(item.v);
    return String(item.v);
  });
}

export function splitSqlStatements(script: string): string[] {
  const withoutComments = script
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");
  return withoutComments
    .split(";")
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

async function tursoPipeline(
  url: string,
  authToken: string,
  statements: Array<{ sql: string; args?: readonly unknown[] }>,
): Promise<TursoExecuteResult[]> {
  const endpoint = resolveTursoPipelineUrl(url);
  const requests: TursoPipelineRequest[] = [
    ...statements.map((stmt): TursoPipelineRequest => ({
      type: "execute",
      stmt: {
        sql: stmt.sql,
        ...(stmt.args && stmt.args.length > 0 ? { args: stmt.args.map(encodeTursoArg) } : {}),
      },
    })),
    { type: "close" },
  ];
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ requests }),
    });
  } catch {
    throw new PlatformError("UNAVAILABLE", "Tidak dapat menghubungi basis data awan Turso. Periksa TURSO_DATABASE_URL.");
  }
  if (!response.ok) {
    throw new PlatformError("UNAVAILABLE", `Basis data awan Turso menolak koneksi (HTTP ${response.status}). Periksa TURSO_AUTH_TOKEN.`);
  }
  const payload = (await response.json()) as TursoPipelineResponse;
  const out: TursoExecuteResult[] = [];
  for (const item of payload.results) {
    if (item.type === "error") {
      throw new PlatformError("UNAVAILABLE", `Kesalahan SQL pada Turso: ${item.error.message ?? "unknown"}`);
    }
    if (item.response.type === "execute") {
      out.push(item.response.result);
    }
  }
  return out;
}

const CHANGELOG_DDL = `CREATE TABLE IF NOT EXISTS _konsulara_changelog (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  sql TEXT NOT NULL,
  args_json TEXT NOT NULL,
  created_at TEXT NOT NULL
)`;

export async function hydrateFromTurso(
  rawDb: DatabaseSync,
  url: string,
  authToken: string,
  migrations: readonly string[],
): Promise<number> {
  const [versionRes] = await tursoPipeline(url, authToken, [{ sql: "PRAGMA user_version" }]);
  const remoteVersion = Number(versionRes?.rows[0]?.[0] ? decodeTursoValue(versionRes.rows[0][0]) : 0);

  if (remoteVersion < migrations.length) {
    for (let v = remoteVersion; v < migrations.length; v += 1) {
      const stmts = splitSqlStatements(migrations[v]).map((sql) => ({ sql }));
      await tursoPipeline(url, authToken, [
        { sql: "BEGIN IMMEDIATE" },
        ...stmts,
        { sql: `PRAGMA user_version=${v + 1}` },
        { sql: "COMMIT" },
      ]);
    }
  }
  await tursoPipeline(url, authToken, [{ sql: CHANGELOG_DDL }]);

  const [tablesRes] = await tursoPipeline(url, authToken, [{
    sql: "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != '_konsulara_changelog' ORDER BY name",
  }]);
  const tableNames = (tablesRes?.rows ?? [])
    .map((r) => String(decodeTursoValue(r[0])))
    .filter((name) => /^[a-zA-Z0-9_]+$/.test(name));

  if (tableNames.length === 0) return 0;

  const batchQueries = [
    ...tableNames.map((name) => ({ sql: `SELECT * FROM "${name}"` })),
    { sql: "SELECT COALESCE(MAX(seq), 0) AS max_seq FROM _konsulara_changelog" },
  ];
  const batchResults = await tursoPipeline(url, authToken, batchQueries);
  const maxSeqCell = batchResults[batchResults.length - 1]?.rows[0]?.[0];
  const maxSeq = maxSeqCell ? Number(decodeTursoValue(maxSeqCell)) : 0;

  rawDb.exec("PRAGMA foreign_keys=OFF; BEGIN IMMEDIATE;");
  try {
    for (const name of tableNames) {
      rawDb.exec(`DELETE FROM "${name}"`);
    }
    tableNames.forEach((name, index) => {
      const tableData = batchResults[index];
      if (!tableData || tableData.rows.length === 0) return;
      const colNames = tableData.cols.map((col) => `"${col.name.replace(/"/g, '""')}"`).join(",");
      const placeholders = tableData.cols.map(() => "?").join(",");
      const insert = rawDb.prepare(`INSERT INTO "${name}" (${colNames}) VALUES (${placeholders})`);
      for (const r of tableData.rows) {
        const decoded = r.map(decodeTursoValue);
        insert.run(...decoded);
      }
    });
    rawDb.exec("COMMIT; PRAGMA foreign_keys=ON;");
  } catch (error) {
    rawDb.exec("ROLLBACK; PRAGMA foreign_keys=ON;");
    throw error;
  }
  return maxSeq;
}

export async function syncIncrementalFromTurso(
  rawDb: DatabaseSync,
  url: string,
  authToken: string,
  lastSeq: number,
): Promise<number> {
  const [res] = await tursoPipeline(url, authToken, [{
    sql: "SELECT seq, sql, args_json FROM _konsulara_changelog WHERE seq > ? ORDER BY seq ASC LIMIT 500",
    args: [lastSeq],
  }]);
  if (!res || res.rows.length === 0) return lastSeq;
  let newest = lastSeq;
  rawDb.exec("BEGIN IMMEDIATE");
  try {
    for (const r of res.rows) {
      const seq = Number(decodeTursoValue(r[0]));
      const sql = String(decodeTursoValue(r[1]));
      const args = deserializeArgsFromLog(String(decodeTursoValue(r[2])));
      rawDb.prepare(sql).run(...args);
      if (seq > newest) newest = seq;
    }
    rawDb.exec("COMMIT");
  } catch (error) {
    rawDb.exec("ROLLBACK");
    throw error;
  }
  return newest;
}

export async function flushWritesToTurso(
  url: string,
  authToken: string,
  writes: readonly CapturedWrite[],
): Promise<number> {
  if (writes.length === 0) return 0;
  const now = new Date().toISOString();
  const statements: Array<{ sql: string; args?: readonly unknown[] }> = [{ sql: "BEGIN IMMEDIATE" }];
  for (const item of writes) {
    statements.push({ sql: item.sql, args: item.args });
    statements.push({
      sql: "INSERT INTO _konsulara_changelog (sql, args_json, created_at) VALUES (?, ?, ?)",
      args: [item.sql, serializeArgsForLog(item.args), now],
    });
  }
  statements.push({ sql: "SELECT COALESCE(MAX(seq), 0) AS max_seq FROM _konsulara_changelog" });
  statements.push({ sql: "COMMIT" });

  const results = await tursoPipeline(url, authToken, statements);
  const seqRes = results[results.length - 2];
  const seqCell = seqRes?.rows[0]?.[0];
  return seqCell ? Number(decodeTursoValue(seqCell)) : 0;
}

const MUTATION_SQL_RE = /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i;

export function isMutatingSql(sql: string): boolean {
  return MUTATION_SQL_RE.test(sql);
}
