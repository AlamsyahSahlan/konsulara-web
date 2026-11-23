import { z } from "zod";

import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";

const categoryIds = CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]];
export const consultCategorySchema = z.enum(categoryIds);
const levelSchema = z.enum(["rendah", "sedang", "tinggi"]);

export const CONSULT_MAX_MESSAGES = 12;
export const CONSULT_MAX_BODY_BYTES = 96 * 1024;
export const CONSULT_MAX_TEXT = 5000;
export const CONSULT_REQUESTS_PER_MINUTE = 20;
// Satu giliran chat termasuk startup runtime Copilot (uji live: sekitar 25 detik), jadi lebih longgar dari analisis.
export const CONSULT_DEADLINE_MS = 45000;

export const consultProviderSchema = z.enum(["gemini", "copilot"]);
export type ConsultProvider = z.infer<typeof consultProviderSchema>;

export const consultRequestSchema = z.strictObject({
  // Persetujuan eksplisit: pesan dikirim ke layanan AI pihak ketiga.
  consent: z.literal(true),
  provider: consultProviderSchema.default("copilot"),
  messages: z.array(z.strictObject({
    role: z.enum(["user", "agent"]),
    text: z.string().trim().min(1).max(CONSULT_MAX_TEXT),
  })).min(1).max(CONSULT_MAX_MESSAGES),
}).refine((value) => value.messages.at(-1)?.role === "user", {
  message: "Pesan terakhir harus dari pengguna.", path: ["messages"],
});
export type ConsultRequest = z.input<typeof consultRequestSchema>;
export type ParsedConsultRequest = z.output<typeof consultRequestSchema>;

// Skema keluaran model. Konsultan tidak dipilih model: aplikasi memilih dari katalognya sendiri.
export const consultResultSchema = z.strictObject({
  reply: z.string().trim().min(1).max(CONSULT_MAX_TEXT),
  categoryId: z.union([consultCategorySchema, z.literal("unknown")]),
  confidence: levelSchema,
  urgency: levelSchema,
  urgencyReasons: z.array(z.string().max(160)).max(3),
  relatedCategoryIds: z.array(consultCategorySchema).max(2),
  causes: z.array(z.string().max(220)).max(4),
  nextSteps: z.array(z.string().max(220)).max(4),
  followUpQuestion: z.string().max(200),
  limitations: z.string().max(300),
});
export type ConsultResult = z.infer<typeof consultResultSchema>;

export const consultResponseSchema = z.strictObject({
  source: z.enum(["copilot", "gemini", "safety"]),
  model: z.string().max(100).nullable(),
  result: consultResultSchema,
});
export type ConsultResponse = z.infer<typeof consultResponseSchema>;

export const consultStatusSchema = z.strictObject({
  ready: z.boolean(),
  reason: z.string(),
  model: z.string().max(100),
  requestsPerMinute: z.literal(CONSULT_REQUESTS_PER_MINUTE),
  gemini: z.strictObject({ ready: z.boolean(), reason: z.string(), model: z.string().max(100) }).optional(),
});
export type ConsultStatus = z.infer<typeof consultStatusSchema>;
