import { expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CopilotClient, type CopilotSession } from "@github/copilot-sdk";
import { copilotClientOptions, copilotSessionConfig } from "@/server/agents/copilot-provider";
import { parseServerEnv } from "@/config/env";

it.runIf(process.env.RINTIS_COPILOT_CHECK === "1")("metadata-only: OAuth lokal, model konfigurasi, tools kosong; tidak ada pesan AI", async () => {
  const modelId = parseServerEnv(process.env).COPILOT_MODEL;
  const directory = await mkdtemp(join(tmpdir(), "rintis-copilot-check-"));
  const client = new CopilotClient(copilotClientOptions(directory));
  let session: CopilotSession | undefined;
  let stage = "startup";
  const deadline = setTimeout(() => { void client.forceStop(); }, 45000);
  try {
    await client.start();
    stage = "saved CLI authentication";
    expect((await client.getAuthStatus()).isAuthenticated).toBe(true);
    stage = "account model availability";
    const model = (await client.listModels()).find((item) => item.id === modelId);
    expect(model).toBeDefined();
    expect(model?.policy?.state).not.toBe("disabled");
    stage = "isolated session setup";
    session = await client.createSession(copilotSessionConfig(directory, "Setup check only. No messages will be sent.", modelId));
    stage = "pinned session model";
    expect((await session.rpc.model.getCurrent()).modelId).toBe(modelId);
    stage = "empty tool set";
    await session.rpc.tools.initializeAndValidate();
    expect((await session.rpc.tools.getCurrentMetadata()).tools).toEqual([]);
    console.info("Copilot: authenticated, pinned model available, zero tools. AI messages sent: 0.");
  } catch { throw new Error(`Copilot metadata-only check failed at: ${stage}. No AI messages were sent.`); }
  finally {
    clearTimeout(deadline);
    try {
      if (session) await session.disconnect();
      const errors = await client.stop();
      if (errors.length) throw new Error("Copilot metadata-only cleanup failed.");
    } finally {
      await client.forceStop();
      await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
  }
}, 60000);
