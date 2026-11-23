import { findAgent, type AgentId } from "@/features/agents/definitions";
import type { BadgeTone } from "@/components/ui/badge";
import type { ActivityTone, TaskStatus } from "@/features/office/types";

// Waktu simulasi (bukan waktu nyata) ditampilkan dalam format menit:detik.
export function formatSimTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function agentName(agentId: AgentId): string {
  return findAgent(agentId)?.name ?? agentId;
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  running: "Berjalan",
  completed: "Selesai",
  failed: "Gagal - simulasi",
};

export const TASK_STATUS_TONE: Record<TaskStatus, BadgeTone> = {
  running: "info",
  completed: "success",
  failed: "danger",
};

export const ACTIVITY_DOT_CLASS: Record<ActivityTone, string> = {
  neutral: "bg-muted",
  info: "bg-brand",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};
