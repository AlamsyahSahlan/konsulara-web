import type { AgentId } from "@/features/agents/definitions";

export type AgentStatus = "idle" | "thinking" | "working" | "collaborating" | "error";

export type TaskStatus = "running" | "completed" | "failed";

export type ActivityTone = "neutral" | "info" | "success" | "warning" | "danger";

// Waktu simulasi dalam detik sejak sesi simulasi dimulai. Bukan waktu nyata.
export type SimSeconds = number;

export type OfficeTask = {
  id: string;
  agentId: AgentId;
  templateId: string;
  title: string;
  status: TaskStatus;
  progress: number;
  durationSec: number;
  collaborative: boolean;
  simulateFailure: boolean;
  failureMessage: string;
  startedAt: SimSeconds;
  finishedAt: SimSeconds | null;
};

export type ActivityEvent = {
  id: string;
  at: SimSeconds;
  agentId: AgentId;
  message: string;
  tone: ActivityTone;
};

export type SimulationState = {
  clockSec: SimSeconds;
  paused: boolean;
  tasks: readonly OfficeTask[];
  events: readonly ActivityEvent[];
  seq: number;
};
