import "server-only";

import { CORRELATION_HEADER, resolveCorrelationId } from "@/server/http/correlation-id";
import { appLogger } from "@/server/logging/app-logger";
import { buildHealthReport } from "@/server/health/health-service";
import { getServerEnv } from "@/config/env";
import type { ApiErrorBody } from "@/types/api";
import { connection, NextResponse } from "next/server";
import { apiErrorSchema, healthApiSchema } from "@/features/api/api-contract";
import { limitRequest, RateLimitError } from "@/server/http/rate-limit";
import { getLocalAnalyses, requireLocalAnalysisRequest } from "@/server/analyses/local-service";
import { AnalysisStorageError } from "@/server/analyses/analysis-repository";
import { TaskError } from "@/server/tasks/task-store";

export async function GET(request: Request) {
  await connection();

  const correlationId = resolveCorrelationId(request.headers.get(CORRELATION_HEADER));
  const log = appLogger.child({ correlationId, route: "/api/health" });
  const headers = { [CORRELATION_HEADER]: correlationId, "Cache-Control": "no-store" };

  try {
    limitRequest(request);
    const env = getServerEnv();
    let localDatabaseReady = false;
    if (env.ANALYSIS_STORAGE === "sqlite-local") {
      requireLocalAnalysisRequest(request);
      localDatabaseReady = getLocalAnalyses().repository.health() === "sqlite_ready";
    }
    const report = buildHealthReport({
      correlationId,
      now: new Date(),
      databaseUrlConfigured: env.DATABASE_URL !== undefined,
      localDatabaseReady,
    });
    log.debug("Health check berhasil");
    return NextResponse.json(healthApiSchema.parse(report), { status: 200, headers });
  } catch (error) {
    const known = error instanceof AnalysisStorageError || error instanceof TaskError;
    const code = error instanceof RateLimitError ? "RATE_LIMITED" : known ? error.code : "CONFIG_INVALID";
    const status = error instanceof RateLimitError ? 429 : known ? error.status : 503;
    log.error("Health check gagal", { code });
    const body: ApiErrorBody = {
      error: {
        code,
        message: error instanceof RateLimitError || known ? error.message : "Konfigurasi server tidak valid.",
        correlationId,
      },
    };
    return NextResponse.json(apiErrorSchema.parse(body), { status, headers: { ...headers, ...(error instanceof RateLimitError ? { "Retry-After": String(error.retryAfter) } : {}) } });
  }
}
