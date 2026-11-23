import "server-only";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getServerEnv } from "@/config/env";
import { analysisQuerySchema } from "@/features/analyses/analysis-contract";
import { AnalysisStore, analysisStore } from "@/server/analyses/analysis-store";
import { SqliteAnalysisRepository } from "@/server/analyses/sqlite-repository";
import { apiLimiter } from "@/server/http/rate-limit";
import { isLoopbackHost, requestOrigin, taskPrincipal } from "@/server/tasks/http";
import { TaskError } from "@/server/tasks/task-store";

type LocalAnalyses = { repository: SqliteAnalysisRepository; store: AnalysisStore };
const shared = globalThis as typeof globalThis & { rintisLocalAnalyses?: LocalAnalyses };

export function requireLocalAnalysisRequest(request: Request) {
  const url = new URL(requestOrigin(request));
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (!isLoopbackHost(url.hostname) || request.headers.get("host") !== url.host ||
    request.headers.has("forwarded") || (forwardedHost !== null && forwardedHost !== url.host) ||
    (forwardedFor !== null && !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(forwardedFor)) ||
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (request.headers.has("origin") && request.headers.get("origin") !== url.origin)) {
    throw new TaskError(403, "LOCAL_ONLY", "Penyimpanan pribadi hanya tersedia dari aplikasi di komputer ini. Gunakan localhost; jangan publikasikan tanpa autentikasi.");
  }
}

export function getLocalAnalyses(): LocalAnalyses {
  if (!shared.rintisLocalAnalyses) {
    const env = getServerEnv();
    const defaultDir = process.env.VERCEL ? join(tmpdir(), "konsulara-analyses") : join(process.cwd(), "data");
    const repository = new SqliteAnalysisRepository(env.ANALYSIS_DATA_DIR ?? defaultDir);
    try {
      const store = new AnalysisStore(undefined, (principal) => {
        const local = repository.principal;
        return principal.ownerId === local.ownerId && principal.workspaceId === local.workspaceId;
      }, repository);
      shared.rintisLocalAnalyses = { repository, store };
    } catch (error) { repository.close(); throw error; }
  }
  return shared.rintisLocalAnalyses;
}

export function closeLocalAnalyses() {
  shared.rintisLocalAnalyses?.store.dispose();
  delete shared.rintisLocalAnalyses;
}

export function analysisContext(request: Request) {
  if (getServerEnv().ANALYSIS_STORAGE === "server-memory-demo") {
    return { principal: taskPrincipal(request), store: analysisStore };
  }
  requireLocalAnalysisRequest(request);
  const { repository, store } = getLocalAnalyses();
  const principal = repository.principal;
  const read = request.method === "GET";
  apiLimiter.consume(`${principal.ownerId}:${read ? "read" : "write"}`, read ? 240 : 30);
  return { principal, store };
}

export function analysisQuery(request: Request) {
  const entries = [...new URL(request.url).searchParams];
  if (new Set(entries.map(([key]) => key)).size !== entries.length) throw new TaskError(400, "INVALID_QUERY", "Parameter pencarian tidak boleh berulang.");
  const parsed = analysisQuerySchema.safeParse(Object.fromEntries(entries));
  if (!parsed.success) throw new TaskError(400, "INVALID_QUERY", "Pencarian, status, urutan atau halaman analisis tidak valid.");
  return parsed.data;
}
