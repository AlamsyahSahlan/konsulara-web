import "server-only";
import type { AgentConfig } from "@/features/agent-registry/catalog";
import type { ExecutionMode } from "@/features/agent-registry/run-contract";

export interface AgentProvider {
  readonly mode: ExecutionMode;
  execute(config: AgentConfig, input: unknown, signal: AbortSignal): Promise<unknown>;
}
