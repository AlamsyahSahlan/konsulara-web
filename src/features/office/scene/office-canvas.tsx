"use client";

import { memo, useCallback, useEffect, useRef, type RefObject } from "react";
import { AdaptiveDpr } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import { AGENTS, type AgentId } from "@/features/agents/definitions";
import { AGENT_ORDER } from "@/features/office/layout";
import type { Vec2 } from "@/features/office/movement";
import { AgentAvatar } from "@/features/office/scene/agent-avatar";
import { disposeBlockResources } from "@/features/office/scene/block-resources";
import { CameraRig, type CameraCommand } from "@/features/office/scene/camera-rig";
import { OfficeEnvironment } from "@/features/office/scene/office-environment";
import { OfficeFurniture } from "@/features/office/scene/office-furniture";
import { PlayerAvatar } from "@/features/office/scene/player-avatar";
import { requestPlayerGoal, type SceneRuntime } from "@/features/office/scene/scene-runtime";
import type { AgentStatus, OfficeTask } from "@/features/office/types";
import { useMediaQuery } from "@/lib/use-media-query";

const CAMERA_POSITION: [number, number, number] = [0, 30, 24.5];
const CAMERA_FOV = 45;
const SKY_COLOR = "#f3ead9";
const SHADOW_MAP_SIZE_DESKTOP = 2048;
const SHADOW_MAP_SIZE_COARSE = 1024;

const AGENT_NAME_BY_ID = new Map<AgentId, string>(AGENTS.map((agent) => [agent.id, agent.name]));
const StaticEnvironment = memo(OfficeEnvironment);

function FrameRateMeter({ onFps }: { onFps: (fps: number) => void }) {
  const sample = useRef({ start: 0, frames: 0 });
  useFrame(() => {
    const now = performance.now();
    if (!sample.current.start || document.hidden) {
      sample.current = { start: now, frames: 0 };
      return;
    }
    sample.current.frames += 1;
    const elapsed = now - sample.current.start;
    if (elapsed >= 1000) {
      onFps(Math.round(sample.current.frames * 1000 / elapsed));
      sample.current = { start: now, frames: 0 };
    }
  });
  return null;
}

// Pemantau konteks WebGL. Bila konteks hilang, parent diberi tahu agar bisa menampilkan opsi muat ulang.
function ContextLossWatcher({ onContextLost }: { onContextLost: () => void }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    function handleContextLost(event: Event) {
      event.preventDefault();
      onContextLost();
    }
    canvas.addEventListener("webglcontextlost", handleContextLost);
    return () => canvas.removeEventListener("webglcontextlost", handleContextLost);
  }, [gl, onContextLost]);
  return null;
}

// Membersihkan cache geometri dan material balok saat kanvas dilepas.
function BlockResourceCleanup() {
  useEffect(() => disposeBlockResources, []);
  return null;
}

export type OfficeCanvasProps = {
  runtime: SceneRuntime;
  statuses: Record<AgentId, AgentStatus>;
  visibleAgentIds: ReadonlySet<AgentId>;
  selectedAgentId: AgentId | null;
  runningTasks: readonly OfficeTask[];
  cameraCommand: CameraCommand;
  onCameraUserControl: () => void;
  onSelectAgent: (agentId: AgentId) => void;
  onFocusPoint: (point: Vec2) => void;
  onContextLost: () => void;
  onFps: (fps: number) => void;
  labelPortal: RefObject<HTMLElement>;
};

export default function OfficeCanvas({
  runtime,
  statuses,
  visibleAgentIds,
  selectedAgentId,
  runningTasks,
  cameraCommand,
  onCameraUserControl,
  onSelectAgent,
  onFocusPoint,
  onContextLost,
  onFps,
  labelPortal,
}: OfficeCanvasProps) {
  const isCoarsePointer = useMediaQuery("(pointer: coarse)");
  const shadowMapSize = isCoarsePointer ? SHADOW_MAP_SIZE_COARSE : SHADOW_MAP_SIZE_DESKTOP;
  const handleFloorGoal = useCallback((point: Vec2) => requestPlayerGoal(runtime, point), [runtime]);

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: CAMERA_POSITION, fov: CAMERA_FOV }}
      gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
    >
      <color attach="background" args={[SKY_COLOR]} />
      <fog attach="fog" args={[SKY_COLOR, 45, 110]} />
      <AdaptiveDpr pixelated={false} />
      <FrameRateMeter onFps={onFps} />
      <BlockResourceCleanup />
      <ContextLossWatcher onContextLost={onContextLost} />
      <CameraRig runtime={runtime} command={cameraCommand} onUserControl={onCameraUserControl} />
      <StaticEnvironment onFloorGoal={handleFloorGoal} shadowMapSize={shadowMapSize} />
      <OfficeFurniture runningTasks={runningTasks} onFocusPoint={onFocusPoint} labelPortal={labelPortal} />
      {AGENT_ORDER.map((agentId) => (
        <AgentAvatar
          key={agentId}
          agentId={agentId}
          name={AGENT_NAME_BY_ID.get(agentId) ?? agentId}
          status={statuses[agentId]}
          runtime={runtime}
          visible={visibleAgentIds.has(agentId)}
          selected={selectedAgentId === agentId}
          onSelect={onSelectAgent}
          labelPortal={labelPortal}
        />
      ))}
      <PlayerAvatar runtime={runtime} labelPortal={labelPortal} />
    </Canvas>
  );
}
