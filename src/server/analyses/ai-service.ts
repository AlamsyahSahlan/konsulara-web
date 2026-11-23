import "server-only";
import { getServerEnv, type ServerEnv } from "@/config/env";
import { COPILOT_REQUESTS_PER_MINUTE, type AnalysisAIStatus, type CopilotAIStatus } from "@/features/analyses/ai-contract";

export function analysisAIStatus(): AnalysisAIStatus {
  return { modes: ["mock", "copilot"], copilot: copilotAIStatus() };
}

export function copilotAIStatus(env: ServerEnv = getServerEnv()): CopilotAIStatus {
  const reason = env.AI_PROVIDER !== "copilot" ? "Copilot belum aktif. Login CLI dan isi konfigurasi lokal, lalu restart server."
    : !env.COPILOT_USAGE_CONFIRMED ? "Pastikan penggunaan akun/kuota diizinkan, lalu set COPILOT_USAGE_CONFIRMED=true."
    : env.ANALYSIS_STORAGE !== "sqlite-local" ? "Copilot memerlukan SQLite lokal agar hasil dan idempotensi tersimpan."
    : "";
  return { ready: !reason, reason, model: env.COPILOT_MODEL, usageConfirmed: env.COPILOT_USAGE_CONFIRMED,
    authentication: "local-cli-login", liveVerification: "not_verified", requestsPerMinute: COPILOT_REQUESTS_PER_MINUTE };
}
