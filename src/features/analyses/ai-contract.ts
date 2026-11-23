import { z } from "zod";

export const BUSINESS_AI_MODEL = "gpt-5.4-mini-2026-03-17";
export const AI_DAILY_LIMIT_IDR = 5000;
export const AI_USD_TO_IDR = 20000;
export const AI_MAX_OUTPUT_TOKENS = 4096;
// Batas total satu panggilan Copilot, termasuk startup runtime.
export const COPILOT_DEADLINE_MS = 30000;
export const AI_PRICING_VERSION = "gpt-5.4-mini-2026-10-17";
export const BUSINESS_ANALYSIS_POLICY_VERSION = "2.1.0";
export const GEMINI_AI_MODEL = "gemini-3.8-flash";
export const DEFAULT_COPILOT_MODEL = "claude-haiku-5.5";
export const copilotModelIdSchema = z.string().regex(/^[a-zA-Z0-9._-]{1,100}$/)
  .refine((value) => value !== "auto", "Pilih ID model Copilot tertentu, bukan auto.");
export const COPILOT_REQUESTS_PER_MINUTE = 5;
export const copilotAIStatusSchema = z.strictObject({
  ready: z.boolean(), reason: z.string(), model: copilotModelIdSchema,
  usageConfirmed: z.boolean(), authentication: z.literal("local-cli-login"),
  liveVerification: z.literal("not_verified"),
  requestsPerMinute: z.literal(COPILOT_REQUESTS_PER_MINUTE),
});
export type CopilotAIStatus = z.infer<typeof copilotAIStatusSchema>;
// Ledger lama tetap dapat dibaca/dipulihkan, tanpa mengaktifkan provider lamanya.
export const aiUsageSchema = z.object({
  input_tokens: z.number().int().nonnegative().max(1000000),
  output_tokens: z.number().int().nonnegative().max(128000),
});
export type AIUsage = z.infer<typeof aiUsageSchema>;
export const aiBudgetSchema = z.strictObject({
  day: z.string(), limitIdr: z.number().int().min(0).max(AI_DAILY_LIMIT_IDR),
  reservedIdr: z.number().int().nonnegative(), remainingIdr: z.number().int().nonnegative(),
  calls: z.number().int().nonnegative(), unreported: z.number().int().nonnegative(),
});
export const analysisAIStatusSchema = z.strictObject({
  modes: z.tuple([z.literal("mock"), z.literal("copilot")]),
  copilot: copilotAIStatusSchema,
});
export type AnalysisAIStatus = z.infer<typeof analysisAIStatusSchema>;

export function aiBudgetDay(now = new Date()) {
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function reserveCostIdr(requestBytes: number, maxOutputTokens: number) {
  // UTF-8 bytes overestimate text tokens; include framing/schema overhead and 25% FX/tax margin.
  return Math.ceil(((requestBytes + 2048) * 0.75 + maxOutputTokens * 4.5) / 1000000 * AI_USD_TO_IDR * 1.25);
}
