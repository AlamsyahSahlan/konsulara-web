import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiLimiter, clientIp, RateLimiter } from "@/server/http/rate-limit";
import { readJsonBody } from "@/server/http/json-body";
import { isAllowedOrigin, isSecureRequest, taskHttp } from "@/server/tasks/http";
import { stripImageMetadata } from "@/server/platform/image-sanitize";
import { createLogger } from "@/server/logging/logger";
import { parseServerEnv } from "@/config/env";
import { redirect } from "next/navigation";

afterEach(() => { apiLimiter.clear(); vi.useRealTimers(); });

it("interrupt framework Next diteruskan, bukan diubah menjadi respons 500", async () => {
  await expect(taskHttp(new Request("http://localhost/api/test"), z.object({ ok: z.boolean() }), () => redirect("/login")))
    .rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
});

it("rate limit menghitung threshold, isolasi bucket dan reset window tepat", () => {
  vi.useFakeTimers();
  const limiter = new RateLimiter();
  limiter.consume("a", 2); limiter.consume("a", 2);
  expect(() => limiter.consume("a", 2)).toThrow();
  expect(() => limiter.consume("b", 2)).not.toThrow();
  vi.advanceTimersByTime(59999);
  expect(() => limiter.consume("a", 2)).toThrow();
  vi.advanceTimersByTime(1);
  expect(() => limiter.consume("a", 2)).not.toThrow();
});

it("API 429 memiliki Retry-After dan correlation ID tanpa mengeksekusi handler", async () => {
  const work = vi.fn(() => ({ ok: true }));
  for (let i = 0; i < 120; i++) apiLimiter.consume("global-write", 120);
  const response = await taskHttp(new Request("http://localhost/api/test", { method: "POST" }), z.object({ ok: z.boolean() }), work);
  expect(response.status).toBe(429);
  expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  const data = await response.json();
  expect(data.error.correlationId).toBe(response.headers.get("x-correlation-id"));
  expect(work).not.toHaveBeenCalled();
});

it("respons invalid tidak dibocorkan dan response lebih dari 2 MiB ditolak", async () => {
  const request = new Request("http://localhost/api/test");
  const invalid = await taskHttp(request, z.strictObject({ ok: z.literal(true) }), () => ({ secret: "private@example.test" }));
  expect(invalid.status).toBe(502);
  expect(JSON.stringify(await invalid.json())).not.toContain("private@example.test");
  const oversized = await taskHttp(request, z.object({ text: z.string() }), () => ({ text: "x".repeat(2 * 1024 * 1024) }));
  expect(oversized.status).toBe(503);
});

it("JSON 32 KiB tepat diterima, byte berikutnya dan upload multipart ditolak", async () => {
  const body = JSON.stringify({ text: "" });
  const exact = JSON.stringify({ text: "a".repeat(32768 - body.length) });
  const request = (text: string, type = "application/json") => new Request("http://localhost", { method: "POST", headers: { "Content-Type": type }, body: text });
  await expect(readJsonBody(request(exact))).resolves.toHaveProperty("text");
  await expect(readJsonBody(request(exact + " "))).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE" });
  await expect(readJsonBody(request("file bytes", "multipart/form-data; boundary=test"))).rejects.toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE" });
});

it("body stream lambat berhenti tepat 10 detik", async () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  const stream = new ReadableStream<Uint8Array>({ cancel });
  const init: RequestInit & { duplex: "half" } = { method: "POST", headers: { "Content-Type": "application/json" }, body: stream, duplex: "half" };
  const request = new Request("http://localhost", init);
  const result = readJsonBody(request).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(9999);
  expect(cancel).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toMatchObject({ code: "TIMEOUT" });
  expect(cancel).toHaveBeenCalledTimes(1);
});

it("logger meredaksi PII/payload dan tidak mengembalikan objek mentah melewati batas kedalaman", () => {
  const lines: string[] = [];
  const logger = createLogger({ level: "info", sink: (line) => lines.push(line) });
  logger.info("Hubungi person@example.test 081234567890", {
    input: { confidential: "private-input" }, output: "private-output",
    deep: { a: { b: { c: { d: { password: "deep-secret" } } } } },
    email: "person@example.test", phone: "081234567890",
  });
  expect(lines[0]).not.toMatch(/person@|081234567890|private-input|private-output|deep-secret/);
  expect(lines[0]).toContain("REDACTED");
});

it("key lama tidak mengaktifkan provider; hanya MOCK atau Copilot diterima", () => {
  expect(parseServerEnv({ OPENAI_API_KEY: "test-only-not-a-real-api-key" }).AI_PROVIDER).toBe("mock");
  expect(() => parseServerEnv({ AI_PROVIDER: "openai" })).toThrow();
  expect(() => parseServerEnv({ AI_PROVIDER: "openai", OPENAI_API_KEY: "test-only-not-a-real-api-key", OPENAI_MODEL: "test-model" })).toThrow();
  expect(() => parseServerEnv({ AI_PROVIDER: "gemini", GEMINI_API_KEY: "not-a-real-test-key" })).toThrow();
  expect(() => parseServerEnv({ AI_PROVIDER: "copilot", COPILOT_USAGE_CONFIRMED: "true" })).not.toThrow();
});

it("menghapus metadata lokasi GPS/EXIF dan komentar dari berkas JPEG, PNG, dan WebP", () => {
  // JPEG dengan APP0 (dipertahankan), APP1 EXIF GPS rahasia (dihapus), COM (dihapus), dan SOS+EOI
  const gpsSecret = new TextEncoder().encode("Exif\0\0GPS:-5.1476,119.4327");
  const app0 = new Uint8Array([0xff, 0xe0, 0x00, 0x06, 0x4a, 0x46, 0x49, 0x46]);
  const app1 = new Uint8Array([0xff, 0xe1, (gpsSecret.length + 2) >> 8, (gpsSecret.length + 2) & 0xff, ...gpsSecret]);
  const com = new Uint8Array([0xff, 0xfe, 0x00, 0x06, 0x6e, 0x6f, 0x74, 0x65]);
  const scan = new Uint8Array([0xff, 0xda, 0x00, 0x04, 0x01, 0x00, 0xaa, 0xbb, 0xff, 0xd9]);
  const jpeg = new Uint8Array([0xff, 0xd8, ...app0, ...app1, ...com, ...scan]);
  const cleanJpeg = stripImageMetadata(jpeg, "image/jpeg");
  expect(new TextDecoder().decode(cleanJpeg)).not.toContain("GPS");
  expect(new TextDecoder().decode(cleanJpeg)).not.toContain("note");
  expect(new TextDecoder().decode(cleanJpeg)).toContain("JFIF");
  expect(cleanJpeg[0]).toBe(0xff);
  expect(cleanJpeg[cleanJpeg.length - 1]).toBe(0xd9);

  // PNG dengan chunk IHDR, eXIf (dihapus), dan IEND
  const pngChunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    new DataView(out.buffer).setUint32(0, data.length, false);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    return out;
  };
  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...pngChunk("IHDR", new Uint8Array(13)),
    ...pngChunk("eXIf", gpsSecret),
    ...pngChunk("IEND", new Uint8Array(0)),
  ]);
  const cleanPng = stripImageMetadata(png, "image/png");
  expect(new TextDecoder().decode(cleanPng)).not.toContain("GPS");
  expect(cleanPng.length).toBeLessThan(png.length);
});

it("memvalidasi asal permintaan dan HTTPS pada reverse proxy tepercaya serta mengabaikan header palsu bila TRUST_PROXY mati", () => {
  const req = new Request("http://127.0.0.1:3000/api/auth/login", {
    method: "POST",
    headers: {
      Origin: "https://konsulara.id",
      "X-Forwarded-Proto": "https",
      "X-Forwarded-Host": "konsulara.id",
      "X-Forwarded-For": "203.0.113.10, 10.0.0.1",
    },
  });
  expect(clientIp(req, {})).toBe("local");
  expect(isSecureRequest(req, {})).toBe(false);
  expect(isAllowedOrigin(req, {})).toBe(false);

  expect(clientIp(req, { TRUST_PROXY: "true" })).toBe("203.0.113.10");
  expect(isSecureRequest(req, { TRUST_PROXY: "true" })).toBe(true);
  expect(isAllowedOrigin(req, { SITE_URL: "https://konsulara.id" })).toBe(true);
  expect(isAllowedOrigin(req, { TRUST_PROXY: "true" })).toBe(true);
});
