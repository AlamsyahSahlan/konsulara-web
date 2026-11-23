"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { PLAYER_SPAWN, SEAT_BY_ID, playerObstacles } from "@/features/office/layout";
import { PLAYER_VISUAL } from "@/features/office/agent-visuals";
import { isTypingTarget } from "@/features/office/interaction";
import { AvatarFigure, SEAT_HEIGHT, STAND_HEIGHT, type FigurePose } from "@/features/office/scene/avatar-figure";
import {
  clearMoves,
  moveActionFromKey,
  setMove,
  stepPlayer,
  type SceneRuntime,
} from "@/features/office/scene/scene-runtime";

const OBSTACLES = playerObstacles();
const HEIGHT_SETTLE_RATE = 10;

type PlayerAvatarProps = {
  runtime: SceneRuntime;
  labelPortal: RefObject<HTMLElement>;
};

// Pemain dikendalikan dari keyboard. Tombol di form dan input tidak diambil alih.
export function PlayerAvatar({ runtime, labelPortal }: PlayerAvatarProps) {
  const groupRef = useRef<Group>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const poseRef = useRef<FigurePose>("stand");

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target) || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }
      const action = moveActionFromKey(event.code);
      if (!action) {
        return;
      }
      event.preventDefault();
      setMove(runtime, action, true);
    }

    function handleKeyUp(event: KeyboardEvent) {
      const action = moveActionFromKey(event.code);
      if (action) {
        setMove(runtime, action, false);
      }
    }

    function handleBlur() {
      clearMoves(runtime);
    }
    function handleVisibilityChange() {
      if (document.hidden) clearMoves(runtime);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearMoves(runtime);
    };
  }, [runtime]);

  useFrame((_state, dt) => {
    stepPlayer(runtime, dt, OBSTACLES);
    const player = runtime.player;
    const seat = player.seatId === null ? undefined : SEAT_BY_ID.get(player.seatId);
    const group = groupRef.current;
    if (group) {
      const targetY = seat ? SEAT_HEIGHT : STAND_HEIGHT;
      group.position.x = player.position.x;
      group.position.z = player.position.z;
      group.position.y += (targetY - group.position.y) * Math.min(1, dt * HEIGHT_SETTLE_RATE);
      group.rotation.y = player.heading;
      group.visible = !runtime.firstPerson;
    }
    if (labelRef.current) {
      labelRef.current.style.display = runtime.firstPerson ? "none" : "block";
    }
    poseRef.current = seat ? (seat.kind === "desk" ? "type" : "sit") : player.walking ? "walk" : "stand";
  });

  return (
    <group ref={groupRef} position={[PLAYER_SPAWN.x, STAND_HEIGHT, PLAYER_SPAWN.z]}>
      <AvatarFigure poseRef={poseRef} look={PLAYER_VISUAL} />
      <Html portal={labelPortal} position={[0, 1.65, 0]} center distanceFactor={9} pointerEvents="none">
        <div ref={labelRef} className="rounded-md border border-border bg-background/90 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-foreground">
          Anda
        </div>
      </Html>
    </group>
  );
}
