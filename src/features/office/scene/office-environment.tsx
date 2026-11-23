"use client";

import { useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { Group } from "three";
import {
  CORRIDOR_HALF_Z,
  CUTAWAY_CAMERA_HEIGHT,
  ENTRANCE_HALF_WIDTH,
  ENTRANCE_X,
  HALL_MIN_X,
  OFFICE_HALF_X,
  OFFICE_HALF_Z,
  ROOM_DIVIDER_XS,
  WALL_HEIGHT,
  WALL_THICKNESS,
  corridorWallSegments,
} from "@/features/office/layout";
import type { Vec2 } from "@/features/office/movement";
import { Block } from "@/features/office/scene/block";
import { OfficeBackdrop } from "@/features/office/scene/office-backdrop";
import { OfficeExterior } from "@/features/office/scene/office-exterior";

const CLICK_MOVE_TOLERANCE_PX = 5;
const CUTAWAY_SCALE = 0.3;
const CUTAWAY_RATE = 6;
const WALL_COLOR = "#f4efe6";
const RAIL_COLOR = "#b9ad96";
const FLOOR_COLOR = "#e9e0cf";
const CORRIDOR_FLOOR_COLOR = "#d9cfba";
const HALL_FLOOR_COLOR = "#e4d3b0";
const ROOM_SIDES = [-1, 1] as const;
const CORRIDOR_SEGMENTS = corridorWallSegments();

type WallProps = {
  from: Vec2;
  to: Vec2;
};

// Dinding sumbu x atau z. Pusat dinding berada di tengah ketebalannya.
function Wall({ from, to }: WallProps) {
  const horizontal = Math.abs(to.z - from.z) < 1e-6;
  const length = horizontal ? Math.abs(to.x - from.x) : Math.abs(to.z - from.z);
  const center: [number, number, number] = [(from.x + to.x) / 2, WALL_HEIGHT / 2, (from.z + to.z) / 2];
  const size: [number, number, number] = horizontal
    ? [length, WALL_HEIGHT, WALL_THICKNESS]
    : [WALL_THICKNESS, WALL_HEIGHT, length];
  return <Block position={center} size={size} color={WALL_COLOR} roughness={0.9} />;
}

// Dinding lorong yang padat dengan list bawah dan atas.
function SolidWallSegment({ z, minX, maxX }: { z: number; minX: number; maxX: number }) {
  const length = maxX - minX;
  const centerX = (minX + maxX) / 2;
  return (
    <group>
      <Block position={[centerX, WALL_HEIGHT / 2, z]} size={[length, WALL_HEIGHT, WALL_THICKNESS]} color={WALL_COLOR} roughness={0.9} />
      <Block position={[centerX, 0.08, z]} size={[length, 0.16, WALL_THICKNESS + 0.04]} color={RAIL_COLOR} roughness={0.6} />
      <Block position={[centerX, WALL_HEIGHT - 0.05, z]} size={[length, 0.1, WALL_THICKNESS + 0.04]} color={RAIL_COLOR} roughness={0.6} />
    </group>
  );
}

// Dinding lorong tetap padat. Saat kamera berada tinggi (tampilan seluruh kantor atau fokus dari atas),
// dinding dipendekkan seperti potongan denah agar isi ruangan tetap terlihat.
function CorridorWalls({ side }: { side: -1 | 1 }) {
  const groupRef = useRef<Group>(null);
  useFrame((state, dt) => {
    const group = groupRef.current;
    if (!group) {
      return;
    }
    const target = state.camera.position.y > CUTAWAY_CAMERA_HEIGHT ? CUTAWAY_SCALE : 1;
    group.scale.y += (target - group.scale.y) * Math.min(1, dt * CUTAWAY_RATE);
  });
  return (
    <group ref={groupRef}>
      {CORRIDOR_SEGMENTS.map((segment) => (
        <SolidWallSegment key={segment.minX} z={side * CORRIDOR_HALF_Z} minX={segment.minX} maxX={segment.maxX} />
      ))}
    </group>
  );
}

function RoomWalls() {
  return (
    <>
      {ROOM_SIDES.map((side) => {
        const near = side * CORRIDOR_HALF_Z;
        const far = side * OFFICE_HALF_Z;
        return (
          <group key={side}>
            {ROOM_DIVIDER_XS.map((x) => (
              <Wall key={x} from={{ x, z: near }} to={{ x, z: far }} />
            ))}
            <CorridorWalls side={side} />
          </group>
        );
      })}
    </>
  );
}

type OfficeEnvironmentProps = {
  onFloorGoal: (point: Vec2) => void;
  shadowMapSize: number;
};

// Lantai dan lighting. Klik lantai hanya dianggap tujuan jika pointer tidak digeser (drag kamera).
export function OfficeEnvironment({ onFloorGoal, shadowMapSize }: OfficeEnvironmentProps) {
  const pressRef = useRef<{ x: number; y: number } | null>(null);

  function handlePointerDown(event: ThreeEvent<PointerEvent>) {
    pressRef.current = { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY };
  }

  function handlePointerUp(event: ThreeEvent<PointerEvent>) {
    const press = pressRef.current;
    pressRef.current = null;
    if (!press) {
      return;
    }
    const moved = Math.hypot(event.nativeEvent.clientX - press.x, event.nativeEvent.clientY - press.y);
    if (moved <= CLICK_MOVE_TOLERANCE_PX) {
      event.stopPropagation();
      onFloorGoal({ x: event.point.x, z: event.point.z });
    }
  }

  const hallWidth = OFFICE_HALF_X - HALL_MIN_X;
  const corridorWidth = HALL_MIN_X + OFFICE_HALF_X;

  return (
    <group>
      <OfficeBackdrop />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <planeGeometry args={[OFFICE_HALF_X * 2, OFFICE_HALF_Z * 2]} />
        <meshStandardMaterial color={FLOOR_COLOR} roughness={0.95} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-OFFICE_HALF_X + corridorWidth / 2, 0.008, 0]} receiveShadow>
        <planeGeometry args={[corridorWidth, CORRIDOR_HALF_Z * 2]} />
        <meshStandardMaterial color={CORRIDOR_FLOOR_COLOR} roughness={1} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[HALL_MIN_X + hallWidth / 2, 0.01, 0]} receiveShadow>
        <planeGeometry args={[hallWidth, OFFICE_HALF_Z * 2]} />
        <meshStandardMaterial color={HALL_FLOOR_COLOR} roughness={1} />
      </mesh>

      <Wall from={{ x: -OFFICE_HALF_X, z: -OFFICE_HALF_Z }} to={{ x: OFFICE_HALF_X, z: -OFFICE_HALF_Z }} />
      <Wall from={{ x: -OFFICE_HALF_X, z: OFFICE_HALF_Z }} to={{ x: ENTRANCE_X - ENTRANCE_HALF_WIDTH, z: OFFICE_HALF_Z }} />
      <Wall from={{ x: ENTRANCE_X + ENTRANCE_HALF_WIDTH, z: OFFICE_HALF_Z }} to={{ x: OFFICE_HALF_X, z: OFFICE_HALF_Z }} />
      <Wall from={{ x: -OFFICE_HALF_X, z: -OFFICE_HALF_Z }} to={{ x: -OFFICE_HALF_X, z: OFFICE_HALF_Z }} />
      <Wall from={{ x: OFFICE_HALF_X, z: -OFFICE_HALF_Z }} to={{ x: OFFICE_HALF_X, z: OFFICE_HALF_Z }} />
      <RoomWalls />
      <OfficeExterior />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#fff8ec", "#d9cfbb", 1.2]} />
      <directionalLight
        position={[-6, 18, 10]}
        intensity={1.9}
        color="#fff7ed"
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-radius={3}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <pointLight position={[-8, 2.4, 0]} intensity={9} distance={16} color="#fff1d8" />
      <pointLight position={[4, 2.4, 0]} intensity={9} distance={16} color="#fff1d8" />
      <pointLight position={[13.5, 2.6, -2]} intensity={12} distance={16} color="#fff1d8" />
      <pointLight position={[13.5, 2.6, 6]} intensity={8} distance={14} color="#fff1d8" />
    </group>
  );
}
