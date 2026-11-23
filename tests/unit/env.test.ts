import { describe, expect, it } from "vitest";
import { EnvValidationError, parseServerEnv } from "@/config/env";

describe("parseServerEnv", () => {
  it("default MOCK; Copilot memakai login lokal dan konfirmasi eksplisit tanpa API key", () => {
    expect(parseServerEnv({})).toMatchObject({
      AI_PROVIDER: "mock", COPILOT_MODEL: "claude-haiku-5.5", COPILOT_USAGE_CONFIRMED: false,
      LOG_LEVEL: "info", NODE_ENV: "development", ANALYSIS_STORAGE: "sqlite-local",
    });
    const env = parseServerEnv({ AI_PROVIDER: "copilot", COPILOT_USAGE_CONFIRMED: "true" });
    expect(env).toMatchObject({ AI_PROVIDER: "copilot", COPILOT_USAGE_CONFIRMED: true });
    expect(env).not.toHaveProperty("OPENAI_API_KEY");
    expect(env).not.toHaveProperty("GEMINI_API_KEY");
    expect(env).not.toHaveProperty("AI_DAILY_BUDGET_IDR");
    expect(() => parseServerEnv({ COPILOT_USAGE_CONFIRMED: "yes" })).toThrow(EnvValidationError);
    expect(() => parseServerEnv({ COPILOT_MODEL: "bad/model" })).toThrow(EnvValidationError);
    expect(() => parseServerEnv({ COPILOT_MODEL: "auto" })).toThrow(EnvValidationError);
  });

  it("menerima ID model Copilot eksplisit tanpa memaksanya kembali ke default", () => {
    expect(parseServerEnv({ COPILOT_MODEL: "gpt-5.6-luna" }).COPILOT_MODEL).toBe("gpt-5.6-luna");
  });

  it.each(["openai", "gemini", "other"])("menolak provider %s, bukan diam-diam beralih ke MOCK", (provider) => {
    expect.assertions(3);
    try {
      parseServerEnv({ AI_PROVIDER: provider, OPENAI_API_KEY: "private-test-value", GEMINI_API_KEY: "private-test-value" });
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      if (!(error instanceof EnvValidationError)) throw error;
      expect(error.issues.join(" ")).toContain("AI_PROVIDER: Hanya mock atau copilot");
      expect(JSON.stringify(error)).not.toContain("private-test-value");
    }
  });

  it("variabel key/budget lama tidak dibaca, divalidasi, atau diteruskan ke konfigurasi aktif", () => {
    const env = parseServerEnv({
      AI_PROVIDER: "copilot", OPENAI_API_KEY: "short", OPENAI_MODEL: "old-model", GEMINI_FREE_TIER_CONFIRMED: "invalid",
      AI_DAILY_BUDGET_IDR: "-1",
    });
    expect(env.AI_PROVIDER).toBe("copilot");
    expect(Object.keys(env)).not.toEqual(expect.arrayContaining(["OPENAI_API_KEY"]));
    expect(JSON.stringify(env)).not.toMatch(/short|old-model|AI_DAILY_BUDGET_IDR|FREE_TIER/);
  });

  it("GEMINI_API_KEY untuk Chat Agen divalidasi dan model punya default", () => {
    expect(parseServerEnv({}).GEMINI_API_KEY).toBeUndefined();
    expect(parseServerEnv({}).GEMINI_MODEL).toBe("gemini-3.8-flash");
    expect(parseServerEnv({ GEMINI_API_KEY: "x".repeat(39), GEMINI_MODEL: "gemini-test" })).toMatchObject({ GEMINI_API_KEY: "x".repeat(39), GEMINI_MODEL: "gemini-test" });
    expect(() => parseServerEnv({ GEMINI_API_KEY: "short" })).toThrow(EnvValidationError);
  });

  it("memperlakukan nilai kosong seperti variabel yang tidak di-set", () => {
    const env = parseServerEnv({ DATABASE_URL: "", AI_PROVIDER: "   ", COPILOT_MODEL: "" });
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.AI_PROVIDER).toBe("mock");
    expect(env.COPILOT_MODEL).toBe("claude-haiku-5.5");
  });

  it("menerima konfigurasi log dan URL database valid", () => {
    const url = "postgresql://localhost:5432/ovis";
    expect(parseServerEnv({ LOG_LEVEL: "debug", DATABASE_URL: url })).toMatchObject({ LOG_LEVEL: "debug", DATABASE_URL: url });
  });

  it("menolak LOG_LEVEL yang tidak dikenal dan menyebutkan nama variabelnya", () => {
    expect.assertions(2);
    try {
      parseServerEnv({ LOG_LEVEL: "verbose" });
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      if (!(error instanceof EnvValidationError)) throw error;
      expect(error.issues.join(" ")).toContain("LOG_LEVEL");
    }
  });

  it("storage analisis tidak fallback untuk konfigurasi salah", () => {
    expect(parseServerEnv({ ANALYSIS_STORAGE: "server-memory-demo" }).ANALYSIS_STORAGE).toBe("server-memory-demo");
    expect(() => parseServerEnv({ ANALYSIS_STORAGE: "invalid" })).toThrow(EnvValidationError);
  });

  it("menolak URL database invalid tanpa menampilkan nilainya", () => {
    expect.assertions(3);
    const value = "bukan-url-rahasia-123";
    try {
      parseServerEnv({ DATABASE_URL: value });
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      if (!(error instanceof EnvValidationError)) throw error;
      expect(error.issues.join(" ")).toContain("DATABASE_URL");
      expect(JSON.stringify(error)).not.toContain(value);
    }
  });
});
