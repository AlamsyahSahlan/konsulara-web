import "server-only";
import { randomUUID } from "node:crypto";
import { findAgentDefinition } from "@/features/agent-registry/registry";
import { AgentRunError, type RunResponse } from "@/features/agent-registry/run-contract";
import type { AgentProvider } from "@/server/agents/provider";
import { mockAgentProvider } from "@/server/agents/mock-provider";
import { appLogger } from "@/server/logging/app-logger";
import { requestContext } from "@/server/http/request-context";
import type { ExecutionMode } from "@/features/agent-registry/run-contract";

export type RunContext = { runId: string; agentId: string; configVersion: string | null; startedAt: string; startedMs: number; mode?: ExecutionMode; correlationId?: string; taskId?: string; workflowId?: string; stepId?: string };

export function createRunContext(agentId: string, trace: Pick<RunContext, "taskId" | "workflowId" | "stepId"> = {}): RunContext {
  return {
    ...trace, correlationId: requestContext.getStore()?.correlationId,
    runId: randomUUID(), agentId, configVersion: findAgentDefinition(agentId)?.version ?? null,
    startedAt: new Date().toISOString(), startedMs: performance.now(),
  };
}

function metadata(context: RunContext) {
  return {
    runId: context.runId, agentId: context.agentId, configVersion: context.configVersion,
    startedAt: context.startedAt, durationMs: Math.max(0, Math.round(performance.now() - context.startedMs)),
    mode: context.mode ?? "mock",
  };
}

export function failedRun(context: RunContext, error: AgentRunError): RunResponse {
  appLogger.warn("Eksekusi agent gagal", { runId: context.runId, correlationId: context.correlationId ?? context.runId, taskId: context.taskId, workflowId: context.workflowId, stepId: context.stepId, agentId: context.agentId, code: error.code });
  return {
    ...metadata(context), status: "failed",
    error: { code: error.code, message: error.message, ...(error.issues ? { issues: error.issues } : {}) },
  };
}

export async function runAgent(
  context: RunContext,
  input: unknown,
  options: { provider?: AgentProvider; signal?: AbortSignal } = {},
): Promise<RunResponse> {
  const definition = findAgentDefinition(context.agentId);
  const provider = options.provider ?? mockAgentProvider;
  context.mode = provider.mode;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    if (!definition) throw new AgentRunError("AGENT_NOT_FOUND", "Agent tidak ditemukan.");
    if (definition.status === "disabled") throw new AgentRunError("AGENT_DISABLED", "Agent dinonaktifkan.");
    const parsed = definition.input.safeParse(input);
    if (!parsed.success) {
      throw new AgentRunError("INVALID_INPUT", "Input tidak sesuai schema agent.", parsed.error.issues.slice(0, 20).map((issue) => ({
        path: issue.path.join("."),
        message: issue.code === "custom" ? issue.message
          : issue.code === "invalid_type" ? "Tipe data salah atau field wajib belum diisi."
          : issue.code === "too_small" ? "Nilai atau jumlah item kurang dari batas minimum schema."
          : issue.code === "too_big" ? "Nilai atau jumlah item melebihi batas maksimum schema."
          : issue.code === "unrecognized_keys" ? "Ada field tambahan yang tidak diizinkan."
          : "Nilai tidak sesuai format atau pilihan dalam schema.",
      })));
    }
    if (options.signal?.aborted) throw new AgentRunError("CANCELLED", "Permintaan dibatalkan.");
    const deadline = new Promise<never>((_, reject) => {
      const stop = (error: AgentRunError) => { reject(error); controller.abort(); };
      timer = setTimeout(() => stop(new AgentRunError("TIMEOUT", "Batas waktu eksekusi agent terlampaui.")), definition.timeoutMs);
      onAbort = () => stop(new AgentRunError("CANCELLED", "Permintaan dibatalkan."));
      options.signal?.addEventListener("abort", onAbort, { once: true });
    });
    const raw = await Promise.race([
      Promise.resolve().then(() => provider.execute(definition, parsed.data, controller.signal)),
      deadline,
    ]);
    const output = definition.output.safeParse(raw);
    if (!output.success) throw new AgentRunError("INVALID_OUTPUT", "Output executor tidak sesuai schema. Hasil tidak ditampilkan.");
    appLogger.info("Eksekusi agent selesai", { runId: context.runId, correlationId: context.correlationId ?? context.runId, taskId: context.taskId, workflowId: context.workflowId, stepId: context.stepId, agentId: definition.id, configVersion: definition.version, mode: provider.mode });
    return { ...metadata(context), status: "succeeded", output: output.data };
  } catch (error) {
    return failedRun(context, error instanceof AgentRunError ? error : new AgentRunError("EXECUTION_FAILED", "Executor gagal. Coba lagi secara manual."));
  } finally {
    if (timer) clearTimeout(timer);
    if (onAbort) options.signal?.removeEventListener("abort", onAbort);
  }
}
