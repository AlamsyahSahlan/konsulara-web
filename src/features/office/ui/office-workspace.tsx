"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { RenderErrorBoundary } from "@/components/feature/render-error-boundary";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AGENTS, type AgentId } from "@/features/agents/definitions";
import type { Vec2 } from "@/features/office/movement";
import type { CameraCommand, CameraTarget } from "@/features/office/scene/camera-rig";
import { applyStatuses, createSceneRuntime, toggleSeat } from "@/features/office/scene/scene-runtime";
import { useOfficeSimulation } from "@/features/office/office-provider";
import { formatSimTime } from "@/features/office/format";
import { isWebGLSupported } from "@/features/office/webgl-support";
import { isTypingTarget, nearestInteractableAgent } from "@/features/office/interaction";
import type { OfficeTask } from "@/features/office/types";
import { useMediaQuery } from "@/lib/use-media-query";
import { ActivityFeed } from "@/features/office/ui/activity-feed";
import { AgentDetailPanel } from "@/features/office/ui/agent-detail-panel";
import { AgentList, agentMatchesFilter, type AgentFilter } from "@/features/office/ui/agent-list";
import { DETAIL_PANEL_CLASS, OfficeHud, type CameraMode } from "@/features/office/ui/office-hud";
import { useFullscreen } from "@/features/office/ui/use-fullscreen";

// Scene three.js hanya dimuat di sisi klien agar tidak ada error SSR.
const OfficeCanvas = dynamic(() => import("@/features/office/scene/office-canvas"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

type WebGLStatus = "checking" | "supported" | "unsupported";

function subscribeNone() {
  return () => undefined;
}

function getWebGLSnapshot(): WebGLStatus {
  return isWebGLSupported() ? "supported" : "unsupported";
}

function getWebGLServerSnapshot(): WebGLStatus {
  return "checking";
}

function SceneLoading() {
  return (
    <div role="status" aria-live="polite" className="relative flex h-full items-center justify-center">
      <Skeleton className="absolute inset-0 rounded-none" />
      <p className="relative text-sm text-muted">Memuat kantor 3D…</p>
    </div>
  );
}

export function OfficeWorkspace() {
  const { state, statuses, setPaused } = useOfficeSimulation();
  const isCoarsePointer = useMediaQuery("(pointer: coarse)");
  const webgl = useSyncExternalStore(subscribeNone, getWebGLSnapshot, getWebGLServerSnapshot);

  const [runtime] = useState(() => createSceneRuntime(statuses));
  useEffect(() => {
    applyStatuses(runtime, statuses);
  }, [runtime, statuses]);

  const [selectedId, setSelectedId] = useState<AgentId | null>(null);
  const [filter, setFilter] = useState<AgentFilter>("all");
  const [cameraCommand, setCameraCommand] = useState<CameraCommand>({ id: 0, target: { kind: "player" } });
  const [manualCamera, setManualCamera] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [fps, setFps] = useState<number | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("player");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isNarrow = useMediaQuery("(max-width: 639px)");
  const rootRef = useRef<HTMLElement>(null);
  const fullscreen = useFullscreen(rootRef);
  // Label drei Html ditempatkan di lapisan ini, bukan di kontainer milik R3F. Lapisan ini dikelola React,
  // sehingga cleanup label tetap aman saat pindah halaman.
  const [labelLayer, setLabelLayer] = useState<HTMLDivElement | null>(null);
  const labelPortal = useMemo(() => (labelLayer ? { current: labelLayer } : null), [labelLayer]);

  const sceneReady = webgl === "supported" && !contextLost;

  const runningTasks = useMemo<readonly OfficeTask[]>(
    () => state.tasks.filter((task) => task.status === "running"),
    [state.tasks],
  );

  const visibleAgentIds = useMemo(
    () =>
      new Set<AgentId>(
        AGENTS.filter((agent) => agentMatchesFilter(filter, statuses[agent.id])).map((agent) => agent.id),
      ),
    [filter, statuses],
  );

  const moveCamera = useCallback((target: CameraTarget) => {
    setCameraCommand((previous) => ({ id: previous.id + 1, target }));
    setManualCamera(false);
  }, []);

  const handleFocusPoint = useCallback((point: Vec2) => moveCamera({ kind: "point", point }), [moveCamera]);
  const handleFocusAgent = useCallback(
    (agentId: AgentId) => {
      setSelectedId(agentId);
      moveCamera({ kind: "agent", agentId });
    },
    [moveCamera],
  );
  const handleSelectAgent = useCallback((agentId: AgentId) => setSelectedId(agentId), []);
  // Pada layar sempit, drawer menutupi panel detail, sehingga drawer ditutup setelah agen dipilih dari daftar.
  const handleSelectFromDrawer = useCallback(
    (agentId: AgentId) => {
      handleSelectAgent(agentId);
      if (isNarrow) {
        setDrawerOpen(false);
      }
    },
    [handleSelectAgent, isNarrow],
  );
  const handleFocusFromDrawer = useCallback(
    (agentId: AgentId) => {
      handleFocusAgent(agentId);
      if (isNarrow) {
        setDrawerOpen(false);
      }
    },
    [handleFocusAgent, isNarrow],
  );
  const handleCloseDetail = useCallback(() => setSelectedId(null), []);
  const handleUserCameraControl = useCallback(() => setManualCamera(true), []);
  const handleContextLost = useCallback(() => setContextLost(true), []);
  const handleCameraModeChange = useCallback(
    (mode: CameraMode) => {
      setCameraMode(mode);
      moveCamera({ kind: mode });
    },
    [moveCamera],
  );
  const handleResetView = useCallback(() => moveCamera({ kind: cameraMode }), [cameraMode, moveCamera]);
  const handleToggleDrawer = useCallback(() => setDrawerOpen((open) => !open), []);
  const handleCloseDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.code === "KeyE") {
        if (!sceneReady || event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) {
          return;
        }
        // E lebih dulu dipakai untuk duduk atau berdiri dari kursi. Bila tidak ada kursi di dekat, E membuka detail agen terdekat.
        if (toggleSeat(runtime)) {
          event.preventDefault();
          return;
        }
        const nearest = nearestInteractableAgent(runtime, visibleAgentIds);
        if (nearest) {
          event.preventDefault();
          handleSelectAgent(nearest);
        }
        return;
      }
      if (event.key !== "Escape") {
        return;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      if (selectedId) {
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen, selectedId, runtime, handleSelectAgent, sceneReady, visibleAgentIds]);

  function retryScene() {
    setFps(null);
    setContextLost(false);
    setSceneKey((key) => key + 1);
  }

  const latestEvent = state.events[0];
  const latestEventText = latestEvent
    ? `Notifikasi terbaru (${formatSimTime(latestEvent.at)}): ${latestEvent.message}`
    : "Belum ada notifikasi.";
  const activeAgentCount = AGENTS.filter((agent) => {
    const status = statuses[agent.id];
    return status === "thinking" || status === "working" || status === "collaborating";
  }).length;
  const selectedVisible = selectedId !== null && !(drawerOpen && isNarrow);

  const drawerContent = (
    <>
      <AgentList
        selectedId={selectedId}
        filter={filter}
        onFilterChange={setFilter}
        onSelect={handleSelectFromDrawer}
        onFocus={handleFocusFromDrawer}
      />
      <p className="text-sm text-muted">
        Menampilkan {visibleAgentIds.size} dari {AGENTS.length} agen di kantor
      </p>
      <ActivityFeed events={state.events} headingLevel="h3" limit={6} />
    </>
  );

  return (
    <main
      id="main-content"
      ref={rootRef}
      className="relative h-dvh w-full overflow-hidden bg-background text-foreground"
    >
      <h1 className="sr-only">Kantor Virtual 3D</h1>
      <p id="office-controls-hint" className="sr-only">
        WASD atau tombol panah untuk berjalan. Tekan E di dekat kursi atau sofa untuk duduk dan E lagi untuk berdiri; di dekat agen, E melihat detail agen. Seret untuk memutar kamera, scroll untuk zoom, klik avatar untuk
        melihat detail, dan klik lantai untuk berjalan ke titik tersebut.
      </p>

      <div
        role="region"
        aria-label="Pemandangan kantor virtual 3D"
        aria-describedby="office-controls-hint"
        className="absolute inset-0 z-0"
      >
        {webgl === "unsupported" ? (
          <div className="flex h-full items-center justify-center p-6">
            <Alert tone="warning" title="WebGL tidak tersedia" className="max-w-md">
              Peramban ini tidak dapat menampilkan kantor 3D. Daftar agen dan panel detail di samping tetap dapat
              digunakan.
            </Alert>
          </div>
        ) : webgl === "checking" ? (
          <SceneLoading />
        ) : contextLost ? (
          <div className="flex h-full items-center justify-center p-6">
            <Alert tone="error" title="Tampilan 3D berhenti" className="max-w-md">
              <p>Konteks grafis hilang. Muat ulang kantor untuk melanjutkan.</p>
              <Button variant="secondary" onClick={retryScene} className="mt-3 px-3 py-1.5">
                Muat ulang kantor
              </Button>
            </Alert>
          </div>
        ) : labelPortal === null ? (
          <SceneLoading />
        ) : (
          <RenderErrorBoundary
            key={sceneKey}
            fallback={
              <div className="flex h-full items-center justify-center p-6">
                <Alert tone="error" title="Kantor 3D gagal ditampilkan" className="max-w-md">
                  <p>Terjadi kesalahan saat menyiapkan scene. Daftar agen tetap dapat digunakan.</p>
                  <Button variant="secondary" onClick={retryScene} className="mt-3 px-3 py-1.5">
                    Coba lagi
                  </Button>
                </Alert>
              </div>
            }
          >
            <OfficeCanvas
              key={sceneKey}
              runtime={runtime}
              statuses={statuses}
              visibleAgentIds={visibleAgentIds}
              selectedAgentId={selectedId}
              runningTasks={runningTasks}
              cameraCommand={cameraCommand}
              onCameraUserControl={handleUserCameraControl}
              onSelectAgent={handleSelectAgent}
              onFocusPoint={handleFocusPoint}
              onContextLost={handleContextLost}
              onFps={setFps}
              labelPortal={labelPortal}
            />
          </RenderErrorBoundary>
        )}
        <div ref={setLabelLayer} className="pointer-events-none absolute inset-0" />
      </div>

      <OfficeHud
        runtime={runtime}
        sceneReady={sceneReady}
        fps={sceneReady ? fps : null}
        isCoarsePointer={isCoarsePointer}
        activeAgentCount={activeAgentCount}
        runningTaskCount={runningTasks.length}
        latestEventText={latestEventText}
        paused={state.paused}
        onTogglePause={() => setPaused(!state.paused)}
        cameraMode={cameraMode}
        manualCamera={manualCamera}
        onCameraModeChange={handleCameraModeChange}
        onResetView={handleResetView}
        drawerOpen={drawerOpen}
        onToggleDrawer={handleToggleDrawer}
        onCloseDrawer={handleCloseDrawer}
        fullscreen={{
          supported: fullscreen.isSupported,
          active: fullscreen.isFullscreen,
          error: fullscreen.error,
          onToggle: () => void fullscreen.toggle(),
        }}
        detail={
          selectedVisible ? (
            <div className={DETAIL_PANEL_CLASS}>
              <AgentDetailPanel agentId={selectedId} onClose={handleCloseDetail} onFocus={handleFocusAgent} />
            </div>
          ) : null
        }
        drawer={drawerContent}
      />
    </main>
  );
}
