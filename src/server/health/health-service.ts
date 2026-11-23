import "server-only";

import type { HealthReport } from "@/types/api";

export type HealthInput = {
  correlationId: string;
  now: Date;
  databaseUrlConfigured: boolean;
  localDatabaseReady?: boolean;
};

// PostgreSQL hanya konfigurasi; SQLite ditandai siap setelah pemeriksaan repository.
export function buildHealthReport(input: HealthInput): HealthReport {
  return {
    status: "ok",
    service: "ovis-ai",
    timestamp: input.now.toISOString(),
    correlationId: input.correlationId,
    checks: {
      app: "ok",
      database: input.localDatabaseReady ? "sqlite_ready" : input.databaseUrlConfigured ? "configured_not_checked" : "not_configured",
    },
  };
}
