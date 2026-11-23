import { describe, expect, it } from "vitest";

import { buildHealthReport } from "@/server/health/health-service";

describe("buildHealthReport", () => {
  const now = new Date("2026-01-01T10:00:00.000Z");

  it("melaporkan database belum dikonfigurasi ketika DATABASE_URL kosong", () => {
    const report = buildHealthReport({ correlationId: "req-12345678", now, databaseUrlConfigured: false });

    expect(report).toEqual({
      status: "ok",
      service: "ovis-ai",
      timestamp: "2026-01-01T10:00:00.000Z",
      correlationId: "req-12345678",
      checks: { app: "ok", database: "not_configured" },
    });
  });

  it("tidak mengklaim database sehat ketika hanya URL yang dikonfigurasi", () => {
    const report = buildHealthReport({ correlationId: "req-12345678", now, databaseUrlConfigured: true });

    expect(report.checks.database).toBe("configured_not_checked");
  });

  it("tidak menyertakan nilai konfigurasi apa pun dalam laporan", () => {
    const report = buildHealthReport({ correlationId: "req-12345678", now, databaseUrlConfigured: true });

    expect(JSON.stringify(report)).not.toMatch(/postgres|sk-|password/i);
  });
});
