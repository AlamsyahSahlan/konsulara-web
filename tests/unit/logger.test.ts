import { describe, expect, it } from "vitest";

import { createLogger, redactString, redactValue, type LogLevel } from "@/server/logging/logger";

function collect(level: LogLevel = "debug") {
  const lines: { entry: Record<string, unknown>; level: LogLevel }[] = [];
  const logger = createLogger({
    level,
    now: () => new Date("2026-01-01T00:00:00.000Z"),
    sink: (line, lineLevel) => lines.push({ entry: JSON.parse(line), level: lineLevel }),
  });
  return { logger, lines };
}

describe("redactValue", () => {
  it("menyembunyikan field yang namanya menunjukkan rahasia", () => {
    const result = redactValue({
      apiKey: "abc",
      OPENAI_API_KEY: "abc",
      password: "p",
      authorization: "Bearer x",
      accessToken: "t",
      userId: "u-1",
    }) as Record<string, unknown>;

    expect(result.apiKey).toBe("[REDACTED]");
    expect(result.OPENAI_API_KEY).toBe("[REDACTED]");
    expect(result.password).toBe("[REDACTED]");
    expect(result.authorization).toBe("[REDACTED]");
    expect(result.accessToken).toBe("[REDACTED]");
    expect(result.userId).toBe("u-1");
  });

  it("menghapus kredensial dari teks bebas", () => {
    expect(redactString("kunci sk-abcdefghijklmnop dipakai")).toBe("kunci [REDACTED] dipakai");
    expect(redactString("header Bearer abc.def-123 ditolak")).toBe("header Bearer [REDACTED] ditolak");
    expect(redactString("koneksi postgres://user:pw@host/db gagal")).toBe(
      "koneksi postgres://[REDACTED] gagal",
    );
  });

  it("meredaksi pesan dan nama error tanpa membuang struktur", () => {
    const result = redactValue(new Error("gagal dengan sk-abcdefghijklmnop")) as Record<string, unknown>;
    expect(result.name).toBe("Error");
    expect(result.message).toBe("gagal dengan [REDACTED]");
  });
});

describe("createLogger", () => {
  it("menulis JSON dengan level, waktu, pesan, dan konteks", () => {
    const { logger, lines } = collect();
    logger.child({ correlationId: "req-12345678" }).info("halo", { route: "/api/health" });

    expect(lines).toHaveLength(1);
    expect(lines[0].level).toBe("info");
    expect(lines[0].entry).toMatchObject({
      level: "info",
      time: "2026-01-01T00:00:00.000Z",
      message: "halo",
      correlationId: "req-12345678",
      route: "/api/health",
    });
  });

  it("membuang log di bawah level minimum", () => {
    const { logger, lines } = collect("warn");
    logger.debug("diabaikan");
    logger.info("juga diabaikan");
    logger.warn("tampil");

    expect(lines.map((line) => line.entry.message)).toEqual(["tampil"]);
  });

  it("tidak membiarkan field pemanggil menimpa level, waktu, atau pesan", () => {
    const { logger, lines } = collect();
    logger.info("pesan asli", { level: "error", time: "palsu", message: "palsu" });

    expect(lines[0].entry).toMatchObject({ level: "info", message: "pesan asli" });
    expect(lines[0].entry.time).toBe("2026-01-01T00:00:00.000Z");
  });

  it("tidak menulis rahasia ke log", () => {
    const { logger, lines } = collect();
    logger.error("gagal memanggil provider", { apiKey: "sk-rahasia-panjang-123", detail: "sk-rahasia-panjang-123" });

    const serialized = JSON.stringify(lines[0].entry);
    expect(serialized).not.toContain("sk-rahasia-panjang-123");
    expect(lines[0].level).toBe("error");
  });
});
