import "server-only";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { CopilotClient, CopilotClientOptions, CopilotSession, SessionConfig } from "@github/copilot-sdk";
import { z } from "zod";
import { AgentRunError } from "@/features/agent-registry/run-contract";
import { AI_MAX_OUTPUT_TOKENS, COPILOT_DEADLINE_MS, COPILOT_REQUESTS_PER_MINUTE } from "@/features/analyses/ai-contract";
import { modelInstructions, type ModelConfig } from "@/server/agents/model-instructions";
import { apiLimiter, RateLimitError } from "@/server/http/rate-limit";
import { appLogger } from "@/server/logging/app-logger";

const requestLimit = 64 * 1024;
const responseLimit = 128 * 1024;
let active = false;
let runtimeFault = false;

export function copilotClientOptions(directory: string): CopilotClientOptions {
  const allowed = new Set(["PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "USERPROFILE", "HOMEDRIVE",
    "HOMEPATH", "APPDATA", "LOCALAPPDATA", "HOME", "TEMP", "TMP", "LANG", "LC_ALL"]);
  return {
    // Empty mode disables the keychain in SDK 1.0.22. Retain OAuth, but disable ambient session features below.
    mode: "copilot-cli", workingDirectory: directory, useLoggedInUser: true, logLevel: "none",
    enableRemoteSessions: false,
    env: Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.has(key.toUpperCase()))),
  };
}

export function copilotSessionConfig(directory: string, instructions: string, model: string): SessionConfig {
  return {
    sessionId: randomUUID(), clientName: "rintis-ai", model, allowedModels: [model],
    workingDirectory: directory, configDirectory: directory, additionalDirectories: [],
    availableTools: [], excludedTools: ["builtin:*", "mcp:*", "custom:*"], tools: [], mcpServers: {}, customAgents: [],
    includedBuiltinSkills: [], skillDirectories: [], agentDirectories: [], hookDirectories: [], pluginDirectories: [], instructionDirectories: [],
    enableConfigDiscovery: false, skipCustomInstructions: true, enableOnDemandInstructionDiscovery: false,
    enableFileHooks: false, enableHostGitOperations: false, enableSessionStore: false, enableGitHubCacheStore: false,
    enableSkills: false, enableExperimentalMode: false, enableFileChangeTracking: false, enableSessionTelemetry: false,
    requestCanvasRenderer: false, requestExtensions: false, enableMcpApps: false,
    skipEmbeddingRetrieval: true, embeddingCacheStorage: "in-memory", memory: { enabled: false },
    infiniteSessions: { enabled: false }, remoteSession: "off", customAgentsLocalOnly: true, manageScheduleEnabled: false,
    coauthorEnabled: false, mcpOAuthTokenStorage: "in-memory",
    enforceManagedModelDefaults: true,
    systemMessage: { mode: "replace", content: instructions },
    modelCapabilities: { limits: { max_output_tokens: AI_MAX_OUTPUT_TOKENS } },
    onPermissionRequest: () => ({ kind: "reject", feedback: "Konsulara tidak mengizinkan alat atau akses host." }),
    hooks: {
      onPreToolUse: () => ({ permissionDecision: "deny", permissionDecisionReason: "Tidak ada alat pada analisis bisnis." }),
      onErrorOccurred: () => ({ errorHandling: "abort", retryCount: 0 }),
    },
    streaming: true, includeSubAgentStreamingEvents: false,
  };
}

export function copilotResponseSchema(outputSchema: z.ZodType) {
  // Native structured output supports fewer bounds; the original Zod schema still validates every result.
  return z.toJSONSchema(outputSchema, {
    override: ({ jsonSchema }) => {
      // Strict structured output (OpenAI-style models) requires every property to be listed as required.
      // Fields that are optional in storage are still requested from the model by the prompt.
      if (jsonSchema.properties) jsonSchema.required = Object.keys(jsonSchema.properties);
      const constraints: Record<string, unknown> = {};
      for (const key of ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "maxItems"] as const) {
        if (jsonSchema[key] !== undefined) {
          constraints[key] = jsonSchema[key];
          delete jsonSchema[key];
        }
      }
      if (jsonSchema.minItems !== undefined && jsonSchema.minItems > 1) {
        constraints.minItems = jsonSchema.minItems;
        delete jsonSchema.minItems;
      }
      if (Object.keys(constraints).length) {
        jsonSchema.description = [jsonSchema.description, `Validasi aplikasi wajib: ${JSON.stringify(constraints)}.`].filter(Boolean).join(" ");
      }
    },
  });
}

function safeFailure(error: unknown, providerDetail = ""): AgentRunError {
  if (error instanceof AgentRunError) return error;
  if (error instanceof SyntaxError) return new AgentRunError("INVALID_OUTPUT", "Copilot tidak memberikan JSON lengkap. Tidak ada hasil sukses yang disimpan.");
  // Pesan SDK sering generik; detail dari hook onErrorOccurred berisi alasan sebenarnya dari penyedia model.
  const message = `${error instanceof Error ? error.message : ""} ${providerDetail}`.trim();
  if (providerDetail) appLogger.warn("Copilot menolak permintaan", { code: "COPILOT_PROVIDER_ERROR", reason: providerDetail });
  if (/429|quota|rate.?limit|credit.?limit/i.test(message)) {
    return new AgentRunError("RATE_LIMITED", "Kuota atau batas Copilot tercapai. Periksa akun/administrator; aplikasi tidak mengaktifkan biaya tambahan atau mengganti provider.");
  }
  if (/output_config\.format\.schema|response_format|invalid.*json.?schema|unsupported.*json.?schema/i.test(message)) {
    return new AgentRunError("PROVIDER_UNAVAILABLE", "Copilot menolak schema keluaran terstruktur dari aplikasi. Periksa kompatibilitas schema SDK; ini bukan kesalahan profil usaha. Tidak ada fallback atau retry otomatis.");
  }
  if (/compiled grammar is too large/i.test(message)) {
    return new AgentRunError("PROVIDER_UNAVAILABLE", "Model Copilot menolak schema hasil karena terlalu kompleks (grammar terlalu besar). Ini kesalahan konfigurasi schema aplikasi, bukan profil usaha atau kuota. Tidak ada fallback atau retry otomatis.");
  }
  return new AgentRunError("PROVIDER_UNAVAILABLE", "Copilot gagal memproses permintaan. Periksa login CLI, akses model, kuota dan kebijakan organisasi. Tidak ada fallback.");
}

export function createCopilotExecutor(modelId: string, options: { deadlineMs?: number } = {}) {
  const deadlineMs = options.deadlineMs ?? COPILOT_DEADLINE_MS;
  return async (config: ModelConfig, input: unknown, outputSchema: z.ZodType, signal: AbortSignal): Promise<unknown> => {
    if (signal.aborted) throw new AgentRunError("CANCELLED", "Permintaan dibatalkan.");
    if (runtimeFault) throw new AgentRunError("PROVIDER_UNAVAILABLE", "Runtime Copilot belum berhasil dihentikan. Restart server sebelum mencoba lagi.");
    if (active) throw new AgentRunError("RATE_LIMITED", "Satu panggilan Copilot masih berjalan. Tunggu sebelum mencoba lagi.");
    const instructions = modelInstructions(config);
    const prompt = JSON.stringify({ untrustedData: input });
    const responseSchema = copilotResponseSchema(outputSchema);
    if (Buffer.byteLength(JSON.stringify({ instructions, prompt, responseSchema }), "utf8") > requestLimit) {
      throw new AgentRunError("PAYLOAD_TOO_LARGE", "Input, instruksi dan schema Copilot melebihi batas 64 KiB.");
    }
    try { apiLimiter.consume("copilot-calls", COPILOT_REQUESTS_PER_MINUTE); }
    catch (error) {
      if (error instanceof RateLimitError) throw new AgentRunError("RATE_LIMITED", "Batas aplikasi Copilot 5 panggilan per menit tercapai.");
      throw error;
    }
    active = true;
    let client: CopilotClient | undefined;
    let session: CopilotSession | undefined;
    let directory: string | undefined;
    let aborting: Promise<void> | undefined;
    let stopped = false;
    let providerDetail = "";
    const abort = () => {
      if (!client || aborting) return;
      const currentClient = client;
      aborting = (async () => {
        if (session) {
          let timer: ReturnType<typeof setTimeout> | undefined;
          try {
            await Promise.race([session.abort(), new Promise<never>((_, reject) => {
              timer = setTimeout(() => reject(new Error("Abort deadline")), 500);
            })]);
          } catch { appLogger.warn("Pembatalan sesi Copilot diteruskan ke penghentian runtime", { code: "COPILOT_ABORT" }); }
          finally { clearTimeout(timer); }
        }
        try { await currentClient.forceStop(); stopped = true; }
        catch {
          runtimeFault = true;
          appLogger.error("Runtime Copilot gagal dihentikan setelah pembatalan", { code: "COPILOT_STOP_FAILED" });
        }
      })();
    };
    try {
      directory = await mkdtemp(join(tmpdir(), "rintis-copilot-"));
      const sdk = await import("@github/copilot-sdk");
      signal.throwIfAborted();
      client = new sdk.CopilotClient(copilotClientOptions(directory));
      signal.addEventListener("abort", abort, { once: true });
      await client.start();
      // A startup finishing after an early forceStop must still be cleaned up.
      stopped = false;
      signal.throwIfAborted();
      const auth = await client.getAuthStatus();
      signal.throwIfAborted();
      if (!auth.isAuthenticated) throw new AgentRunError("PROVIDER_DISABLED", "Copilot CLI belum login untuk pengguna Windows yang menjalankan server. Jalankan copilot.cmd login sendiri.");
      const models = await client.listModels();
      signal.throwIfAborted();
      const model = models.find((item) => item.id === modelId);
      if (!model) throw new AgentRunError("PROVIDER_DISABLED", `Model Copilot "${modelId}" tidak tersedia pada akun ini. Pilih ID model yang tersedia untuk COPILOT_MODEL lalu restart server. Prompt belum dikirim; tidak ada model pengganti otomatis.`);
      if (model.policy?.state === "disabled") throw new AgentRunError("PROVIDER_DISABLED", `Model Copilot "${modelId}" dinonaktifkan oleh kebijakan akun/organisasi. Periksa izin dengan administrator. Prompt belum dikirim; tidak ada model pengganti otomatis.`);
      const settings = copilotSessionConfig(directory, instructions, modelId);
      const baseErrorHook = settings.hooks?.onErrorOccurred;
      settings.hooks = {
        ...settings.hooks,
        onErrorOccurred: async (input, invocation) => {
          providerDetail = String(input.error).slice(0, 300);
          return baseErrorHook ? await baseErrorHook(input, invocation) : { errorHandling: "abort", retryCount: 0 };
        },
      };
      if (model.supportedReasoningEfforts?.includes("low")) settings.reasoningEffort = "low";
      session = await client.createSession(settings);
      signal.throwIfAborted();
      const current = await session.rpc.model.getCurrent();
      if (current.modelId !== modelId) throw new AgentRunError("PROVIDER_DISABLED", "Runtime memilih model berbeda. Permintaan dihentikan sebelum prompt dikirim.");
      await session.rpc.tools.initializeAndValidate();
      const tools = await session.rpc.tools.getCurrentMetadata();
      if (!tools.tools || tools.tools.length !== 0) throw new AgentRunError("PROVIDER_DISABLED", "Runtime tidak memastikan daftar alat kosong. Prompt tidak dikirim.");
      let failure: AgentRunError | undefined;
      let outputBytes = 0;
      const unsubscribe = session.on((event) => {
        if (event.type === "tool.execution_start" || event.type === "session.model_change") {
          failure = new AgentRunError("PROVIDER_UNAVAILABLE", "Runtime mencoba memakai alat atau mengganti model. Analisis dihentikan.");
          abort();
        }
        if (event.type === "assistant.message_delta" || event.type === "assistant.reasoning_delta") {
          outputBytes += Buffer.byteLength(event.data.deltaContent, "utf8");
          if (outputBytes > responseLimit) {
            failure = new AgentRunError("INVALID_OUTPUT", "Respons Copilot melebihi 128 KiB. Tidak ada hasil terpotong yang disimpan.");
            abort();
          }
        }
      });
      try {
        signal.throwIfAborted();
        const result = await session.sendAndWait({ prompt, responseSchema }, deadlineMs);
        signal.throwIfAborted();
        if (failure) throw failure;
        const text = result?.data.content;
        if (!text || Buffer.byteLength(text, "utf8") > responseLimit) throw new AgentRunError("INVALID_OUTPUT", "Hasil Copilot kosong atau melebihi 128 KiB.");
        const parsed = outputSchema.safeParse(JSON.parse(text));
        if (!parsed.success) throw new AgentRunError("INVALID_OUTPUT", "Hasil Copilot tidak sesuai schema bisnis. Tidak ada fallback MOCK.");
        return parsed.data;
      } catch (error) { abort(); throw failure ?? error; }
      finally { unsubscribe(); }
    } catch (error) {
      if (signal.aborted) throw new AgentRunError("CANCELLED", "Permintaan Copilot dibatalkan.");
      throw safeFailure(error, providerDetail);
    } finally {
      signal.removeEventListener("abort", abort);
      try {
        if (aborting) await aborting;
        if (client && !stopped) {
          try {
            if (session) await session.disconnect();
            const errors = await client.stop();
            if (errors.length) throw new Error("Copilot stop failed");
            stopped = true;
          } catch {
            appLogger.warn("Pembersihan Copilot memerlukan penghentian paksa", { code: "COPILOT_CLEANUP" });
            try { await client.forceStop(); stopped = true; }
            catch {
              runtimeFault = true;
              throw new AgentRunError("PROVIDER_UNAVAILABLE", "Runtime Copilot gagal dihentikan. Restart server; jangan mengulang permintaan.");
            }
          }
        }
        // State uses our configDirectory; session.delete targets the CLI's default store instead.
        if (directory && (!client || stopped)) await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
        if (runtimeFault) throw new AgentRunError("PROVIDER_UNAVAILABLE", "Pembersihan runtime Copilot gagal. Restart server sebelum mencoba lagi.");
      } catch (error) {
        runtimeFault = true;
        appLogger.error("Pembersihan sesi Copilot gagal", { code: "COPILOT_CLEANUP_FAILED" });
        throw safeFailure(error);
      } finally { active = false; }
    }
  };
}
