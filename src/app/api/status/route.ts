import { statusApiSchema } from "@/features/api/api-contract";
import { getServerEnv } from "@/config/env";
import { MODEL_POLICY_VERSION } from "@/server/agents/model-instructions";
import { taskHttp } from "@/server/tasks/http";
import { AI_MAX_OUTPUT_TOKENS, COPILOT_DEADLINE_MS } from "@/features/analyses/ai-contract";
import { copilotAIStatus } from "@/server/analyses/ai-service";

export async function GET(request: Request) {
  return taskHttp(request, statusApiSchema, () => ({
    status: "ok", defaultMode: "mock", copilotEnabled: copilotAIStatus().ready,
    analysisModes: ["mock", "copilot"],
    liveVerification: "not_verified", storage: "server-memory-demo", files: "unsupported",
    analysisStorage: getServerEnv().ANALYSIS_STORAGE,
    maxInputBytes: 32768, requestBodyTimeoutMs: 10000, mockTimeoutMs: 5000, copilotTimeoutMs: COPILOT_DEADLINE_MS,
    maxProviderOutputBytes: 131072,
    analysisMaxOutputTokens: AI_MAX_OUTPUT_TOKENS,
    policyVersion: MODEL_POLICY_VERSION, limitsScope: "single-process",
  }));
}
