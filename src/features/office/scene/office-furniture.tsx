"use client";

import { Html, useCursor } from "@react-three/drei";
import { memo, useState, type ReactNode, type RefObject } from "react";
import { AGENTS, type AgentId } from "@/features/agents/definitions";
import { AGENT_VISUALS } from "@/features/office/agent-visuals";
import {
  AGENT_ORDER,
  BOOKCASE_CENTER,
  BOOKCASE_HALF,
  CHAIR_HALF,
  COFFEE_TABLE_CENTER,
  COFFEE_TABLE_HALF,
  CORRIDOR_PLANTS,
  DESK_HALF,
  ENTRANCE_PLANTS,
  ENTRANCE_X,
  HALL_PLANT_CENTER,
  MEETING_SEATS,
  MEETING_TABLE_CENTER,
  MEETING_TABLE_HALF,
  OFFICE_HALF_Z,
  ROOMS,
  ROOM_DEPTH,
  ROOM_PLANT_LOCAL,
  ROOM_WIDTH,
  SOFA_CENTER,
  SOFA_HALF,
  TASK_BOARD_CENTER,
  TASK_BOARD_HALF,
} from "@/features/office/layout";
import type { Vec2 } from "@/features/office/movement";
import type { OfficeTask } from "@/features/office/types";
import { Block } from "@/features/office/scene/block";
import {
  DESK_TOP_Y,
  DeskAccessories,
  BrandPlaque,
  LOCAL_DESK_Z,
  OfficeChair,
  Plant,
  RoomDecor,
  RoomDoor,
} from "@/features/office/scene/room-decor";
import { StationProps } from "@/features/office/scene/station-props";

const SEAT_TOP_Y = 0.45;
const MAX_BOARD_TASKS = 4;
const WOOD_COLOR = "#e0b88a";
const WOOD_DARK_COLOR = "#c99a66";
const METAL_COLOR = "#7b766b";
const SEAT_COLOR = "#c9bfae";
const SCREEN_FRAME_COLOR = "#3a3631";
const SCREEN_COLOR = "#2b2a26";
const SCREEN_GLOW_COLOR = "#e0a85a";
const PAPER_COLOR = "#f7f2e7";
const BOOK_COLORS = ["#3b6a8c", "#a8643a", "#5f7d4a", "#7a5a7f", "#c9a24a"] as const;
const FLOOR_TINT_OPACITY = 0.22;
const ROOM_FLOOR_INSET = 0.1;
const LOCAL_SEAT_Z = 3.3;

type FocusZoneProps = {
  point: Vec2;
  onFocusPoint: (point: Vec2) => void;
  children: ReactNode;
};

// Area furnitur yang bisa diklik untuk memusatkan kamera ke titik tersebut.
function FocusZone({ point, onFocusPoint, children }: FocusZoneProps) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  return (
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
        if (event.delta <= 5) onFocusPoint(point);
      }}
    >
      {children}
    </group>
  );
}

// Kursi menghadap sumbu lokal +z. Sandaran berada di sisi -z, jadi kursi harus dirotasi ke arah tujuan.
function Chair({ position, facing }: { position: Vec2; facing: number }) {
  return (
    <group position={[position.x, 0, position.z]} rotation={[0, facing, 0]}>
      <Block position={[0, SEAT_TOP_Y - 0.05, 0]} size={[CHAIR_HALF * 2, 0.1, CHAIR_HALF * 2]} color={SEAT_COLOR} />
      <Block position={[0, SEAT_TOP_Y + 0.35, -CHAIR_HALF + 0.05]} size={[CHAIR_HALF * 2, 0.7, 0.1]} color={SEAT_COLOR} />
      <Block position={[0, SEAT_TOP_Y / 2 - 0.1, 0]} size={[0.08, SEAT_TOP_Y - 0.2, 0.08]} color={METAL_COLOR} />
    </group>
  );
}

// Lantai ruangan diberi warna agen agar setiap ruang mudah dikenali. Tidak ada klik pada lapisan ini.
function RoomFloor({ color }: { color: string }) {
  return (
    <mesh position={[0, 0.012, ROOM_DEPTH / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[ROOM_WIDTH - ROOM_FLOOR_INSET * 2, ROOM_DEPTH - ROOM_FLOOR_INSET * 2]} />
      <meshStandardMaterial color={color} transparent opacity={FLOOR_TINT_OPACITY} depthWrite={false} roughness={1} />
    </mesh>
  );
}

type AgentRoomProps = {
  agentId: AgentId;
  onFocusPoint: (point: Vec2) => void;
};

// Ruang pribadi satu agen. Digambar dalam koordinat lokal (dinding belakang di z = 0, pintu di z = ROOM_DEPTH),
// lalu ruang selatan diputar 180 derajat agar menghadap lorong.
function AgentRoom({ agentId, onFocusPoint }: AgentRoomProps) {
  const room = ROOMS[agentId];
  const visual = AGENT_VISUALS[agentId];
  const name = AGENTS.find((agent) => agent.id === agentId)?.name ?? agentId;
  const deskZ = LOCAL_DESK_Z;
  return (
    <group position={[room.centerX, 0, room.side === -1 ? -OFFICE_HALF_Z : OFFICE_HALF_Z]} rotation={[0, room.side === -1 ? 0 : Math.PI, 0]}>
      <RoomFloor color={visual.accent} />
      <RoomDecor agentId={agentId} />
      <RoomDoor color={visual.body} name={name} />
      <Plant position={ROOM_PLANT_LOCAL} />
      <FocusZone point={room.desk} onFocusPoint={onFocusPoint}>
        <Block position={[0, DESK_TOP_Y - 0.04, deskZ]} size={[DESK_HALF.x * 2, 0.08, DESK_HALF.z * 2]} color={WOOD_COLOR} roughness={0.55} />
        {[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([sx, sz]) => (
          <Block
            key={`${sx}-${sz}`}
            position={[sx * (DESK_HALF.x - 0.1), DESK_TOP_Y / 2 - 0.02, deskZ + sz * (DESK_HALF.z - 0.1)]}
            size={[0.08, DESK_TOP_Y - 0.04, 0.08]}
            color={METAL_COLOR}
          />
        ))}
        <group position={[0, DESK_TOP_Y, deskZ]}>
          <Block position={[0, 0.02, 0]} size={[0.16, 0.04, 0.12]} color={SCREEN_FRAME_COLOR} />
          <Block position={[0, 0.3, 0]} size={[0.06, 0.5, 0.06]} color={SCREEN_FRAME_COLOR} />
          <Block position={[0, 0.6, 0]} size={[0.9, 0.5, 0.05]} color={SCREEN_FRAME_COLOR} />
          <mesh position={[0, 0.6, 0.027]}>
            <planeGeometry args={[0.8, 0.4]} />
            <meshStandardMaterial color={SCREEN_COLOR} emissive={SCREEN_GLOW_COLOR} emissiveIntensity={0.5} />
          </mesh>
          {[-0.12, -0.03, 0.06].map((y, index) => (
            <Block key={y} position={[-0.15 + index * 0.03, 0.6 + y, 0.032]} size={[0.4 - index * 0.06, 0.03, 0.004]} color={visual.accent} />
          ))}
          <Block position={[0.25, 0.65, 0.032]} size={[0.2, 0.14, 0.004]} color={visual.body} />
        </group>
        <DeskAccessories agentId={agentId} />
        <OfficeChair position={{ x: 0, z: LOCAL_SEAT_Z }} facing={Math.PI} color={visual.body} />
        <StationProps agentId={agentId} />
      </FocusZone>
    </group>
  );
}

function Laptop({ position, rotation }: { position: [number, number, number]; rotation: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Block position={[0, 0.01, 0]} size={[0.4, 0.02, 0.28]} color="#9a948a" />
      <Block position={[0, 0.022, 0.03]} size={[0.32, 0.004, 0.12]} color="#4a4640" />
      <Block position={[0, 0.15, -0.14]} size={[0.4, 0.28, 0.02]} color="#9a948a" rotation={[-0.2, 0, 0]} />
      <Block position={[0, 0.15, -0.128]} size={[0.36, 0.24, 0.004]} color="#2b2a26" rotation={[-0.2, 0, 0]} />
    </group>
  );
}

function MeetingRoom({ onFocusPoint }: { onFocusPoint: (point: Vec2) => void }) {
  const top = DESK_TOP_Y;
  return (
    <FocusZone point={MEETING_TABLE_CENTER} onFocusPoint={onFocusPoint}>
      <Block position={[MEETING_TABLE_CENTER.x, 0.012, MEETING_TABLE_CENTER.z]} size={[6, 0.024, 4.2]} color="#b9a07a" roughness={1} />
      <Block position={[MEETING_TABLE_CENTER.x, 0.02, MEETING_TABLE_CENTER.z]} size={[5.6, 0.024, 3.8]} color="#d9c6a0" roughness={1} />
      <Block
        position={[MEETING_TABLE_CENTER.x, DESK_TOP_Y - 0.03, MEETING_TABLE_CENTER.z]}
        size={[MEETING_TABLE_HALF.x * 2, 0.06, MEETING_TABLE_HALF.z * 2]}
        color={WOOD_DARK_COLOR}
        roughness={0.5}
      />
      {[
        [-1.4, -0.5],
        [1.4, -0.5],
        [-1.4, 0.5],
        [1.4, 0.5],
      ].map(([dx, dz]) => (
        <Block
          key={`${dx}-${dz}`}
          position={[MEETING_TABLE_CENTER.x + dx, DESK_TOP_Y / 2 - 0.02, MEETING_TABLE_CENTER.z + dz]}
          size={[0.08, DESK_TOP_Y - 0.04, 0.08]}
          color={METAL_COLOR}
        />
      ))}
      {MEETING_SEATS.map((seat, index) => (
        <Chair key={index} position={seat} facing={Math.atan2(MEETING_TABLE_CENTER.x - seat.x, MEETING_TABLE_CENTER.z - seat.z)} />
      ))}
      <Laptop position={[MEETING_TABLE_CENTER.x - 1.1, top, MEETING_TABLE_CENTER.z + 0.3]} rotation={0} />
      <Laptop position={[MEETING_TABLE_CENTER.x + 1.1, top, MEETING_TABLE_CENTER.z + 0.3]} rotation={0} />
      <Laptop position={[MEETING_TABLE_CENTER.x, top, MEETING_TABLE_CENTER.z - 0.3]} rotation={Math.PI} />
      <Block position={[MEETING_TABLE_CENTER.x + 0.5, top + 0.01, MEETING_TABLE_CENTER.z + 0.1]} size={[0.3, 0.02, 0.4]} color={PAPER_COLOR} rotation={[0, 0.3, 0]} />
      <Block position={[MEETING_TABLE_CENTER.x - 0.5, top + 0.01, MEETING_TABLE_CENTER.z - 0.1]} size={[0.3, 0.02, 0.4]} color={PAPER_COLOR} rotation={[0, -0.2, 0]} />
      <mesh position={[MEETING_TABLE_CENTER.x, top + 0.14, MEETING_TABLE_CENTER.z + 0.05]} castShadow>
        <cylinderGeometry args={[0.07, 0.05, 0.28, 12]} />
        <meshStandardMaterial color="#7a9ec0" roughness={0.3} />
      </mesh>
      <mesh position={[MEETING_TABLE_CENTER.x, top + 0.34, MEETING_TABLE_CENTER.z + 0.05]} castShadow>
        <sphereGeometry args={[0.13, 12, 10]} />
        <meshStandardMaterial color="#6f9a6a" roughness={0.9} />
      </mesh>
    </FocusZone>
  );
}

function Lounge({ onFocusPoint }: { onFocusPoint: (point: Vec2) => void }) {
  const tableTop = 0.42;
  return (
    <>
      <FocusZone point={SOFA_CENTER} onFocusPoint={onFocusPoint}>
        <Block position={[SOFA_CENTER.x, 0.25, SOFA_CENTER.z]} size={[SOFA_HALF.x * 2, 0.4, SOFA_HALF.z * 2]} color="#c7b08c" roughness={0.9} />
        <Block position={[SOFA_CENTER.x, 0.6, SOFA_CENTER.z + SOFA_HALF.z - 0.1]} size={[SOFA_HALF.x * 2, 0.5, 0.2]} color="#d8c6a6" roughness={0.9} />
        {[-1, 1].map((side) => (
          <Block key={side} position={[SOFA_CENTER.x + side * (SOFA_HALF.x - 0.1), 0.42, SOFA_CENTER.z]} size={[0.2, 0.5, SOFA_HALF.z * 2]} color="#b99f78" roughness={0.9} />
        ))}
        {[-0.7, 0.7].map((x, index) => (
          <Block
            key={x}
            position={[SOFA_CENTER.x + x, 0.62, SOFA_CENTER.z + 0.2]}
            size={[0.45, 0.4, 0.14]}
            color={index === 0 ? "#12325a" : "#a8643a"}
            rotation={[-0.25, 0, index === 0 ? 0.1 : -0.1]}
            roughness={0.9}
          />
        ))}
      </FocusZone>
      <group position={[COFFEE_TABLE_CENTER.x, 0, COFFEE_TABLE_CENTER.z]}>
        <Block position={[0, tableTop - 0.02, 0]} size={[COFFEE_TABLE_HALF.x * 2, 0.04, COFFEE_TABLE_HALF.z * 2]} color={WOOD_COLOR} roughness={0.5} />
        {[
          [-0.6, -0.27],
          [0.6, -0.27],
          [-0.6, 0.27],
          [0.6, 0.27],
        ].map(([x, z]) => (
          <Block key={`${x}-${z}`} position={[x, (tableTop - 0.04) / 2, z]} size={[0.06, tableTop - 0.04, 0.06]} color={METAL_COLOR} />
        ))}
        <Block position={[-0.3, tableTop + 0.01, 0]} size={[0.28, 0.02, 0.36]} color="#3b6a8c" rotation={[0, 0.2, 0]} />
        <Block position={[-0.28, tableTop + 0.025, 0.02]} size={[0.24, 0.01, 0.3]} color={PAPER_COLOR} rotation={[0, 0.2, 0]} />
        <mesh position={[0.35, tableTop + 0.05, 0.05]} castShadow>
          <cylinderGeometry args={[0.05, 0.045, 0.1, 12]} />
          <meshStandardMaterial color="#f5f0e6" roughness={0.5} />
        </mesh>
      </group>
      <group position={[BOOKCASE_CENTER.x, 0, BOOKCASE_CENTER.z]}>
        <Block position={[0, 1.0, 0]} size={[BOOKCASE_HALF.x * 2, 2.0, BOOKCASE_HALF.z * 2]} color={WOOD_DARK_COLOR} roughness={0.6} />
        {[0.35, 0.85, 1.35, 1.8].map((y, row) =>
          [-0.6, -0.2, 0.2, 0.6].map((x, column) => (
            <Block
              key={`${row}-${column}`}
              position={[x, y, -BOOKCASE_HALF.z - 0.005]}
              size={[0.3, 0.36, 0.02]}
              color={BOOK_COLORS[(row + column) % BOOK_COLORS.length] ?? "#3b6a8c"}
            />
          )),
        )}
      </group>
      <Block position={[18.82, 1.7, -2]} size={[0.08, 1.4, 3.2]} color={PAPER_COLOR} roughness={0.3} />
      <Block position={[18.76, 1.7, -2]} size={[0.04, 0.05, 2.6]} color="#3b6a8c" />
      {[-0.9, 0, 0.9].map((z, index) => (
        <Block key={z} position={[18.76, 2.0 - index * 0.25, -2 + z]} size={[0.03, 0.16, 0.6]} color={BOOK_COLORS[index] ?? "#3b6a8c"} />
      ))}
      <Plant position={HALL_PLANT_CENTER} />
      {ENTRANCE_PLANTS.map((plant) => (
        <Plant key={`${plant.x}-${plant.z}`} position={plant} />
      ))}
      <Block position={[ENTRANCE_X, 0.014, 9.2]} size={[2.6, 0.028, 1.0]} color="#12325a" roughness={1} />
      <Block position={[ENTRANCE_X, 0.03, 9.2]} size={[2.4, 0.012, 0.8]} color="#e9e0cf" roughness={1} />
    </>
  );
}

// Dekorasi lorong: karpet panjang dan tanaman di tepi.
function Corridor() {
  return (
    <>
      <Block position={[-5.5, 0.012, 0]} size={[24, 0.024, 1.4]} color="#a8957a" roughness={1} />
      <Block position={[-5.5, 0.02, 0]} size={[23.6, 0.024, 1.0]} color="#d9c8a6" roughness={1} />
      {CORRIDOR_PLANTS.map((plant) => (
        <Plant key={`${plant.x}-${plant.z}`} position={plant} />
      ))}
    </>
  );
}

type TaskBoardProps = {
  runningTasks: readonly OfficeTask[];
  onFocusPoint: (point: Vec2) => void;
  labelPortal: RefObject<HTMLElement>;
};

// Papan tugas menampilkan tugas yang sedang berjalan dari simulasi. Isi papan tidak mengklaim pekerjaan nyata.
function TaskBoard({ runningTasks, onFocusPoint, labelPortal }: TaskBoardProps) {
  const visible = runningTasks.slice(0, MAX_BOARD_TASKS);
  return (
    <FocusZone point={TASK_BOARD_CENTER} onFocusPoint={onFocusPoint}>
      <Block
        position={[TASK_BOARD_CENTER.x, 1.6, TASK_BOARD_CENTER.z]}
        size={[TASK_BOARD_HALF.x * 2, 1.5, TASK_BOARD_HALF.z * 2]}
        color="#e2e8f0"
        roughness={0.4}
      />
      <Html
        portal={labelPortal}
        position={[TASK_BOARD_CENTER.x, 1.6, TASK_BOARD_CENTER.z + 0.1]}
        center
        distanceFactor={10}
        pointerEvents="none"
      >
        <div className="w-56 rounded-md border border-border bg-surface/95 p-2 text-left text-xs text-foreground">
          <p className="font-semibold">Papan tugas (simulasi)</p>
          {visible.length === 0 ? (
            <p className="mt-1 text-muted">Tidak ada tugas berjalan.</p>
          ) : (
            <ul className="mt-1 space-y-0.5">
              {visible.map((task) => (
                <li key={task.id} className="truncate">
                  {AGENTS.find((agent) => agent.id === task.agentId)?.name ?? task.agentId}: {task.title}
                </li>
              ))}
            </ul>
          )}
          {runningTasks.length > MAX_BOARD_TASKS ? (
            <p className="mt-1 text-muted">+{runningTasks.length - MAX_BOARD_TASKS} tugas lainnya</p>
          ) : null}
        </div>
      </Html>
    </FocusZone>
  );
}

type StaticFurnitureProps = {
  onFocusPoint: (point: Vec2) => void;
};

// Furnitur statis hanya dirender ulang bila callback fokus berubah, bukan saat data tugas berubah.
const StaticFurniture = memo(function StaticFurniture({ onFocusPoint }: StaticFurnitureProps) {
  return (
    <>
      {AGENT_ORDER.map((agentId) => (
        <AgentRoom key={agentId} agentId={agentId} onFocusPoint={onFocusPoint} />
      ))}
      <MeetingRoom onFocusPoint={onFocusPoint} />
      <Lounge onFocusPoint={onFocusPoint} />
      <Corridor />
      <BrandPlaque />
    </>
  );
});

type OfficeFurnitureProps = {
  runningTasks: readonly OfficeTask[];
  onFocusPoint: (point: Vec2) => void;
  labelPortal: RefObject<HTMLElement>;
};

// Furnitur utama kantor. Klik pada setiap area akan memusatkan kamera ke area tersebut.
export function OfficeFurniture({ runningTasks, onFocusPoint, labelPortal }: OfficeFurnitureProps) {
  return (
    <group>
      <StaticFurniture onFocusPoint={onFocusPoint} />
      <TaskBoard runningTasks={runningTasks} onFocusPoint={onFocusPoint} labelPortal={labelPortal} />
    </group>
  );
}
