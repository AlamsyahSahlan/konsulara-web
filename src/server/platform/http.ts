import "server-only";
import { randomUUID } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";

import { JsonBodyError, readJsonBody } from "@/server/http/json-body";
import { apiLimiter, limitRequest, RateLimitError } from "@/server/http/rate-limit";
import { appLogger } from "@/server/logging/app-logger";
import { ensurePlatformReady, flushPlatformWrites } from "@/server/platform/db";
import { PlatformError } from "@/server/platform/errors";
import { readSessionToken, userFromRequest, type SessionUser } from "@/server/platform/auth";
import { isAllowedOrigin, isSecureRequest } from "@/server/tasks/http";

// Pesan validasi default Zod memakai bahasa Indonesia.
z.config(z.locales.id());

export type Access = "public" | "user" | "consultant" | "admin";

export type RouteContext = {
  request: Request;
  user: SessionUser | null;
  token: string | null;
  correlationId: string;
  secure: boolean;
  setCookie: (value: string) => void;
  json: <S extends z.ZodType>(schema: S, limitBytes?: number) => Promise<z.infer<S>>;
  query: <S extends z.ZodType>(schema: S) => z.infer<S>;
  limit: (key: string, max: number, windowMs?: number) => void;
};

const BASE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
} as const;

export function requireUser(context: RouteContext): SessionUser {
  if (!context.user) throw new PlatformError("UNAUTHENTICATED", "Masuk dulu untuk melanjutkan.");
  return context.user;
}

function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const path = issue?.path.join(".");
  return issue ? (path && !issue.message.includes(path) && issue.code !== "custom" && /^[A-Za-z]/.test(path) ? `${issue.message} (${path})` : issue.message) : "Isian tidak valid.";
}

export function toPlatformError(error: unknown, correlationId: string): PlatformError {
  if (error instanceof PlatformError) return error;
  if (error instanceof RateLimitError) return new PlatformError("RATE_LIMITED", error.message, error.retryAfter);
  if (error instanceof JsonBodyError) {
    return new PlatformError(error.code === "PAYLOAD_TOO_LARGE" ? "PAYLOAD_TOO_LARGE" : error.code === "UNSUPPORTED_MEDIA_TYPE" ? "UNSUPPORTED_MEDIA_TYPE" : "BAD_REQUEST", error.message);
  }
  appLogger.error("Kesalahan tak terduga pada API platform", { correlationId, code: "PLATFORM_UNEXPECTED" });
  return new PlatformError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
}

export async function handle(
  request: Request,
  options: { access: Access; mutate?: boolean; status?: number },
  work: (context: RouteContext) => Promise<unknown> | unknown,
): Promise<Response> {
  const correlationId = randomUUID();
  const cookies: string[] = [];
  // Setiap permintaan platform bergantung pada cookie dan basis data, jadi tidak boleh dieksekusi saat build.
  await connection();
  try {
    limitRequest(request);
    await ensurePlatformReady({ forceSync: Boolean(options.mutate) });
    if (options.mutate) {
      if (!isAllowedOrigin(request)) throw new PlatformError("ORIGIN_FORBIDDEN", "Permintaan harus berasal dari situs ini.");
    }
    const user = userFromRequest(request);
    if (options.access !== "public" && !user) throw new PlatformError("UNAUTHENTICATED", "Masuk dulu untuk melanjutkan.");
    if (options.access === "admin" && user?.role !== "admin") throw new PlatformError("FORBIDDEN", "Halaman ini hanya untuk admin.");
    if (options.access === "consultant" && user?.role !== "konsultan" && user?.role !== "admin") throw new PlatformError("FORBIDDEN", "Halaman ini hanya untuk konsultan.");
    if (options.mutate && user) apiLimiter.consume(`platform-write:${user.id}`, 90);
    const context: RouteContext = {
      request, user, token: readSessionToken(request), correlationId, secure: isSecureRequest(request),
      setCookie: (value) => { cookies.push(value); },
      json: async (schema, limitBytes = 32 * 1024) => {
        const parsed = schema.safeParse(await readJsonBody(request, limitBytes));
        if (!parsed.success) throw new PlatformError("INVALID_INPUT", firstIssue(parsed.error));
        return parsed.data;
      },
      query: (schema) => {
        const parsed = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
        if (!parsed.success) throw new PlatformError("INVALID_INPUT", firstIssue(parsed.error));
        return parsed.data;
      },
      limit: (key, max, windowMs) => apiLimiter.consume(key, max, windowMs),
    };
    const result = await work(context);
    await flushPlatformWrites();
    if (result instanceof Response) {
      for (const [key, value] of Object.entries(BASE_HEADERS)) if (!result.headers.has(key)) result.headers.set(key, value);
      for (const cookie of cookies) result.headers.append("Set-Cookie", cookie);
      return result;
    }
    const headers = new Headers(BASE_HEADERS);
    for (const cookie of cookies) headers.append("Set-Cookie", cookie);
    return Response.json(result ?? { ok: true }, { status: options.status ?? 200, headers });
  } catch (error) {
    unstable_rethrow(error);
    const failure = toPlatformError(error, correlationId);
    if (failure.status >= 500 || failure.code === "RATE_LIMITED") appLogger.warn("Permintaan platform ditolak", { correlationId, code: failure.code, status: failure.status });
    const headers = new Headers(BASE_HEADERS);
    if (failure.status === 429) headers.set("Retry-After", String(failure.retryAfter ?? 60));
    return Response.json({ error: { code: failure.code, message: failure.message, correlationId } }, { status: failure.status, headers });
  }
}

// Membaca body biner (mis. foto) dengan batas ukuran.
export async function readBinaryBody(request: Request, limit: number): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > limit) throw new PlatformError("PAYLOAD_TOO_LARGE", `Berkas maksimal ${Math.round(limit / 1024)} KB.`);
  const reader = request.body?.getReader();
  if (!reader) throw new PlatformError("INVALID_INPUT", "Berkas kosong.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new PlatformError("PAYLOAD_TOO_LARGE", `Berkas maksimal ${Math.round(limit / 1024)} KB.`);
      chunks.push(value);
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  return body;
}
