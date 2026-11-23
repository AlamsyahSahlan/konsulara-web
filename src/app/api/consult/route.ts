import { AgentRunError } from "@/features/agent-registry/run-contract";
import { CONSULT_MAX_BODY_BYTES, CONSULT_REQUESTS_PER_MINUTE, consultRequestSchema, consultResponseSchema, consultStatusSchema } from "@/features/sinara/consult-contract";
import { readJsonBody } from "@/server/http/json-body";
import { apiLimiter, clientIp, RateLimitError } from "@/server/http/rate-limit";
import { readSessionToken, userFromRequest } from "@/server/platform/auth";
import { ensurePlatformReady } from "@/server/platform/db";
import { consultStatus, runConsult } from "@/server/sinara/consult-service";
import { requireSameOrigin, taskHttp } from "@/server/tasks/http";

const GUEST_HOURLY_AI_LIMIT = 8;
const USER_HOURLY_AI_LIMIT = 30;

// Status konfigurasi saja; tidak menjalankan model.
export async function GET(request: Request) {
  return taskHttp(request, consultStatusSchema, () => consultStatus());
}

export async function POST(request: Request) {
  return taskHttp(request, consultResponseSchema, async () => {
    requireSameOrigin(request);
    const ip = clientIp(request);
    apiLimiter.consume(`consult-ip:${ip}`, 10);
    apiLimiter.consume("consult-chat", CONSULT_REQUESTS_PER_MINUTE);
    const parsed = consultRequestSchema.safeParse(await readJsonBody(request, CONSULT_MAX_BODY_BYTES));
    if (!parsed.success) {
      const consent = parsed.error.issues.some((issue) => issue.path[0] === "consent");
      throw new AgentRunError("INVALID_INPUT", consent
        ? "Persetujuan pengiriman pesan ke layanan AI wajib dicentang sebelum mengirim."
        : "Percakapan tidak valid. Pesan terakhir harus dari pengguna dan maksimal 12 pesan.");
    }
    const user = readSessionToken(request) ? (await ensurePlatformReady(), userFromRequest(request)) : null;
    try {
      if (user) {
        apiLimiter.consume(`consult-user-hour:${user.id}`, USER_HOURLY_AI_LIMIT, 3600000);
      } else {
        apiLimiter.consume(`consult-guest-hour:${ip}`, GUEST_HOURLY_AI_LIMIT, 3600000);
      }
    } catch (error) {
      if (error instanceof RateLimitError) {
        throw new AgentRunError(
          "RATE_LIMITED",
          user
            ? "Kuota obrolan AI per jam untuk akunmu sudah tercapai. Coba lagi nanti atau gunakan mode MOCK."
            : "Batas coba obrolan AI tanpa akun tercapai (8 pesan per jam). Masuk ke akunmu untuk kuota lebih besar atau gunakan mode MOCK.",
        );
      }
      throw error;
    }
    return runConsult(parsed.data, request.signal);
  });
}
