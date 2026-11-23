"use client";

import { useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, useCursor } from "@react-three/drei";
import type { Group } from "three";
import type { AgentId } from "@/features/agents/definitions";
import { AGENT_VISUALS } from "@/features/office/agent-visuals";
import { AvatarFigure, SEAT_HEIGHT, STAND_HEIGHT, type FigurePose } from "@/features/office/scene/avatar-figure";
import { stepAgent, type AgentRuntime, type SceneRuntime } from "@/features/office/scene/scene-runtime";
import { STATUS_LABEL, STATUS_RING_COLOR } from "@/features/office/status-presentation";
import type { AgentStatus } from "@/features/office/types";
import { useMediaQuery } from "@/lib/use-media-query";

const FLASH_DURATION_SEC = 1.2;
const HEIGHT_SETTLE_RATE = 8;
const LABEL_HEIGHT = 1.65;

type AgentAvatarProps = {
  agentId: AgentId;
  name: string;
  status: AgentStatus;
  runtime: SceneRuntime;
  visible: boolean;
  selected: boolean;
  onSelect: (agentId: AgentId) => void;
  labelPortal: RefObject<HTMLElement>;
};

function poseFor(agent: AgentRuntime, status: AgentStatus): FigurePose {
  if (agent.walking) {
    return "walk";
  }
  if (agent.greeting) {
    return "raise-hand";
  }
  if (agent.location === "desk") {
    if (status === "collaborating") {
      return "talk";
    }
    return status === "working" ? "type" : "sit";
  }
  return agent.sitting ? "sit" : "stand";
}

// Agen duduk saat berada di mejanya atau sedang duduk santai di kursinya. Saat berjalan atau berdiri, pinggul setinggi pemain.
function isSeated(agent: AgentRuntime): boolean {
  return !agent.walking && !agent.greeting && (agent.location === "desk" || agent.sitting);
}

// Avatar agen: posisi dan rute dihitung di runtime, sedangkan komponen ini hanya menerapkannya ke scene.
export function AgentAvatar({
  agentId,
  name,
  status,
  runtime,
  visible,
  selected,
  onSelect,
  labelPortal,
}: AgentAvatarProps) {
  const visual = AGENT_VISUALS[agentId];
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const groupRef = useRef<Group>(null);
  const ringRef = useRef<Group>(null);
  const poseRef = useRef<FigurePose>("sit");
  const lastStatusRef = useRef<AgentStatus>(status);
  const flashStartRef = useRef(-FLASH_DURATION_SEC);
  const settledRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && visible);

  useFrame((state, dt) => {
    stepAgent(runtime, agentId, dt);
    const agent = runtime.agents[agentId];
    const elapsed = state.clock.elapsedTime;

    const group = groupRef.current;
    if (group) {
      const targetY = isSeated(agent) ? SEAT_HEIGHT : STAND_HEIGHT;
      group.position.x = agent.position.x;
      group.position.z = agent.position.z;
      group.rotation.y = agent.heading;
      if (settledRef.current) {
        group.position.y += (targetY - group.position.y) * Math.min(1, dt * HEIGHT_SETTLE_RATE);
      } else {
        group.position.y = targetY;
        settledRef.current = true;
      }
    }

    poseRef.current = poseFor(agent, status);

    if (lastStatusRef.current !== status) {
      lastStatusRef.current = status;
      flashStartRef.current = elapsed;
    }
    const flash = reducedMotion ? 0 : Math.max(0, 1 - (elapsed - flashStartRef.current) / FLASH_DURATION_SEC);
    const ring = ringRef.current;
    if (ring) {
      ring.scale.setScalar(1 + flash * 0.5 + (selected ? 0.12 : 0));
    }
  });

  if (!visible) return <group ref={groupRef} visible={false} />;

  return (
    <group ref={groupRef} visible={visible}>
      <group
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onSelect(agentId);
        }}
      >
        <mesh position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 1.5, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <AvatarFigure poseRef={poseRef} look={visual} />
      </group>

      <group ref={ringRef} position={[0, -0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.5, 0.62, 32]} />
          <meshBasicMaterial color={STATUS_RING_COLOR[status]} transparent opacity={0.9} depthWrite={false} />
        </mesh>
      </group>

      <Html portal={labelPortal} position={[0, LABEL_HEIGHT, 0]} center distanceFactor={9} pointerEvents="none">
        <div className="flex flex-col items-center gap-0.5 rounded-md border border-border bg-background/90 px-2 py-1 whitespace-nowrap">
          <span className="text-xs font-semibold text-foreground">{name}</span>
          <span className="text-xs text-muted">{STATUS_LABEL[status]}</span>
        </div>
      </Html>
    </group>
  );
}
