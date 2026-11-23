import "server-only";

import { z } from "zod";
import { copilotModelIdSchema, DEFAULT_COPILOT_MODEL, GEMINI_AI_MODEL } from "@/features/analyses/ai-contract";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  DATABASE_URL: z.url().optional(),
  ANALYSIS_STORAGE: z.enum(["sqlite-local", "server-memory-demo"]).default("sqlite-local"),
  ANALYSIS_DATA_DIR: z.string().trim().min(1).optional(),
  AI_PROVIDER: z.enum(["mock", "copilot"], { error: "Hanya mock atau copilot yang didukung. Provider berbasis API key tidak lagi digunakan." }).default("mock"),
  COPILOT_MODEL: copilotModelIdSchema.default(DEFAULT_COPILOT_MODEL),
  COPILOT_USAGE_CONFIRMED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  // Hanya untuk Chat Agen (mode Gemini). Analisis bisnis tetap memakai AI_PROVIDER.
  GEMINI_API_KEY: z.string().trim().min(20, "GEMINI_API_KEY tampak tidak lengkap.").max(200).optional(),
  GEMINI_MODEL: z.string().regex(/^[a-zA-Z0-9._-]{1,100}$/, "GEMINI_MODEL hanya boleh huruf, angka, titik, garis bawah, atau strip.").default(GEMINI_AI_MODEL),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super("Konfigurasi environment tidak valid. Periksa variabel di .env.");
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

// Nilai kosong di .env diperlakukan sama dengan variabel yang tidak di-set.
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const normalized = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""),
  );
  // Di Vercel, direktori proyek bersifat baca-saja sehingga modul analisis lama otomatis memakai memori bila tidak diatur khusus.
  if (!normalized.ANALYSIS_STORAGE && source.VERCEL && source.VERCEL.trim() !== "" && source.VERCEL !== "0") {
    normalized.ANALYSIS_STORAGE = "server-memory-demo";
  }

  const result = serverEnvSchema.safeParse(normalized);
  if (!result.success) {
    // Hanya nama variabel dan pesan validasi yang dicatat; nilai tidak pernah ikut.
    const issues = result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`);
    throw new EnvValidationError(issues);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
