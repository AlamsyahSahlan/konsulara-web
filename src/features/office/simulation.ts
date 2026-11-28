import { AGENTS, type AgentId } from "@/features/agents/definitions";
import { findTaskTemplate } from "@/features/office/task-catalog";
import type {
  ActivityEvent,
  AgentStatus,
  OfficeTask,
  SimSeconds,
  SimulationState,
} from "@/features/office/types";

export const MAX_EVENTS = 50;

export type SimulationAction =
  | { type: "tick"; dtSec: number }
  | { type: "start"; templateId: string }
  | { type: "setPaused"; paused: boolean }
  | { type: "reset" };

function nextId(state: SimulationState, prefix: string): { id: string; seq: number } {
  const seq = state.seq + 1;
  return { id: `${prefix}-${seq}`, seq };
}

function pushEvent(
  state: SimulationState,
  event: Omit<ActivityEvent, "id">,
): Pick<SimulationState, "events" | "seq"> {
  const { id, seq } = nextId(state, "evt");
  const events = [{ ...event, id }, ...state.events].slice(0, MAX_EVENTS);
  return { events, seq };
}

// Mengembalikan alasan tugas tidak bisa dimulai, atau null bila bisa dimulai.
export function getStartBlockReason(state: SimulationState, templateId: string): string | null {
  const template = findTaskTemplate(templateId);
  if (!template) {
    return "Templat tugas tidak ditemukan.";
  }
  const busy = state.tasks.some(
    (task) => task.agentId === template.agentId && task.status === "running",
  );
  if (busy) {
    return "Agen ini sedang mengerjakan tugas lain.";
  }
  return null;
}

function startTask(state: SimulationState, templateId: string): SimulationState {
  if (getStartBlockReason(state, templateId) !== null) {
    return state;
  }
  const template = findTaskTemplate(templateId);
  if (!template) {
    return state;
  }
  const { id, seq } = nextId(state, "task");
  const task: OfficeTask = {
    id,
    agentId: template.agentId,
    templateId: template.id,
    title: template.title,
    status: "running",
    progress: 0,
    durationSec: template.durationSec,
    collaborative: template.collaborative,
    simulateFailure: template.simulateFailure,
    failureMessage: template.failureMessage,
    startedAt: state.clockSec,
    finishedAt: null,
  };
  const withTask: SimulationState = { ...state, seq, tasks: [...state.tasks, task] };
  return {
    ...withTask,
    ...pushEvent(withTask, {
      at: state.clockSec,
      agentId: template.agentId,
      message: `Menerima tugas: ${template.title}`,
      tone: "info",
    }),
  };
}

function advanceTasks(state: SimulationState): SimulationState {
  let working = state;
  const tasks = state.tasks.map((task): OfficeTask => {
    if (task.status !== "running") {
      return task;
    }
    const elapsed = working.clockSec - task.startedAt;
    const progress = Math.min(100, Math.floor((elapsed / task.durationSec) * 100));
    if (progress < 100) {
      return { ...task, progress };
    }
    const finished: OfficeTask = {
      ...task,
      progress: 100,
      status: task.simulateFailure ? "failed" : "completed",
      finishedAt: working.clockSec,
    };
    const message = finished.status === "failed"
      ? `Tugas gagal: ${finished.failureMessage}`
      : `Tugas selesai: ${finished.title}`;
    const tone = finished.status === "failed" ? "danger" : "success";
    working = {
      ...working,
      ...pushEvent(working, {
        at: working.clockSec,
        agentId: finished.agentId,
        message,
        tone,
      }),
    };
    return finished;
  });
  return { ...working, tasks };
}

export function simulationReducer(state: SimulationState, action: SimulationAction): SimulationState {
  switch (action.type) {
    case "tick": {
      if (state.paused || !Number.isFinite(action.dtSec) || action.dtSec <= 0) {
        return state;
      }
      const advanced = { ...state, clockSec: state.clockSec + action.dtSec };
      return advanceTasks(advanced);
    }
    case "start":
      return startTask(state, action.templateId);
    case "setPaused":
      return state.paused === action.paused ? state : { ...state, paused: action.paused };
    case "reset":
      return createSeedSimulation();
    default:
      return state;
  }
}

// Data awal memakai waktu negatif (sebelum jam simulasi 0) agar sebagian tugas sudah
// berjalan atau selesai saat halaman dibuka. Semua ditandai sebagai data simulasi.
export function createSeedSimulation(): SimulationState {
  const tasks: OfficeTask[] = [
    seedTask("calculate-metrics", "seed-metrics", -120, "completed", -45),
    seedTask("plan-work", "seed-plan", -30, "running", null),
    seedTask("campaign-ideas", "seed-campaign", -30, "running", null),
  ];
  const events: ActivityEvent[] = [
    { id: "evt-seed-3", at: -30, agentId: "marketing", message: "Menerima tugas: Menyusun promosi jasa konsultan", tone: "info" },
    { id: "evt-seed-2", at: -30, agentId: "manager", message: "Menerima tugas: Mencocokkan masalah dengan konsultan", tone: "info" },
    { id: "evt-seed-1", at: -45, agentId: "analytics", message: "Tugas selesai: Menjawab pertanyaan pengguna", tone: "success" },
  ];
  return {
    clockSec: 0,
    paused: false,
    tasks,
    events,
    seq: 0,
  };
}

// Progres awal dihitung dari waktu sehingga konsisten dengan reducer tick.
function seedTask(
  templateId: string,
  id: string,
  startedAt: SimSeconds,
  status: OfficeTask["status"],
  finishedAt: SimSeconds | null,
): OfficeTask {
  const template = findTaskTemplate(templateId);
  if (!template) {
    throw new Error(`Templat seed tidak ditemukan: ${templateId}`);
  }
  const reference = finishedAt ?? 0;
  const progress =
    status === "running"
      ? Math.min(100, Math.floor(((reference - startedAt) / template.durationSec) * 100))
      : 100;
  return {
    id,
    agentId: template.agentId,
    templateId: template.id,
    title: template.title,
    status,
    progress,
    durationSec: template.durationSec,
    collaborative: template.collaborative,
    simulateFailure: template.simulateFailure,
    failureMessage: template.failureMessage,
    startedAt,
    finishedAt,
  };
}

// Status diturunkan dari tugas agar selalu konsisten dengan data tugas.
export function deriveAgentStatus(tasks: readonly OfficeTask[], agentId: AgentId): AgentStatus {
  const own = tasks.filter((task) => task.agentId === agentId);
  const running = own.find((task) => task.status === "running");
  if (running) {
    if (running.collaborative) {
      return "collaborating";
    }
    return running.progress < 20 ? "thinking" : "working";
  }
  const latest = latestTask(own);
  if (latest?.status === "failed") {
    return "error";
  }
  return "idle";
}

function latestTask(tasks: readonly OfficeTask[]): OfficeTask | undefined {
  let latest: OfficeTask | undefined;
  for (const task of tasks) {
    if (!latest || task.startedAt >= latest.startedAt) {
      latest = task;
    }
  }
  return latest;
}

export function currentTaskFor(tasks: readonly OfficeTask[], agentId: AgentId): OfficeTask | undefined {
  return tasks.find((task) => task.agentId === agentId && task.status === "running");
}

export type OfficeSummary = {
  totalAgents: number;
  activeAgents: number;
  idleAgents: number;
  errorAgents: number;
  runningTasks: number;
  completedTasks: number;
  failedTasks: number;
};

export function summarizeOffice(tasks: readonly OfficeTask[]): OfficeSummary {
  const statuses = AGENTS.map((agent) => deriveAgentStatus(tasks, agent.id));
  return {
    totalAgents: AGENTS.length,
    activeAgents: statuses.filter((s) => s === "thinking" || s === "working" || s === "collaborating").length,
    idleAgents: statuses.filter((s) => s === "idle").length,
    errorAgents: statuses.filter((s) => s === "error").length,
    runningTasks: tasks.filter((task) => task.status === "running").length,
    completedTasks: tasks.filter((task) => task.status === "completed").length,
    failedTasks: tasks.filter((task) => task.status === "failed").length,
  };
}
