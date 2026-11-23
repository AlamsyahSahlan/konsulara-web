import "server-only";
import { AgentRunError, type ExecutionMode } from "@/features/agent-registry/run-contract";
import { mockAgentProvider } from "@/server/agents/mock-provider";
import { copilotAIStatus } from "@/server/analyses/ai-service";
import { RETIRED_ANALYSIS_MODE_MESSAGE, type AnalysisMode } from "@/features/analyses/analysis-contract";
import { createCopilotExecutor } from "@/server/agents/copilot-provider";

export function configuredProvider(mode: ExecutionMode) {
  if (mode !== "mock") throw new AgentRunError("PROVIDER_DISABLED", "Agent, Tasks, dan Workflows hanya mendukung MOCK. Copilot SDK tersedia untuk Analisis Bisnis.");
  return mockAgentProvider;
}

export function configuredBusinessExecutor(mode: Exclude<AnalysisMode, "mock">, expectedModel?: string, options?: { deadlineMs?: number }) {
  if (mode !== "copilot") throw new AgentRunError("PROVIDER_DISABLED", RETIRED_ANALYSIS_MODE_MESSAGE);
  const status = copilotAIStatus();
  if (!status.ready) throw new AgentRunError("PROVIDER_DISABLED", status.reason);
  if (expectedModel && expectedModel !== status.model) throw new AgentRunError("PROVIDER_DISABLED", "Model percobaan tersimpan berbeda dengan konfigurasi Copilot. Muat ulang lalu konfirmasi percobaan baru; model tidak diganti otomatis.");
  return createCopilotExecutor(status.model, options);
}
