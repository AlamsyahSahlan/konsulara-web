import "server-only";
import { join } from "node:path";
import { z } from "zod";

// Konfigurasi platform dibaca dari environment setiap kali dipakai agar mudah diuji. Tidak ada nilai rahasia yang dicatat.
const schema = z.object({
  PLATFORM_DATA_DIR: z.string().trim().min(1).optional(),
  ANALYSIS_DATA_DIR: z.string().trim().min(1).optional(),
  PAYMENT_MODE: z.enum(["simulated", "midtrans", "disabled"]).default("simulated"),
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
  BOOKING_PAYMENT_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
});

export type PlatformConfig = z.infer<typeof schema> & { dataDir: string };

export function platformConfig(env: Record<string, string | undefined> = process.env): PlatformConfig {
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ""));
  const parsed = schema.parse(cleaned);
  return { ...parsed, dataDir: parsed.PLATFORM_DATA_DIR ?? parsed.ANALYSIS_DATA_DIR ?? join(process.cwd(), "data") };
}
