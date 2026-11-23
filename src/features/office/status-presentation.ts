import type { AgentStatus } from "@/features/office/types";

export const STATUS_LABEL: Record<AgentStatus, string> = {
  idle: "Siaga",
  thinking: "Berpikir",
  working: "Bekerja",
  collaborating: "Berkolaborasi",
  error: "Gagal - simulasi",
};

export const STATUS_DESCRIPTION: Record<AgentStatus, string> = {
  idle: "Menunggu tugas baru",
  thinking: "Menyusun rencana kerja",
  working: "Mengerjakan tugas di meja",
  collaborating: "Berkoordinasi dengan agen lain dari mejanya",
  error: "Skenario tugas gagal simulasi, bukan kegagalan layanan AI atau penyimpanan analisis",
};

export const STATUS_TONE: Record<AgentStatus, "neutral" | "warning" | "success" | "info" | "danger"> = {
  idle: "neutral",
  thinking: "warning",
  working: "success",
  collaborating: "info",
  error: "danger",
};

// Warna cincin di lantai dan indikator di atas kepala avatar (hex agar bisa dipakai di three.js).
export const STATUS_RING_COLOR: Record<AgentStatus, string> = {
  idle: "#8a8478",
  thinking: "#c9962b",
  working: "#3b6eb8",
  collaborating: "#8c6a3f",
  error: "#a63d40",
};

export const AGENT_STATUS_ORDER: readonly AgentStatus[] = [
  "working",
  "thinking",
  "collaborating",
  "idle",
  "error",
];

// Agen dianggap aktif bila sedang berpikir, bekerja, atau berkolaborasi.
export function isActiveStatus(status: AgentStatus): boolean {
  return status === "thinking" || status === "working" || status === "collaborating";
}
