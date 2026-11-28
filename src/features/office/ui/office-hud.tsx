"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, List, Maximize, Minimize, RotateCcw, User, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { AgentId } from "@/features/agents/definitions";
import { AGENT_VISUALS } from "@/features/office/agent-visuals";
import type { SceneRuntime } from "@/features/office/scene/scene-runtime";
import type { AgentStatus } from "@/features/office/types";
import { TouchControls } from "@/features/office/ui/touch-controls";
import { cn } from "@/lib/cn";

export type CameraMode = "player" | "overview";

// Urutan langkah kerja tim agen Konsulara dari awal pelanggan cerita sampai materi promosi konsultan.
export const AGENT_WORKFLOW_STEPS: readonly {
  step: number;
  agentId: AgentId;
  shortName: string;
  taskLabel: string;
}[] = [
  { step: 1, agentId: "analytics", shortName: "CHIKA", taskLabel: "Chat Awal" },
  { step: 2, agentId: "research", shortName: "DIKA", taskLabel: "Diagnosa" },
  { step: 3, agentId: "manager", shortName: "ARA", taskLabel: "Pengarah" },
  { step: 4, agentId: "review", shortName: "JADI", taskLabel: "Jadwal" },
  { step: 5, agentId: "document", shortName: "LAPA", taskLabel: "Ringkasan & PDF" },
  { step: 6, agentId: "marketing", shortName: "PROMA", taskLabel: "Promosi Konsultan" },
];

export type OfficeHudProps = {
  runtime: SceneRuntime;
  sceneReady: boolean;
  isCoarsePointer: boolean;
  selectedAgentId: AgentId | null;
  agentStatuses: Record<AgentId, AgentStatus>;
  onSelectStepAgent: (agentId: AgentId) => void;
  cameraMode: CameraMode;
  manualCamera: boolean;
  onCameraModeChange: (mode: CameraMode) => void;
  onResetView: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onCloseDrawer: () => void;
  fullscreen: {
    supported: boolean;
    active: boolean;
    error: string | null;
    onToggle: () => void;
  };
  detail: ReactNode;
  drawer: ReactNode;
};

export const DETAIL_PANEL_CLASS =
  "pointer-events-auto absolute left-2 top-32 bottom-60 z-20 w-[min(24rem,calc(100%-1rem))] overflow-y-auto sm:left-4 sm:top-28 sm:bottom-24";

const DRAWER_ID = "office-agent-drawer";

const PANEL_CLASS = "rounded-xl border border-border bg-background/85 backdrop-blur";
const BUTTON_CLASS = "min-h-10 gap-2 px-3 py-1.5 backdrop-blur sm:min-h-0";

// Lapisan kontrol di atas scene 3D. Hanya elemen kontrol yang menerima klik; area kosong meneruskan interaksi ke kanvas.
export function OfficeHud({
  runtime,
  sceneReady,
  isCoarsePointer,
  selectedAgentId,
  agentStatuses,
  onSelectStepAgent,
  cameraMode,
  manualCamera,
  onCameraModeChange,
  onResetView,
  drawerOpen,
  onToggleDrawer,
  onCloseDrawer,
  fullscreen,
  detail,
  drawer,
}: OfficeHudProps) {
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-2 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <Link href="/" className={buttonVariants({ variant: "secondary", className: BUTTON_CLASS })}>
              <ArrowLeft aria-hidden className="size-4" />
              Kembali ke situs
            </Link>
          </div>

          <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {manualCamera ? <Badge tone="info">Kamera manual</Badge> : null}
              <button
                type="button"
                onClick={onToggleDrawer}
                aria-expanded={drawerOpen}
                aria-controls={DRAWER_ID}
                aria-label="Daftar agen"
                className={buttonVariants({ variant: "secondary", className: BUTTON_CLASS })}
              >
                <List aria-hidden className="size-4" />
                <span className="hidden sm:inline">Daftar agen</span>
              </button>
              {fullscreen.supported ? (
                <button
                  type="button"
                  onClick={fullscreen.onToggle}
                  aria-pressed={fullscreen.active}
                  aria-label={fullscreen.active ? "Keluar layar penuh" : "Masuk layar penuh"}
                  className={buttonVariants({ variant: "secondary", className: BUTTON_CLASS })}
                >
                  {fullscreen.active ? (
                    <Minimize aria-hidden className="size-4" />
                  ) : (
                    <Maximize aria-hidden className="size-4" />
                  )}
                  <span className="hidden sm:inline">{fullscreen.active ? "Keluar layar penuh" : "Masuk layar penuh"}</span>
                </button>
              ) : null}
            </div>
            {fullscreen.error ? (
              <p role="alert" className={cn(PANEL_CLASS, "max-w-xs px-3 py-2 text-sm text-danger")}>
                {fullscreen.error}
              </p>
            ) : null}
          </div>
        </div>

        <nav aria-label="Urutan alur kerja agen" className="pointer-events-auto flex justify-center">
          <div className={cn(PANEL_CLASS, "flex max-w-full flex-wrap items-center justify-center gap-1 px-2.5 py-1 shadow-sm")}>
            <span className="shrink-0 pr-1 text-[10px] font-bold uppercase tracking-wide text-muted">
              Alur Agen:
            </span>
            <ol className="flex flex-wrap items-center justify-center gap-1">
              {AGENT_WORKFLOW_STEPS.map((item, index) => {
                const selected = selectedAgentId === item.agentId;
                const status = agentStatuses[item.agentId];
                const active = status === "thinking" || status === "working" || status === "collaborating";
                return (
                  <li key={item.agentId} className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectStepAgent(item.agentId)}
                      title={`Langkah ${item.step}: ${item.shortName} — ${item.taskLabel} (klik untuk fokus ke agen)`}
                      aria-current={selected ? "step" : undefined}
                      aria-label={`Langkah ${item.step}: ${item.shortName} (${item.taskLabel})`}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-1.5 py-0.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                        selected
                          ? "border-brand bg-brand-soft text-brand-strong shadow-xs"
                          : "border-transparent bg-surface/80 text-foreground hover:border-border hover:bg-surface",
                      )}
                    >
                      <span
                        aria-hidden
                        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: AGENT_VISUALS[item.agentId].body }}
                      >
                        {item.step}
                      </span>
                      <span className="leading-tight">
                        <span className="block text-[11px] font-bold">{item.shortName}</span>
                        <span className="block text-[9.5px] text-muted">{item.taskLabel}</span>
                      </span>
                      {active ? (
                        <span aria-hidden className="ml-0.5 size-2 shrink-0 rounded-full bg-success" title="Sedang aktif" />
                      ) : null}
                    </button>
                    {index < AGENT_WORKFLOW_STEPS.length - 1 ? (
                      <ArrowRight aria-hidden className="size-3 shrink-0 text-muted" />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>
      </div>

      {detail}

      {drawerOpen ? (
        <aside
          id={DRAWER_ID}
          aria-label="Daftar agen dan aktivitas"
          className={cn(
            "pointer-events-auto absolute right-2 top-32 bottom-60 z-30 flex w-[min(22rem,calc(100%-1rem))] flex-col sm:right-4 sm:top-28 sm:bottom-24",
            PANEL_CLASS,
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <h2 className="text-sm font-semibold">Agen dan aktivitas</h2>
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Tutup daftar agen"
              className="inline-flex size-10 items-center justify-center rounded-md text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:size-8"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">{drawer}</div>
        </aside>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-2 p-2 sm:p-4">
        <div className="pointer-events-auto min-w-0">
          {sceneReady && isCoarsePointer ? <TouchControls runtime={runtime} /> : null}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          <div role="group" aria-label="Mode kamera" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!sceneReady}
              aria-pressed={cameraMode === "player" && !manualCamera}
              aria-label="Orang ketiga"
              onClick={() => onCameraModeChange("player")}
              className={buttonVariants({
                variant: cameraMode === "player" ? "primary" : "secondary",
                className: BUTTON_CLASS,
              })}
            >
              <User aria-hidden className="size-4" />
              <span className="hidden sm:inline">Orang ketiga</span>
            </button>
            <button
              type="button"
              disabled={!sceneReady}
              aria-pressed={cameraMode === "overview" && !manualCamera}
              aria-label="Seluruh kantor"
              onClick={() => onCameraModeChange("overview")}
              className={buttonVariants({
                variant: cameraMode === "overview" ? "primary" : "secondary",
                className: BUTTON_CLASS,
              })}
            >
              <Building2 aria-hidden className="size-4" />
              <span className="hidden sm:inline">Seluruh kantor</span>
            </button>
          </div>
          <button
            type="button"
            disabled={!sceneReady}
            aria-label="Reset view"
            onClick={onResetView}
            className={buttonVariants({ variant: "secondary", className: BUTTON_CLASS })}
          >
            <RotateCcw aria-hidden className="size-4" />
            <span className="hidden sm:inline">Reset view</span>
          </button>
        </div>

        <details className={cn(PANEL_CLASS, "pointer-events-auto text-sm text-muted")}>
          <summary className="min-h-10 cursor-pointer px-3 py-2 text-foreground sm:min-h-0 sm:py-1.5">
            Kontrol keyboard
          </summary>
          <ul className="space-y-1 px-3 pb-3">
            <li>WASD atau tombol panah: berjalan (searah kamera)</li>
            <li>E di dekat kursi atau sofa: duduk, E lagi: berdiri</li>
            <li>E di dekat agen: lihat detail agen</li>
            <li>Seret mouse (kiri atau kanan): putar kamera</li>
            <li>Scroll: zoom, sampai pandangan orang pertama</li>
            <li>Klik avatar: lihat detail agen</li>
            <li>Klik lantai: berjalan ke titik itu</li>
            <li>Esc: tutup panel</li>
          </ul>
        </details>
      </div>
    </>
  );
}
