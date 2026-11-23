import { DEFAULT_COPILOT_MODEL, COPILOT_REQUESTS_PER_MINUTE, type AnalysisAIStatus, type CopilotAIStatus } from "@/features/analyses/ai-contract";
import type { ModelInfo } from "@github/copilot-sdk";

export function copilotStatusFixture(ready = false): CopilotAIStatus {
  return { ready, reason: ready ? "" : "Copilot belum aktif.", model: DEFAULT_COPILOT_MODEL, usageConfirmed: ready,
    authentication: "local-cli-login", liveVerification: "not_verified", requestsPerMinute: COPILOT_REQUESTS_PER_MINUTE };
}
export function analysisAIStatusFixture(ready = false): AnalysisAIStatus {
  return { modes: ["mock", "copilot"], copilot: copilotStatusFixture(ready) };
}
export function copilotModelFixture(model = DEFAULT_COPILOT_MODEL): ModelInfo {
  return { id: model, name: model, policy: { state: "enabled", terms: "" },
    supportedReasoningEfforts: ["low"], capabilities: {
      supports: { vision: false, reasoningEffort: true }, limits: { max_context_window_tokens: 128000, max_output_tokens: 16384 },
    } };
}
