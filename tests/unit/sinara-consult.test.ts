import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CopilotClientOptions } from "@github/copilot-sdk";

import { GET as status, POST as consult } from "@/app/api/consult/route";
import { DEFAULT_COPILOT_MODEL } from "@/features/analyses/ai-contract";
import { SAFETY_MESSAGE } from "@/features/sinara/chat-engine";
import { consultResponseSchema, consultStatusSchema, type ConsultResult } from "@/features/sinara/consult-contract";
import { apiLimiter } from "@/server/http/rate-limit";
import { copilotMock as sdk, resetCopilotMock } from "./copilot-sdk-mock";

const config = vi.hoisted(() => ({ directory: "", enabled: true, confirmed: true }));
vi.mock("@/config/env", async (original) => {
  const envModule = await original<typeof import("@/config/env")>();
  return { ...envModule, getServerEnv: () => envModule.parseServerEnv({
    NODE_ENV: "test", ANALYSIS_STORAGE: "sqlite-local", ANALYSIS_DATA_DIR: config.directory,
    AI_PROVIDER: config.enabled ? "copilot" : "mock", COPILOT_MODEL: DEFAULT_COPILOT_MODEL, COPILOT_USAGE_CONFIRMED: String(config.confirmed),
  }) };
});
vi.mock("@github/copilot-sdk", async () => {
  const { copilotMock } = await import("./copilot-sdk-mock");
  return { CopilotClient: vi.fn(function (options: CopilotClientOptions) { copilotMock.options = options; return copilotMock.client; }) };
});

const modelResult: ConsultResult = {
  reply: "Sepertinya pelanggan berkurang dan promosimu belum menjangkau orang baru.",
  categoryId: "pemasaran", confidence: "sedang", urgency: "sedang",
  urgencyReasons: ["Penurunan sudah tiga bulan."], relatedCategoryIds: ["digital"],
  causes: ["Promosi hanya di satu kanal."], nextSteps: ["Catat omzet per kanal selama tiga bulan."],
  followUpQuestion: "Kanal apa yang paling banyak mendatangkan pembeli?", limitations: "Ini analisis awal; konsultan perlu menilai langsung.",
};
const messages = [{ role: "user", text: "Omzet turun dan pelanggan sepi sejak tiga bulan" }];
const valid = () => ({ consent: true, messages });

function request(payload?: unknown, init: { path?: string; origin?: string; contentType?: string } = {}) {
  return new Request(`http://localhost:3000${init.path ?? "/api/consult"}`, {
    method: payload === undefined ? "GET" : "POST",
    headers: { Host: "localhost:3000", Origin: init.origin ?? "http://localhost:3000", "Content-Type": init.contentType ?? "application/json" },
    ...(payload === undefined ? {} : { body: typeof payload === "string" ? payload : JSON.stringify(payload) }),
  });
}

beforeEach(() => {
  config.directory = mkdtempSync(join(tmpdir(), "sinara-consult-"));
  config.enabled = true; config.confirmed = true;
  resetCopilotMock(modelResult); apiLimiter.clear();
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected live request in consult unit test."); }));
});
afterEach(() => {
  apiLimiter.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks();
  rmSync(config.directory, { recursive: true, maxRetries: 5, retryDelay: 100 });
});

it("status hanya konfigurasi dan tidak menjalankan SDK", async () => {
  const body = consultStatusSchema.parse(await (await status(request(undefined))).json());
  expect(body).toMatchObject({ ready: true, model: DEFAULT_COPILOT_MODEL, requestsPerMinute: 20 });
  expect(sdk.client.start).not.toHaveBeenCalled();
  config.enabled = false;
  const off = consultStatusSchema.parse(await (await status(request(undefined))).json());
  expect(off.ready).toBe(false);
  expect(off.reason).toContain("Copilot belum aktif");
});

it("mengirim percakapan sebagai data tidak tepercaya dan mengembalikan hasil tervalidasi tanpa alat", async () => {
  const response = await consult(request(valid()));
  expect(response.status).toBe(200);
  const body = consultResponseSchema.parse(await response.json());
  expect(body).toMatchObject({ source: "copilot", model: DEFAULT_COPILOT_MODEL });
  expect(body.result.categoryId).toBe("pemasaran");
  expect(sdk.session.sendAndWait).toHaveBeenCalledTimes(1);
  expect(sdk.session.sendAndWait.mock.calls[0][1]).toBe(45000);
  const sent = sdk.session.sendAndWait.mock.calls[0][0] as { prompt: string; responseSchema: unknown };
  expect(JSON.parse(sent.prompt)).toEqual({ untrustedData: { conversation: messages } });
  expect(sent.responseSchema).toBeTruthy();
  const session = sdk.client.createSession.mock.calls[0][0];
  expect(session.availableTools).toEqual([]);
  expect(session.systemMessage).toMatchObject({ mode: "replace" });
  expect(JSON.stringify(session.systemMessage)).toContain("pemasaran = Pemasaran & Penjualan");
  expect(JSON.stringify(session.systemMessage)).toContain("Jangan merekomendasikan konsultan");
  expect(fetch).not.toHaveBeenCalled();
});

it("menolak tanpa persetujuan atau percakapan tidak valid sebelum SDK dijalankan", async () => {
  const noConsent = await consult(request({ consent: false, messages }));
  expect(noConsent.status).toBe(422);
  expect((await noConsent.json()).error.message).toContain("Persetujuan");
  const lastFromAgent = await consult(request({ consent: true, messages: [{ role: "user", text: "halo" }, { role: "agent", text: "hai" }] }));
  expect(lastFromAgent.status).toBe(422);
  expect((await consult(request({ consent: true, messages: [] }))).status).toBe(422);
  expect((await consult(request({ ...valid(), extra: 1 }))).status).toBe(422);
  expect((await consult(request({ consent: true, messages: [{ role: "user", text: "x".repeat(5001) }] }))).status).toBe(422);
  expect(sdk.client.start).not.toHaveBeenCalled();
});

it("menolak asal lintas-origin, media type salah, query, dan body non-JSON", async () => {
  expect((await consult(request(valid(), { origin: "http://evil.example" }))).status).toBe(403);
  expect((await consult(request(valid(), { contentType: "text/plain" }))).status).toBe(415);
  expect((await consult(request(valid(), { path: "/api/consult?x=1" }))).status).toBe(400);
  expect((await consult(request("{bukan json"))).status).toBe(400);
  expect(sdk.client.start).not.toHaveBeenCalled();
});

it("Copilot yang tidak aktif ditolak tanpa fallback ke MOCK", async () => {
  config.enabled = false;
  const response = await consult(request(valid()));
  expect(response.status).toBe(503);
  expect((await response.json()).error.code).toBe("PROVIDER_DISABLED");
  expect(sdk.client.start).not.toHaveBeenCalled();
});

it("pesan krisis dijawab lokal dan tidak dikirim ke model", async () => {
  const response = await consult(request({ consent: true, messages: [{ role: "user", text: "usaha saya hancur, saya ingin bunuh diri" }] }));
  expect(response.status).toBe(200);
  const body = consultResponseSchema.parse(await response.json());
  expect(body).toMatchObject({ source: "safety", model: null });
  expect(body.result.reply).toBe(SAFETY_MESSAGE);
  expect(body.result.categoryId).toBe("unknown");
  expect(sdk.client.start).not.toHaveBeenCalled();
});

it("keluaran model yang melanggar skema ditolak, bukan diperbaiki atau diganti MOCK", async () => {
  sdk.session.sendAndWait.mockResolvedValue({ data: { content: JSON.stringify({ ...modelResult, categoryId: "hantu" }) } });
  const response = await consult(request(valid()));
  expect(response.status).toBe(502);
  expect((await response.json()).error.code).toBe("INVALID_OUTPUT");

  sdk.session.sendAndWait.mockResolvedValue({ data: { content: JSON.stringify({ ...modelResult, consultantId: "rina-kusuma" }) } });
  expect((await consult(request(valid()))).status).toBe(502);
});

it("batas panggilan Copilot per menit ditegakkan", async () => {
  for (let index = 0; index < 5; index += 1) expect((await consult(request(valid()))).status).toBe(200);
  const limited = await consult(request(valid()));
  expect(limited.status).toBe(429);
  expect(limited.headers.get("Retry-After")).toBeTruthy();
  expect(sdk.session.sendAndWait).toHaveBeenCalledTimes(5);
});

it("menolak provider selain copilot (misalnya gemini)", async () => {
  const response = await consult(request({ ...valid(), provider: "gemini" }));
  expect(response.status).toBe(422);
  expect(sdk.client.start).not.toHaveBeenCalled();
});
