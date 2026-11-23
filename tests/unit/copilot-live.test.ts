import { expect, it, vi } from "vitest";
import { CopilotClient, type CopilotSession, type SessionConfig } from "@github/copilot-sdk";
import { parseServerEnv } from "@/config/env";
import { ANALYSIS_VERSION, analysisInputSchema, opportunityResultSchema } from "@/features/analyses/analysis-contract";
import { BUSINESS_ANALYSIS_POLICY_VERSION, COPILOT_DEADLINE_MS } from "@/features/analyses/ai-contract";
import { executeAnalysis } from "@/server/analyses/executor";
import { redactText } from "@/server/workflows/redaction";
import { reportFixture } from "./report-fixture";

it.runIf(process.env.RINTIS_COPILOT_LIVE_CHECK === "1")("opt-in: satu analisis Copilot nyata dengan data fiktif, tanpa retry atau rencana", async () => {
  const model = parseServerEnv(process.env).COPILOT_MODEL;
  const diagnostics: string[] = [];
  const diagnostic = (message: string) => redactText(message)
    .replace(/\b(?:github_pat_|gh[pousr]_)[A-Za-z0-9_]+/g, "[RAHASIA]")
    .slice(0, 1600);
  let liveSession: CopilotSession | undefined;
  const createSession = CopilotClient.prototype.createSession;
  vi.stubEnv("AI_PROVIDER", "copilot");
  vi.stubEnv("COPILOT_USAGE_CONFIRMED", "true");
  vi.stubEnv("ANALYSIS_STORAGE", "sqlite-local");
  vi.spyOn(CopilotClient.prototype, "createSession").mockImplementation(async function (this: CopilotClient, config: SessionConfig) {
    const session = await createSession.call(this, {
      ...config,
      hooks: {
        ...config.hooks,
        onErrorOccurred: async (input, invocation) => {
          diagnostics.push(`${input.errorContext}: ${diagnostic(input.error)}`);
          return config.hooks?.onErrorOccurred?.(input, invocation);
        },
      },
    });
    liveSession = session;
    vi.spyOn(session, "sendAndWait");
    session.on("session.error", (event) => { diagnostics.push(diagnostic(event.data.message)); });
    return session;
  });
  try {
    const record = reportFixture().analysis;
    record.version = ANALYSIS_VERSION;
    record.mode = "copilot";
    record.status = "running";
    record.planStatus = "not_started";
    record.result = null;
    record.selectedIdeaId = null;
    record.plan = null;
    record.activePlanVersion = null;
    record.planVersions = [];
    record.input = analysisInputSchema.parse({
      purpose: "develop", businessStatus: "starting", businessModel: "on_demand", capital: 500000,
      interests: "Makanan rumahan sederhana", location: "Makassar, skenario uji fiktif tanpa alamat pribadi",
      targetCustomers: "Mahasiswa di lingkungan kampus fiktif",
      resources: "Dapur rumah dan kemampuan memasak dasar; seluruh data ini fiktif",
      constraints: "Modal terbatas; validasi permintaan skala kecil tanpa menyewa tempat. Uraian ringkas dan tidak menjanjikan keuntungan.",
      initialIdea: "Uji integrasi fiktif: bekal rumahan pre-order", dataAllowed: true,
    });
    record.attempts = [{
      operation: "analysis", status: "running", model, policyVersion: BUSINESS_ANALYSIS_POLICY_VERSION,
      startedAt: new Date().toISOString(), finishedAt: null, error: null, correlationId: crypto.randomUUID(),
    }];
    const result = opportunityResultSchema.parse(await executeAnalysis("analysis", record, AbortSignal.timeout(COPILOT_DEADLINE_MS)));
    expect(result.ideas.length).toBeGreaterThanOrEqual(2);
    expect(result.ideas.length).toBeLessThanOrEqual(3);
    expect(new Set(result.ideas.map((idea) => idea.id)).size).toBe(result.ideas.length);
    for (const idea of result.ideas) expect(idea.estimatedCapital).toBeLessThanOrEqual(record.input.capital);
    expect(liveSession?.sendAndWait).toHaveBeenCalledTimes(1);
    console.info(JSON.stringify({ model, status: "completed", ideaCount: result.ideas.length }));
  } finally {
    console.info(JSON.stringify({
      model,
      requestedAnalyses: liveSession ? vi.mocked(liveSession.sendAndWait).mock.calls.length : 0,
      diagnostics,
    }));
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  }
}, COPILOT_DEADLINE_MS + 30000);
