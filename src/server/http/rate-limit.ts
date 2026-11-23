import "server-only";

export class RateLimitError extends Error {
  constructor(readonly retryAfter: number) { super("Batas permintaan tercapai. Tunggu sebelum mencoba lagi."); }
}

const MAX_BUCKETS = 4096;

export class RateLimiter {
  private windows = new Map<string, { count: number; until: number }>();

  consume(key: string, limit: number, windowMs = 60000) {
    const now = Date.now();
    for (const [id, value] of this.windows) if (value.until <= now) this.windows.delete(id);
    let value = this.windows.get(key);
    if (!value) {
      if (this.windows.size >= MAX_BUCKETS) {
        const oldestKey = this.windows.keys().next().value;
        if (oldestKey !== undefined) this.windows.delete(oldestKey);
      }
      value = { count: 0, until: now + windowMs };
      this.windows.set(key, value);
    }
    if (value.count >= limit) throw new RateLimitError(Math.max(1, Math.ceil((value.until - now) / 1000)));
    value.count++;
  }

  reset(key: string) {
    this.windows.delete(key);
  }

  clear() {
    this.windows.clear();
  }
}

const shared = globalThis as typeof globalThis & { rintisApiLimiter?: RateLimiter };
export const apiLimiter = shared.rintisApiLimiter ??= new RateLimiter();

// Membaca alamat IP pengirim dari proxy tepercaya (bila TRUST_PROXY=true atau berjalan di Vercel) atau fallback ke "local".
export function clientIp(request: Request, env: Record<string, string | undefined> = process.env): string {
  const trustedProxy = env.TRUST_PROXY === "true" || Boolean(env.VERCEL && env.VERCEL !== "0");
  if (!trustedProxy) return "local";
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const raw = forwarded || realIp || "";
  if (!raw || raw.length > 45 || !/^[0-9a-fA-F:.]+$/.test(raw)) return "local";
  return raw.toLowerCase();
}

export function limitRequest(request: Request) {
  const read = request.method === "GET" || request.method === "HEAD";
  const ip = clientIp(request);
  apiLimiter.consume(`${read ? "ip-read" : "ip-write"}:${ip}`, read ? 400 : 60);
  apiLimiter.consume(read ? "global-read" : "global-write", read ? 2400 : 120);
}

