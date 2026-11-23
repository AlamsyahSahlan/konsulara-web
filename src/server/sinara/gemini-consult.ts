import "server-only";

import type { z } from "zod";

import { getServerEnv } from "@/config/env";
import { AgentRunError } from "@/features/agent-registry/run-contract";
import type { ParsedConsultRequest } from "@/features/sinara/consult-contract";
import { copilotResponseSchema } from "@/server/agents/copilot-provider";
import { RateLimitError, apiLimiter } from "@/server/http/rate-limit";
import { appLogger } from "@/server/logging/app-logger";

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_REQUESTS_PER_MINUTE = 10;
const RESPONSE_LIMIT_BYTES = 128 * 1024;

export function geminiStatus(): { ready: boolean; reason: string; model: string } {
  const env = getServerEnv();
  return env.GEMINI_API_KEY
    ? { ready: true, reason: "", model: env.GEMINI_MODEL }
    : { ready: false, reason: "Isi GEMINI_API_KEY di .env.local lalu restart server.", model: env.GEMINI_MODEL };
}

function failure(status: number, detail: string): AgentRunError {
  appLogger.warn("Gemini menolak permintaan", { code: "GEMINI_PROVIDER_ERROR", status, reason: detail.slice(0, 300) });
  if (status === 429) return new AgentRunError("RATE_LIMITED", "Kuota atau batas Gemini tercapai. Tunggu sebentar lalu coba lagi.");
  if (status === 400 && /api key/i.test(detail)) return new AgentRunError("PROVIDER_DISABLED", "GEMINI_API_KEY tidak valid. Periksa key di .env.local lalu restart server.");
  if (status === 403) return new AgentRunError("PROVIDER_DISABLED", "Akses Gemini ditolak. Periksa GEMINI_API_KEY dan izin project Google.");
  if (status === 404) return new AgentRunError("PROVIDER_DISABLED", "Model Gemini tidak ditemukan. Periksa GEMINI_MODEL di .env.local.");
  if (status === 503) return new AgentRunError("PROVIDER_UNAVAILABLE", "Model Gemini sedang sibuk. Coba kirim ulang beberapa saat lagi.");
  return new AgentRunError("PROVIDER_UNAVAILABLE", "Gemini gagal memproses permintaan. Coba lagi nanti.");
}

export async function runGemini<T>(
  systemPrompt: string, input: ParsedConsultRequest, outputSchema: z.ZodType<T>, signal: AbortSignal, deadlineMs: number,
  normalize: (raw: unknown) => unknown = (raw) => raw,
): Promise<T> {
  const env = getServerEnv();
  if (!env.GEMINI_API_KEY) throw new AgentRunError("PROVIDER_DISABLED", geminiStatus().reason);
  try { apiLimiter.consume("gemini-calls", GEMINI_REQUESTS_PER_MINUTE); }
  catch (error) {
    if (error instanceof RateLimitError) throw new AgentRunError("RATE_LIMITED", `Batas aplikasi Gemini ${GEMINI_REQUESTS_PER_MINUTE} panggilan per menit tercapai.`);
    throw error;
  }

  const instructions = [
    systemPrompt,
    `Kembalikan hanya JSON sesuai schema berikut: ${JSON.stringify(copilotResponseSchema(outputSchema))}`,
  ].join("\n");
  const body = {
    systemInstruction: { parts: [{ text: instructions }] },
    contents: input.messages.map((message) => ({ role: message.role === "agent" ? "model" : "user", parts: [{ text: message.text }] })),
    generationConfig: { responseMimeType: "application/json" },
  };

  let response: Response;
  try {
    response = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(deadlineMs)]),
    });
  } catch {
    if (signal.aborted) throw new AgentRunError("CANCELLED", "Permintaan Gemini dibatalkan.");
    throw new AgentRunError("PROVIDER_UNAVAILABLE", "Gemini tidak dapat dihubungi atau melewati batas waktu.");
  }

  const raw = await response.text();
  if (!response.ok) throw failure(response.status, raw);
  if (Buffer.byteLength(raw, "utf8") > RESPONSE_LIMIT_BYTES) throw new AgentRunError("INVALID_OUTPUT", "Respons Gemini melebihi 128 KiB.");

  let text: string | undefined;
  try {
    const parsed = JSON.parse(raw) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    text = parsed.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
  } catch { /* ditangani di bawah */ }
  if (!text) throw new AgentRunError("INVALID_OUTPUT", "Gemini tidak memberikan jawaban. Coba ubah pertanyaan.");

  let json: unknown;
  try { json = JSON.parse(text); }
  catch { throw new AgentRunError("INVALID_OUTPUT", "Gemini tidak memberikan JSON lengkap."); }
  const result = outputSchema.safeParse(normalize(json));
  if (!result.success) {
    appLogger.warn("Keluaran Gemini tidak sesuai schema", { code: "GEMINI_INVALID_OUTPUT", reason: result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.code}`).join("; ").slice(0, 300) });
    throw new AgentRunError("INVALID_OUTPUT", "Hasil Gemini tidak sesuai format. Coba kirim ulang.");
  }
  return result.data;
}
