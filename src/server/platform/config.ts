import "server-only";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

// Konfigurasi platform dibaca dari environment setiap kali dipakai agar mudah diuji. Tidak ada nilai rahasia yang dicatat.
const schema = z.object({
  PLATFORM_DATA_DIR: z.string().trim().min(1).optional(),
  ANALYSIS_DATA_DIR: z.string().trim().min(1).optional(),
  TURSO_DATABASE_URL: z.string().trim().regex(/^(libsql|https?):\/\/.+/, "TURSO_DATABASE_URL harus diawali libsql:// atau https://.").optional(),
  TURSO_AUTH_TOKEN: z.string().trim().min(10).max(2048).optional(),
  B2_ENDPOINT: z.string().trim().regex(/^https?:\/\/.+/, "B2_ENDPOINT harus diawali https://.").optional(),
  B2_REGION: z.string().trim().min(2).max(64).optional(),
  B2_BUCKET: z.string().trim().min(3).max(63).optional(),
  B2_KEY_ID: z.string().trim().min(6).max(200).optional(),
  B2_APPLICATION_KEY: z.string().trim().min(10).max(256).optional(),
  DATA_ENCRYPTION_KEY: z.string().trim().min(16, "DATA_ENCRYPTION_KEY minimal 16 karakter.").max(512).optional(),
  PAYMENT_MODE: z.enum(["simulated", "midtrans", "disabled"]).default("simulated"),
  PAYOUT_MODE: z.enum(["auto_simulated", "manual"]).default("auto_simulated"),
  MIDTRANS_SERVER_KEY: z.string().trim().min(10).max(200).optional(),
  MIDTRANS_IS_PRODUCTION: z.enum(["true", "false"]).default("false").transform((val) => val === "true"),
  RESEND_API_KEY: z.string().trim().min(10).max(200).optional(),
  EMAIL_FROM: z.string().trim().min(3).max(160).optional(),
  WHATSAPP_API_URL: z.url().optional(),
  WHATSAPP_API_TOKEN: z.string().trim().min(6).max(200).optional(),
  SITE_URL: z.url().optional(),
  ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()).optional(),
  ADMIN_PASSWORD: z.string().min(10).max(128).optional(),
  SESSION_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  BOOKING_PAYMENT_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
});

export type PlatformConfig = z.infer<typeof schema> & { dataDir: string; isVercel: boolean; isTursoConfigured: boolean; isObjectStorageConfigured: boolean };

export function platformConfig(env: Record<string, string | undefined> = process.env): PlatformConfig {
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ""));
  const parsed = schema.parse(cleaned);
  const isVercel = Boolean(env.VERCEL && env.VERCEL.trim() !== "" && env.VERCEL !== "0");
  const fallbackDir = isVercel ? join(tmpdir(), "konsulara-platform") : join(process.cwd(), "data");
  const isTursoConfigured = Boolean(parsed.TURSO_DATABASE_URL && parsed.TURSO_AUTH_TOKEN);
  const isObjectStorageConfigured = Boolean(parsed.B2_ENDPOINT && parsed.B2_BUCKET && parsed.B2_KEY_ID && parsed.B2_APPLICATION_KEY);
  return {
    ...parsed,
    dataDir: parsed.PLATFORM_DATA_DIR ?? parsed.ANALYSIS_DATA_DIR ?? fallbackDir,
    isVercel,
    isTursoConfigured,
    isObjectStorageConfigured,
  };
}
