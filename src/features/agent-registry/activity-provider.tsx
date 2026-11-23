"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { findRegistryAgent, type RegistryAgentId } from "@/features/agent-registry/catalog";
import { AGENT_SCHEMAS } from "@/features/agent-registry/registry";
import { MAX_ACTIVITY_ITEMS, runResponseSchema } from "@/features/agent-registry/run-contract";

export type AgentActivity = {
  id: string;
  runId?: string;
  agentId: RegistryAgentId;
  version: string;
  at: string;
  status: "running" | "succeeded" | "failed";
  message: string;
  durationMs?: number;
  output?: unknown;
};
type ActivityContextValue = { activities: AgentActivity[]; runMock: (id: RegistryAgentId, input: unknown) => Promise<void> };
const ActivityContext = createContext<ActivityContextValue | null>(null);

export function AgentActivityProvider({ children }: { children: ReactNode }) {
  const [activities, setActivities] = useState<AgentActivity[]>([]);
  const pending = useRef(new Map<RegistryAgentId, AbortController>());
  useEffect(() => {
    const controllers = pending.current;
    return () => { for (const controller of controllers.values()) controller.abort(); };
  }, []);

  const runMock = useCallback(async (agentId: RegistryAgentId, input: unknown) => {
    const config = findRegistryAgent(agentId);
    if (!config) throw new Error("Konfigurasi agent tidak ditemukan.");
    if (pending.current.has(agentId)) return;
    const controller = new AbortController();
    pending.current.set(agentId, controller);
    const id = crypto.randomUUID();
    const started = performance.now();
    const activity: AgentActivity = {
      id, agentId, version: config.version, at: new Date().toISOString(),
      status: "running", message: "Menjalankan executor MOCK di server.",
    };
    setActivities((items) => [activity, ...items].slice(0, MAX_ACTIVITY_ITEMS));
    const update = (patch: Partial<AgentActivity>) => setActivities((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item));
    const timer = setTimeout(() => controller.abort(), config.timeoutMs + 2000);
    try {
      const response = await fetch(`/api/agents/${agentId}/runs`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input), signal: controller.signal,
      });
      const parsed = runResponseSchema.safeParse(await response.json());
      if (!parsed.success || parsed.data.agentId !== agentId || parsed.data.configVersion !== config.version || parsed.data.mode !== "mock") {
        throw new Error("Respons server tidak sesuai kontrak registry.");
      }
      const result = parsed.data;
      if (result.status === "failed") {
        update({
          status: "failed", runId: result.runId, durationMs: result.durationMs,
          message: `${result.error.code}: ${result.error.message}${result.error.issues?.map((issue) => `\n${issue.path || "input"}: ${issue.message}`).join("") ?? ""}`,
        });
      } else {
        const output = AGENT_SCHEMAS[agentId].output.safeParse(result.output);
        if (!response.ok || !output.success) throw new Error("Output server tidak sesuai schema agent.");
        update({ status: "succeeded", runId: result.runId, durationMs: result.durationMs, output: output.data, message: "MOCK selesai. Hasil perlu ditinjau manusia." });
      }
    } catch (error) {
      update({
        status: "failed", durationMs: Math.round(performance.now() - started),
        message: controller.signal.aborted
          ? "Batas waktu koneksi terlampaui atau permintaan dibatalkan. Tidak ada retry otomatis."
          : error instanceof Error ? `Permintaan gagal: ${error.message}` : "Permintaan gagal. Coba lagi secara manual.",
      });
    } finally {
      clearTimeout(timer);
      pending.current.delete(agentId);
    }
  }, []);

  return <ActivityContext.Provider value={{ activities, runMock }}>{children}</ActivityContext.Provider>;
}

export function useAgentActivity() {
  const value = useContext(ActivityContext);
  if (!value) throw new Error("useAgentActivity harus berada di AgentActivityProvider.");
  return value;
}
