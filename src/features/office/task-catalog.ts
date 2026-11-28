import type { AgentId } from "@/features/agents/definitions";

export type TaskTemplate = {
  id: string;
  agentId: AgentId;
  title: string;
  durationSec: number;
  collaborative: boolean;
  // Hanya untuk mendemonstrasikan status Error secara jujur di data simulasi.
  simulateFailure: boolean;
  failureMessage: string;
};

export const TASK_TEMPLATES: readonly TaskTemplate[] = [
  {
    id: "plan-work",
    agentId: "manager",
    title: "Mencocokkan masalah dengan konsultan",
    durationSec: 60,
    collaborative: false,
    simulateFailure: false,
    failureMessage: "",
  },
  {
    id: "collect-sources",
    agentId: "research",
    title: "Mengidentifikasi akar masalah",
    durationSec: 90,
    collaborative: false,
    simulateFailure: false,
    failureMessage: "",
  },
  {
    id: "blocked-sources",
    agentId: "research",
    title: "Menelusuri data usaha (demo gagal)",
    durationSec: 45,
    collaborative: false,
    simulateFailure: true,
    failureMessage: "Simulasi: data usaha tidak dapat diakses",
  },
  {
    id: "calculate-metrics",
    agentId: "analytics",
    title: "Menjawab pertanyaan pengguna",
    durationSec: 75,
    collaborative: false,
    simulateFailure: false,
    failureMessage: "",
  },
  {
    id: "campaign-ideas",
    agentId: "marketing",
    title: "Menyusun promosi jasa konsultan",
    durationSec: 120,
    collaborative: true,
    simulateFailure: false,
    failureMessage: "",
  },
  {
    id: "write-report",
    agentId: "document",
    title: "Menyusun ringkasan sesi & bukti PDF",
    durationSec: 60,
    collaborative: false,
    simulateFailure: false,
    failureMessage: "",
  },
  {
    id: "review-output",
    agentId: "review",
    title: "Mengatur jadwal konsultasi",
    durationSec: 45,
    collaborative: false,
    simulateFailure: false,
    failureMessage: "",
  },
];

export function templatesForAgent(agentId: AgentId): readonly TaskTemplate[] {
  return TASK_TEMPLATES.filter((template) => template.agentId === agentId);
}

export function findTaskTemplate(templateId: string): TaskTemplate | undefined {
  return TASK_TEMPLATES.find((template) => template.id === templateId);
}
