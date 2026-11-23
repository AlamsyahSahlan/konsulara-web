import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { JsonBodyError, readJsonBody } from "@/server/http/json-body";
import { appLogger } from "@/server/logging/app-logger";
import { SESSION_MAX_AGE_SECONDS, TaskError, taskStore } from "@/server/tasks/task-store";
import { AgentRunError, RUN_HTTP_STATUS } from "@/features/agent-registry/run-contract";
import { taskSessionResponseSchema } from "@/features/tasks/task-contract";
import { EnvValidationError } from "@/config/env";
import { apiLimiter, limitRequest, RateLimitError } from "@/server/http/rate-limit";
import { requestContext } from "@/server/http/request-context";
import { apiErrorSchema } from "@/features/api/api-contract";
import { AnalysisStorageError } from "@/server/analyses/analysis-repository";

export const TASK_SESSION_COOKIE = "ovis_task_session";
export const TASK_STORAGE = "server-memory-demo" as const;

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
export function isLoopbackHost(host: string) { return LOOPBACK_HOSTS.includes(host); }

export function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  // Next normalizes loopback URLs; retain the browser's alias only on the same port.
  if (host && isLoopbackHost(url.hostname) &&
    LOOPBACK_HOSTS.some((name) => host === `${name}${url.port ? `:${url.port}` : ""}`)) {
    url.host = host;
  }
  return url.origin;
}

export function isAllowedOrigin(request: Request, env: Record<string, string | undefined> = process.env): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  if (origin === requestOrigin(request)) return true;
  const configured = env.SITE_URL?.trim();
  if (configured) {
    try {
      if (origin === new URL(configured).origin) return true;
    } catch { /* abaikan SITE_URL tidak valid */ }
  }
  const vercelHosts = [env.VERCEL_URL?.trim(), env.VERCEL_PROJECT_PRODUCTION_URL?.trim()].filter(Boolean) as string[];
  for (const vh of vercelHosts) {
    if (origin === `https://${vh.replace(/^https?:\/\//, "")}`) return true;
  }
  const trustedProxy = env.TRUST_PROXY === "true" || Boolean(env.VERCEL && env.VERCEL !== "0");
  if (trustedProxy) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host")?.trim();
    if ((proto === "https" || proto === "http") && host && origin === `${proto}://${host}`) return true;
  }
  return false;
}

export function isSecureRequest(request: Request, env: Record<string, string | undefined> = process.env): boolean {
  if (new URL(request.url).protocol === "https:") return true;
  const trustedProxy = env.TRUST_PROXY === "true" || Boolean(env.VERCEL && env.VERCEL !== "0");
  if (trustedProxy && request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() === "https") {
    return true;
  }
  return false;
}

export function requireSameOrigin(request: Request) {
  if (!isAllowedOrigin(request)) {
    throw new TaskError(403, "ORIGIN_FORBIDDEN", "Permintaan perubahan harus berasal dari aplikasi yang sama.");
  }
}

export function taskPrincipal(request: Request) {
  const token = request.headers.get("cookie")?.match(/(?:^|;\s*)ovis_task_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const principal = taskStore.session(token);
  const read = request.method === "GET";
  apiLimiter.consume(`${principal.ownerId}:${read ? "read" : "write"}`, read ? 240 : 30);
  return principal;
}

export async function taskResponse<R extends Response>(request: Request, work: () => Promise<R> | R, options: { allowQuery?: boolean } = {}) {
  const correlationId = randomUUID();
  const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie", "x-correlation-id": correlationId };
  return requestContext.run({ correlationId }, async () => { try {
    limitRequest(request);
    if (new URL(request.url).search && !options.allowQuery) throw new TaskError(400, "INVALID_QUERY", "Endpoint ini tidak menerima query parameter.");
    const response = await work();
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    appLogger.info("Permintaan API selesai", { correlationId, method: request.method, status: response.status });
    return response;
  } catch (error) {
    unstable_rethrow(error);
    const failure = error instanceof TaskError ? error
      : error instanceof AnalysisStorageError ? new TaskError(error.status, error.code, error.message)
      : error instanceof AgentRunError ? new TaskError(RUN_HTTP_STATUS[error.code], error.code, error.message)
      : error instanceof RateLimitError ? new TaskError(429, "RATE_LIMITED", error.message)
      : error instanceof EnvValidationError ? new TaskError(503, "CONFIG_INVALID", "Konfigurasi server tidak valid.")
      : error instanceof JsonBodyError ? new TaskError(
        error.code === "PAYLOAD_TOO_LARGE" ? 413 : error.code === "UNSUPPORTED_MEDIA_TYPE" ? 415 : error.code === "TIMEOUT" ? 408 : 400,
        error.code, error.message,
      ) : new TaskError(500, "REQUEST_FAILED", "Permintaan gagal. Muat ulang untuk memeriksa status sebelum mencoba lagi.");
    appLogger.warn("Permintaan API ditolak", { correlationId, code: failure.code, status: failure.status });
    return NextResponse.json(apiErrorSchema.parse({ error: { code: failure.code, message: failure.message, correlationId } }), {
      status: failure.status, headers: { ...headers, ...(failure.status === 429 ? { "Retry-After": String(error instanceof RateLimitError ? error.retryAfter : 60) } : {}) },
    });
  } });
}

export function taskHttp<T>(request: Request, schema: z.ZodType<T>, work: () => Promise<unknown> | unknown, status = 200, options: { allowQuery?: boolean } = {}) {
  return taskResponse(request, async () => {
    const result = schema.safeParse(await work());
    if (!result.success) throw new TaskError(502, "INVALID_RESPONSE", "Respons server tidak sesuai kontrak. Data tidak ditampilkan.");
    if (Buffer.byteLength(JSON.stringify(result.data), "utf8") > 2 * 1024 * 1024) throw new TaskError(503, "RESPONSE_LIMIT", "Respons melebihi batas aman.");
    return NextResponse.json(result.data, { status });
  }, options);
}

export async function openTaskSession(request: NextRequest) {
  let cookie: string | undefined;
  const response = await taskHttp(request, taskSessionResponseSchema, async () => {
    requireSameOrigin(request);
    apiLimiter.consume("session-bootstrap", 10);
    const parsed = z.strictObject({}).safeParse(await readJsonBody(request));
    if (!parsed.success) throw new TaskError(422, "INVALID_INPUT", "Identitas dan role sesi ditentukan server; body harus {}.");
    const currentToken = request.cookies.get(TASK_SESSION_COOKIE)?.value;
    const session = taskStore.openSession(currentToken);
    if (session.token !== currentToken) cookie = session.token;
    return { principal: session.principal, reset: session.reset };
  });
  if (cookie) response.cookies.set(TASK_SESSION_COOKIE, cookie, {
    httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
    path: "/api", maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
