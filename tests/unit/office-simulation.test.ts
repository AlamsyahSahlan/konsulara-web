import { describe, expect, it } from "vitest";
import {
  createSeedSimulation,
  deriveAgentStatus,
  getStartBlockReason,
  simulationReducer,
  summarizeOffice,
  MAX_EVENTS,
} from "@/features/office/simulation";
import { TASK_TEMPLATES, templatesForAgent } from "@/features/office/task-catalog";
import { STATUS_DESCRIPTION, STATUS_LABEL } from "@/features/office/status-presentation";

describe("createSeedSimulation", () => {
  it("menghasilkan status awal yang konsisten dengan tugas simulasi", () => {
    const seed = createSeedSimulation();
    const summary = summarizeOffice(seed.tasks);

    expect(summary.totalAgents).toBe(6);
    expect(summary.activeAgents).toBe(2);
    expect(summary.errorAgents).toBe(0);
    expect(summary.idleAgents).toBe(4);
    expect(summary.runningTasks).toBe(2);
    expect(summary.completedTasks).toBe(1);
    expect(summary.failedTasks).toBe(0);
    expect(seed.events.some((event) => event.tone === "danger")).toBe(false);
  });

  it("menghitung progres tugas berjalan dari waktu mulai", () => {
    const seed = createSeedSimulation();
    const plan = seed.tasks.find((task) => task.id === "seed-plan");
    expect(plan?.progress).toBe(50);
  });
});

describe("deriveAgentStatus", () => {
  it("mengembalikan thinking untuk tugas baru dan working setelah progres 20", () => {
    const seed = createSeedSimulation();
    const started = simulationReducer(
      { ...seed, tasks: seed.tasks.filter((task) => task.id !== "seed-plan") },
      { type: "start", templateId: "plan-work" },
    );
    expect(deriveAgentStatus(started.tasks, "manager")).toBe("thinking");

    const advanced = simulationReducer(started, { type: "tick", dtSec: 20 });
    expect(deriveAgentStatus(advanced.tasks, "manager")).toBe("working");
  });

  it("mengembalikan collaborating untuk tugas kolaboratif yang berjalan", () => {
    const seed = createSeedSimulation();
    expect(deriveAgentStatus(seed.tasks, "marketing")).toBe("collaborating");
  });

  it("mengembalikan error ketika tugas terakhir gagal", () => {
    const started = simulationReducer(createSeedSimulation(), { type: "start", templateId: "blocked-sources" });
    const finished = simulationReducer(started, { type: "tick", dtSec: 45 });
    expect(deriveAgentStatus(finished.tasks, "research")).toBe("error");
    expect(STATUS_LABEL.error).toBe("Gagal - simulasi");
    expect(STATUS_DESCRIPTION.error).toContain("bukan kegagalan layanan AI");
  });

  it("mengembalikan idle untuk agen tanpa tugas berjalan", () => {
    const seed = createSeedSimulation();
    expect(deriveAgentStatus(seed.tasks, "review")).toBe("idle");
  });
});

describe("simulationReducer", () => {
  it("menambah tugas baru dan mencatat kejadian", () => {
    const seed = createSeedSimulation();
    const next = simulationReducer(seed, { type: "start", templateId: "review-output" });

    const created = next.tasks.find((task) => task.templateId === "review-output");
    expect(created?.status).toBe("running");
    expect(created?.progress).toBe(0);
    expect(next.events[0]?.message).toContain("Mengatur jadwal konsultasi");
  });

  it("menolak tugas kedua untuk agen yang sedang sibuk", () => {
    const seed = createSeedSimulation();
    expect(getStartBlockReason(seed, "plan-work")).toBe("Agen ini sedang mengerjakan tugas lain.");
    const next = simulationReducer(seed, { type: "start", templateId: "plan-work" });
    expect(next).toBe(seed);
  });

  it("menolak templat yang tidak dikenal", () => {
    const seed = createSeedSimulation();
    expect(getStartBlockReason(seed, "tidak-ada")).toBe("Templat tugas tidak ditemukan.");
  });

  it("menyelesaikan tugas tepat setelah durasinya dan menandai kegagalan simulasi", () => {
    const seed = createSeedSimulation();
    const started = simulationReducer(
      { ...seed, tasks: seed.tasks.filter((task) => task.status !== "running") },
      { type: "start", templateId: "blocked-sources" },
    );
    const finished = simulationReducer(started, { type: "tick", dtSec: 60 });
    const matches = finished.tasks.filter((item) => item.templateId === "blocked-sources");
    const task = matches[matches.length - 1];

    expect(task?.status).toBe("failed");
    expect(task?.progress).toBe(100);
    expect(finished.events[0]?.tone).toBe("danger");
  });

  it("menyelesaikan tugas biasa sebagai completed", () => {
    const seed = createSeedSimulation();
    const started = simulationReducer(
      { ...seed, tasks: seed.tasks.filter((task) => task.status !== "running") },
      { type: "start", templateId: "write-report" },
    );
    const finished = simulationReducer(started, { type: "tick", dtSec: 61 });
    const task = finished.tasks.find((item) => item.templateId === "write-report");
    expect(task?.status).toBe("completed");
    expect(task?.finishedAt).toBe(61);
  });

  it("tidak mengubah state saat dijeda", () => {
    const seed = createSeedSimulation();
    const paused = simulationReducer(seed, { type: "setPaused", paused: true });
    const ticked = simulationReducer(paused, { type: "tick", dtSec: 10 });
    expect(ticked.clockSec).toBe(0);
    expect(ticked).toBe(paused);
  });

  it("mengabaikan dtSec yang tidak valid", () => {
    const seed = createSeedSimulation();
    expect(simulationReducer(seed, { type: "tick", dtSec: Number.NaN })).toBe(seed);
    expect(simulationReducer(seed, { type: "tick", dtSec: -1 })).toBe(seed);
  });

  it("membatasi jumlah riwayat kejadian", () => {
    let state = createSeedSimulation();
    for (let i = 0; i < MAX_EVENTS + 10; i += 1) {
      state = simulationReducer(state, { type: "start", templateId: "review-output" });
      state = simulationReducer(state, { type: "tick", dtSec: 100 });
    }
    expect(state.events.length).toBeLessThanOrEqual(MAX_EVENTS);
  });

  it("reset mengembalikan data simulasi awal", () => {
    const seed = createSeedSimulation();
    const changed = simulationReducer(seed, { type: "tick", dtSec: 30 });
    const reset = simulationReducer(changed, { type: "reset" });
    expect(reset.clockSec).toBe(0);
    expect(reset.tasks.length).toBe(seed.tasks.length);
  });
});

describe("task-catalog", () => {
  it("setiap agen memiliki minimal satu templat tugas", () => {
    const agentIds = new Set(TASK_TEMPLATES.map((template) => template.agentId));
    expect(agentIds.size).toBe(6);
    for (const id of agentIds) {
      expect(templatesForAgent(id).length).toBeGreaterThan(0);
    }
  });
});
