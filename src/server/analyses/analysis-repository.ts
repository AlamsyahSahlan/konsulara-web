import "server-only";
import { randomBytes } from "node:crypto";
import {
  ANALYSIS_PAGE_SIZE, analysisSchema, analysisSummarySchema,
  type Analysis, type AnalysisPage, type AnalysisQuery, type AnalysisStorage, type AnalysisSummary,
} from "@/features/analyses/analysis-contract";
import { canReadTask, type TaskPrincipal } from "@/features/tasks/task-contract";

export class AnalysisStorageError extends Error {
  constructor(readonly code: string, message: string, readonly status = 503) { super(message); }
}

export type StoredRequest = { id: string | null; digest: string };
export interface AnalysisRepository {
  readonly storage: AnalysisStorage;
  readonly secret: Uint8Array;
  get(id: string): Analysis | undefined;
  request(key: string): StoredRequest | undefined;
  insert(record: Analysis, key: string, digest: string): void;
  save(record: Analysis, expectedRevision: number): void;
  remove(record: Pick<Analysis, "id" | "revision" | "ownerId" | "workspaceId">): void;
  page(principal: TaskPrincipal, query: AnalysisQuery): AnalysisPage;
  unfinished(): Analysis[];
  prune(keep: (principal: TaskPrincipal) => boolean): string[];
  close(): void;
}

export function summarize(record: Analysis): AnalysisSummary {
  const { id, ownerId, workspaceId, title, createdAt, updatedAt, revision, version, mode, status, planStatus, selectedIdeaId } = record;
  const ideas = record.result?.ideas.map(({ id, title }) => ({ id, title })) ?? [];
  return analysisSummarySchema.parse({ id, ownerId, workspaceId, title, createdAt, updatedAt, revision, version, mode, status, planStatus, selectedIdeaId, ideas });
}

export function pageSummaries(items: AnalysisSummary[], query: AnalysisQuery): AnalysisPage {
  const filtered = items.filter((item) => (query.status === "all" || item.status === query.status) &&
    `${item.title} ${item.id}`.toLocaleLowerCase("id").includes(query.q.toLocaleLowerCase("id")));
  filtered.sort((a, b) => (query.sort === "title" ? a.title.localeCompare(b.title, "id")
    : query.sort === "oldest" ? a.createdAt.localeCompare(b.createdAt)
    : query.sort === "updated" ? b.updatedAt.localeCompare(a.updatedAt) : b.createdAt.localeCompare(a.createdAt)) || a.id.localeCompare(b.id));
  const totalPages = Math.max(1, Math.ceil(filtered.length / ANALYSIS_PAGE_SIZE));
  const page = Math.min(query.page, totalPages);
  return {
    analyses: filtered.slice((page - 1) * ANALYSIS_PAGE_SIZE, page * ANALYSIS_PAGE_SIZE),
    pagination: { page, pageSize: ANALYSIS_PAGE_SIZE, total: filtered.length, totalPages },
    counts: {
      total: items.length, pending: items.filter((item) => ["queued", "running"].includes(item.status)).length,
      completed: items.filter((item) => item.status === "completed").length,
      failed: items.filter((item) => item.status === "failed").length,
      mock: items.filter((item) => item.mode === "mock").length,
      openai: items.filter((item) => item.mode === "openai").length,
      gemini: items.filter((item) => item.mode === "gemini").length,
      copilot: items.filter((item) => item.mode === "copilot").length,
    },
  };
}

export class MemoryAnalysisRepository implements AnalysisRepository {
  readonly storage = "server-memory-demo" as const;
  readonly secret = randomBytes(32);
  private records = new Map<string, Analysis>();
  private requests = new Map<string, StoredRequest>();
  private retiredScopes = new Map<string, TaskPrincipal>();
  get(id: string) { const value = this.records.get(id); return value ? structuredClone(value) : undefined; }
  request(key: string) { const value = this.requests.get(key); return value ? { ...value } : undefined; }
  insert(record: Analysis, key: string, digest: string) {
    this.records.set(record.id, analysisSchema.parse(record));
    this.requests.set(key, { id: record.id, digest });
    this.retiredScopes.delete(key);
  }
  save(record: Analysis, expectedRevision: number) {
    if (this.records.get(record.id)?.revision !== expectedRevision) {
      throw new AnalysisStorageError("STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.", 409);
    }
    this.records.set(record.id, analysisSchema.parse(record));
  }
  remove(record: Pick<Analysis, "id" | "revision" | "ownerId" | "workspaceId">) {
    const current = this.records.get(record.id);
    if (!current || current.revision !== record.revision || current.ownerId !== record.ownerId || current.workspaceId !== record.workspaceId) {
      throw new AnalysisStorageError("STALE_ANALYSIS", "Analisis berubah. Muat ulang sebelum bertindak.", 409);
    }
    for (const [key, request] of this.requests) if (request.id === record.id) {
      this.requests.set(key, { id: null, digest: request.digest });
      this.retiredScopes.set(key, { ownerId: record.ownerId, workspaceId: record.workspaceId, role: "operator" });
    }
    this.records.delete(record.id);
  }
  page(principal: TaskPrincipal, query: AnalysisQuery) {
    return pageSummaries([...this.records.values()].filter((record) => canReadTask(principal, record)).map(summarize), query);
  }
  unfinished() {
    return [...this.records.values()].filter((record) => [record.status, record.planStatus].some((status) => status === "queued" || status === "running")).map((record) => structuredClone(record));
  }
  prune(keep: (principal: TaskPrincipal) => boolean) {
    const removed: string[] = [];
    for (const [id, record] of this.records) {
      if (keep({ ownerId: record.ownerId, workspaceId: record.workspaceId, role: "operator" })) continue;
      this.records.delete(id); removed.push(id);
      for (const [key, request] of this.requests) if (request.id === id) this.requests.delete(key);
    }
    for (const [key, principal] of this.retiredScopes) if (!keep(principal)) { this.requests.delete(key); this.retiredScopes.delete(key); }
    return removed;
  }
  close() { this.records.clear(); this.requests.clear(); this.retiredScopes.clear(); }
}
