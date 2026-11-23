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

const config = vi.hoisted(() => ({ directory: "", enabled: true, confirmed: true, geminiKey: "" }));
vi.mock("@/config/env", async (original) => {
  const envModule = await original<typeof import("@/config/env")>();
  return { ...envModule, getServerEnv: () => envModule.parseServerEnv({
    NODE_ENV: "test", ANALYSIS_STORAGE: "sqlite-local", ANALYSIS_DATA_DIR: config.directory,
    AI_PROVIDER: config.enabled ? "copilot" : "mock", COPILOT_MODEL: DEFAULT_COPILOT_MODEL, COPILOT_USAGE_CONFIRMED: String(config.confirmed),
    GEMINI_API_KEY: config.geminiKey, GEMINI_MODEL: "gemini-test",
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
  config.enabled = true; config.confirmed = true; config.geminiKey = "";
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

it("status Gemini mengikuti GEMINI_API_KEY tanpa menghubungi Google", async () => {
  const off = consultStatusSchema.parse(await (await status(request(undefined))).json());
  expect(off.gemini).toMatchObject({ ready: false, model: "gemini-test" });
  expect(off.gemini?.reason).toContain("GEMINI_API_KEY");
  config.geminiKey = "test-key-abcdefghijklmnopqrstuvwxyz";
  const on = consultStatusSchema.parse(await (await status(request(undefined))).json());
  expect(on.gemini).toEqual({ ready: true, reason: "", model: "gemini-test" });
  expect(fetch).not.toHaveBeenCalled();
});

it("mode Gemini mengirim percakapan ke Gemini dan memvalidasi JSON hasilnya", async () => {
  config.geminiKey = "test-key-abcdefghijklmnopqrstuvwxyz";
  const fetchMock = vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(modelResult) }] } }] }));
  vi.stubGlobal("fetch", fetchMock);
  const response = await consult(request({ ...valid(), provider: "gemini" }));
  expect(response.status).toBe(200);
  expect(consultResponseSchema.parse(await response.json())).toMatchObject({ source: "gemini", model: "gemini-test", result: { categoryId: "pemasaran" } });
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent");
  expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key-abcdefghijklmnopqrstuvwxyz");
  const sent = JSON.parse(String(init.body));
  expect(sent.contents).toEqual([{ role: "user", parts: [{ text: messages[0].text }] }]);
  expect(sent.systemInstruction.parts[0].text).toContain("pemasaran = Pemasaran & Penjualan");
  expect(sdk.client.start).not.toHaveBeenCalled();
});

it("Gemini tanpa key, kuota habis, atau JSON tidak valid ditolak tanpa fallback", async () => {
  const noKey = await consult(request({ ...valid(), provider: "gemini" }));
  expect(noKey.status).toBe(503);
  expect((await noKey.json()).error.code).toBe("PROVIDER_DISABLED");
  config.geminiKey = "test-key-abcdefghijklmnopqrstuvwxyz";
  vi.stubGlobal("fetch", vi.fn(async () => new Response("quota", { status: 429 })));
  expect((await consult(request({ ...valid(), provider: "gemini" }))).status).toBe(429);
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ ...modelResult, reply: "" }) }] } }] })));
  expect((await consult(request({ ...valid(), provider: "gemini" }))).status).toBe(502);
  expect(sdk.client.start).not.toHaveBeenCalled();
});

it("keluaran Gemini yang melewati batas dirapikan, bukan ditolak", async () => {
  config.geminiKey = "test-key-abcdefghijklmnopqrstuvwxyz";
  const messy = { ...modelResult, categoryId: "hantu", urgency: "Tinggi", causes: ["x".repeat(400), "b", "c", "d", "e"], followUpQuestion: "y".repeat(300), extra: 1 };
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(messy) }] } }] })));
  const response = await consult(request({ ...valid(), provider: "gemini" }));
  expect(response.status).toBe(200);
  const { result } = consultResponseSchema.parse(await response.json());
  expect(result).toMatchObject({ categoryId: "unknown", urgency: "tinggi" });
  expect(result.causes).toHaveLength(4);
  expect(result.causes[0]).toHaveLength(220);
  expect(result.followUpQuestion).toHaveLength(200);
});

it("membatasi kuota obrolan AI per jam untuk pengunjung tanpa akun agar API key tidak dikuras", async () => {
  config.geminiKey = "test-key-abcdefghijklmnopqrstuvwxyz";
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(modelResult) }] } }] })));
  for (let i = 0; i < 8; i += 1) {
    expect((await consult(request({ ...valid(), provider: "gemini" }))).status).toBe(200);
  }
  const ninth = await consult(request({ ...valid(), provider: "gemini" }));
  expect(ninth.status).toBe(429);
  expect((await ninth.json()).error.message).toMatch(/tanpa akun/i);
});
