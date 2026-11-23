/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { apiLimiter } from "@/server/http/rate-limit";
import { closeDb } from "@/server/platform/db";
import { clearDeliveryProviders } from "@/server/platform/notify";

export const ADMIN = { email: "admin@konsulara.test", password: "AdminPass12345" };
const ORIGIN = "http://localhost:3000";

type Handler = (request: Request, context: any) => Promise<Response>;
export type Result<T = any> = { status: number; json: T; headers: Headers };

// Memakai basis data sementara yang bersih untuk setiap tes.
export function withFreshPlatform(extraEnv: Record<string, string> = {}) {
  let dir = "";
  const saved: Record<string, string | undefined> = {};
  const keys = ["PLATFORM_DATA_DIR", "ADMIN_EMAIL", "ADMIN_PASSWORD", "PAYMENT_MODE", "BOOKING_PAYMENT_MINUTES", ...Object.keys(extraEnv)];
  beforeEach(() => {
    for (const key of keys) saved[key] = process.env[key];
    dir = mkdtempSync(join(tmpdir(), "konsulara-platform-"));
    process.env.PLATFORM_DATA_DIR = dir;
    process.env.ADMIN_EMAIL = ADMIN.email;
    process.env.ADMIN_PASSWORD = ADMIN.password;
    delete process.env.PAYMENT_MODE;
    delete process.env.BOOKING_PAYMENT_MINUTES;
    Object.assign(process.env, extraEnv);
    closeDb();
    apiLimiter.clear();
    clearDeliveryProviders();
  });
  afterEach(() => {
    closeDb();
    apiLimiter.clear();
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });
}

// Klien tiruan yang menyimpan cookie sesi seperti browser.
export class TestClient {
  cookie: string | null = null;
  async call<T = any>(handler: Handler, method: string, path: string, body?: unknown, params: Record<string, string> = {}, init: { origin?: string | null; raw?: BodyInit; contentType?: string } = {}): Promise<Result<T>> {
    const headers: Record<string, string> = { Host: "localhost:3000" };
    if (init.origin !== null) headers.Origin = init.origin ?? ORIGIN;
    if (body !== undefined || init.raw !== undefined) headers["Content-Type"] = init.contentType ?? "application/json";
    if (this.cookie) headers.Cookie = this.cookie;
    const request = new Request(`${ORIGIN}${path}`, { method, headers, ...(init.raw !== undefined ? { body: init.raw } : body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const response = await handler(request, { params: Promise.resolve(params) });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      this.cookie = pair.endsWith("=") ? null : pair;
    }
    const text = await response.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: response.status, json, headers: response.headers };
  }
}

export const PASSWORD = "KataSandi12345";
let counter = 0;
export function uniqueEmail(prefix = "user") { counter += 1; return `${prefix}${counter}@contoh.test`; }
