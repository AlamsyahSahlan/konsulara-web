"use client";

import type { AgentId } from "@/features/agents/definitions";
import { AGENT_VISUALS } from "@/features/office/agent-visuals";
import { DOOR_HALF_WIDTH, ROOM_BIN_LOCAL, ROOM_BIN_RADIUS, ROOM_DEPTH } from "@/features/office/layout";
import type { Vec2 } from "@/features/office/movement";
import { Block } from "@/features/office/scene/block";
import { BrandLogo, SignText } from "@/features/office/scene/brand-sign";

export const DESK_TOP_Y = 0.78;
export const LOCAL_DESK_Z = 2.2;

const DARK = "#3a3631";
const PAPER = "#f7f2e7";
const WOOD = "#c99a66";
const GOLD = "#b08d57";
const DOOR_LEAF_OPEN_ANGLE = (85 * Math.PI) / 180;
const DOOR_HEIGHT = 2.2;
const LEAF_WIDTH = DOOR_HALF_WIDTH;
const FRAME_TOP = 2.6;

export function Plant({ position }: { position: Vec2 }) {
  return (
    <group position={[position.x, 0, position.z]}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.3, 0.6, 16]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.31, 0.31, 0.04, 16]} />
        <meshStandardMaterial color="#5b4636" roughness={1} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <sphereGeometry args={[0.55, 16, 12]} />
        <meshStandardMaterial color="#4f7a5a" roughness={0.9} />
      </mesh>
      <mesh position={[0.28, 1.3, 0.1]} castShadow>
        <sphereGeometry args={[0.32, 12, 10]} />
        <meshStandardMaterial color="#5f8f6a" roughness={0.9} />
      </mesh>
    </group>
  );
}

// Kursi kantor beroda dengan sandaran, sandaran kepala, dan sandaran tangan. Menghadap sumbu lokal +z.
export function OfficeChair({ position, facing, color }: { position: Vec2; facing: number; color: string }) {
  return (
    <group position={[position.x, 0, position.z]} rotation={[0, facing, 0]}>
      <Block position={[0, 0.08, 0]} size={[0.56, 0.04, 0.07]} color={DARK} />
      <Block position={[0, 0.08, 0]} size={[0.07, 0.04, 0.56]} color={DARK} />
      {[
        [-0.27, -0.27],
        [0.27, -0.27],
        [-0.27, 0.27],
        [0.27, 0.27],
      ].map(([x, z]) => (
        <Block key={`${x}-${z}`} position={[x, 0.04, z]} size={[0.07, 0.07, 0.07]} color="#1f1d1a" />
      ))}
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.3, 8]} />
        <meshStandardMaterial color="#9a948a" roughness={0.4} />
      </mesh>
      <Block position={[0, 0.43, 0]} size={[0.5, 0.1, 0.5]} color={color} roughness={0.7} />
      <Block position={[0, 0.74, -0.23]} size={[0.46, 0.5, 0.07]} color={color} roughness={0.7} />
      <Block position={[0, 1.06, -0.23]} size={[0.28, 0.14, 0.07]} color={color} roughness={0.7} />
      {[-0.27, 0.27].map((x) => (
        <group key={x}>
          <Block position={[x, 0.55, 0.02]} size={[0.04, 0.2, 0.04]} color={DARK} />
          <Block position={[x, 0.65, 0]} size={[0.06, 0.04, 0.32]} color={DARK} />
        </group>
      ))}
    </group>
  );
}

type DoorProps = { color: string; name: string };

// Pintu ruangan: kusen, dua daun pintu yang terbuka ke dalam, ambang, keset, dan papan nama di atas pintu.
export function RoomDoor({ color, name }: DoorProps) {
  const postX = DOOR_HALF_WIDTH + 0.06;
  return (
    <group position={[0, 0, ROOM_DEPTH]}>
      {[-postX, postX].map((x) => (
        <Block key={x} position={[x, FRAME_TOP / 2, 0]} size={[0.12, FRAME_TOP, 0.26]} color={color} roughness={0.6} />
      ))}
      <Block position={[0, FRAME_TOP - 0.2, 0]} size={[DOOR_HALF_WIDTH * 2 + 0.24, 0.4, 0.26]} color={color} roughness={0.6} />
      <Block position={[0, 0.015, 0]} size={[DOOR_HALF_WIDTH * 2, 0.03, 0.3]} color="#8a8478" roughness={0.4} />
      <Block position={[0, 0.014, 0.8]} size={[1.6, 0.028, 0.7]} color={color} roughness={1} />
      <Block position={[0, 0.03, 0.8]} size={[1.4, 0.012, 0.5]} color="#e9e0cf" roughness={1} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * DOOR_HALF_WIDTH, 0, -0.1]} rotation={[0, side * -DOOR_LEAF_OPEN_ANGLE, 0]}>
          <Block position={[-side * LEAF_WIDTH / 2, DOOR_HEIGHT / 2, 0]} size={[LEAF_WIDTH, DOOR_HEIGHT, 0.06]} color="#efe6d4" roughness={0.6} />
          <Block position={[-side * LEAF_WIDTH / 2, 0.55, 0.035]} size={[LEAF_WIDTH - 0.24, 0.7, 0.02]} color="#d9ccb2" roughness={0.6} />
          <mesh position={[-side * LEAF_WIDTH / 2, 1.5, 0.036]}>
            <boxGeometry args={[LEAF_WIDTH - 0.24, 0.8, 0.02]} />
            <meshStandardMaterial color="#cfe3db" transparent opacity={0.45} roughness={0.1} depthWrite={false} />
          </mesh>
          <Block position={[-side * (LEAF_WIDTH - 0.12), 1.0, 0.06]} size={[0.05, 0.05, 0.1]} color={GOLD} roughness={0.3} />
          <Block position={[-side * 0.08, 1.9, 0.01]} size={[0.1, 0.18, 0.1]} color="#9a948a" roughness={0.4} />
        </group>
      ))}
      <Block position={[0, FRAME_TOP + 0.2, 0.02]} size={[2.1, 0.4, 0.1]} color="#2b2a26" roughness={0.5} />
      <SignText position={[0, FRAME_TOP + 0.2, 0.09]} size={0.17} color="#f7f2e7">
        {name}
      </SignText>
    </group>
  );
}

// Papan logo Konsulara di dinding barat ujung lorong, menghadap ke +x setelah diputar.
export function BrandPlaque() {
  return (
    <group position={[-18.86, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <Block position={[0, 1.6, 0.04]} size={[3.2, 1.5, 0.08]} color="#12325a" roughness={0.6} />
      <Block position={[0, 1.6, 0.09]} size={[3.0, 1.3, 0.02]} color="#e9c36e" roughness={0.4} />
      <Block position={[0, 1.6, 0.11]} size={[2.9, 1.2, 0.02]} color="#12325a" roughness={0.6} />
      <Block position={[0, 0.02, 0.7]} size={[2.6, 0.03, 1.0]} color="#e9e0cf" roughness={1} />
      <BrandLogo position={[-0.95, 1.6, 0.13]} size={0.7} />
      <SignText position={[-0.5, 1.72, 0.13]} size={0.3} color="#f7f5f0" anchorX="left">
        Konsulara
      </SignText>
      <SignText position={[-0.5, 1.42, 0.13]} size={0.1} color="#e9c36e" bold={false} anchorX="left">
        Temukan konsultan yang tepat.
      </SignText>
    </group>
  );
}

function Mug({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.045, 0.1, 12]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.098, 0]}>
        <cylinderGeometry args={[0.042, 0.042, 0.006, 12]} />
        <meshStandardMaterial color="#4a2e1f" roughness={0.3} />
      </mesh>
      <Block position={[0.062, 0.05, 0]} size={[0.025, 0.06, 0.025]} color={color} />
    </group>
  );
}

function DeskLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.08, 0.09, 0.025, 16]} />
        <meshStandardMaterial color={DARK} roughness={0.5} />
      </mesh>
      <Block position={[0, 0.2, 0]} size={[0.024, 0.4, 0.024]} color={DARK} />
      <Block position={[0.1, 0.4, 0]} size={[0.24, 0.024, 0.024]} color={DARK} />
      <mesh position={[0.2, 0.37, 0]} rotation={[0, 0, 0.25]}>
        <cylinderGeometry args={[0.025, 0.09, 0.12, 14]} />
        <meshStandardMaterial color="#e8b04a" emissive="#e8b04a" emissiveIntensity={0.25} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Book({ position, size, color }: { position: [number, number, number]; size: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <Block position={[0, size[1] / 2, 0]} size={size} color={color} roughness={0.7} />
      <Block position={[0, size[1] / 2, size[2] / 2 + 0.002]} size={[size[0] - 0.02, size[1] - 0.02, 0.004]} color={PAPER} />
    </group>
  );
}

// Perlengkapan khusus peran di atas meja. Sumbu z lokal: positif ke arah kursi.
function RoleDeskItems({ agentId }: { agentId: AgentId }) {
  const look = AGENT_VISUALS[agentId];
  switch (agentId) {
    case "manager":
      return (
        <group>
          <Block position={[-0.45, 0.035, 0.48]} size={[0.3, 0.07, 0.05]} color={GOLD} roughness={0.3} />
          <Block position={[-0.9, 0.03, -0.1]} size={[0.3, 0.06, 0.4]} color={look.body} />
          <Block position={[-0.9, 0.075, -0.1]} size={[0.28, 0.03, 0.38]} color={PAPER} />
          <Block position={[0.95, 0.07, 0.05]} size={[0.1, 0.14, 0.1]} color="#2b2a26" />
        </group>
      );
    case "research":
      return (
        <group>
          <Book position={[-0.9, 0, -0.25]} size={[0.3, 0.06, 0.22]} color={look.body} />
          <Book position={[-0.9, 0.06, -0.25]} size={[0.28, 0.05, 0.2]} color="#a8643a" />
          <Book position={[-0.9, 0.11, -0.25]} size={[0.26, 0.05, 0.2]} color="#5f7d4a" />
          <mesh position={[-1.0, 0.2, 0.15]} castShadow>
            <sphereGeometry args={[0.09, 14, 10]} />
            <meshStandardMaterial color="#3b6a8c" roughness={0.5} />
          </mesh>
          <Block position={[-1.0, 0.07, 0.15]} size={[0.04, 0.1, 0.04]} color={GOLD} />
          <Block position={[0.95, 0.01, 0.42]} size={[0.3, 0.02, 0.2]} color="#e8e0cf" />
        </group>
      );
    case "analytics":
      return (
        <group>
          <Block position={[0.8, 0.015, 0.05]} size={[0.26, 0.02, 0.19]} color="#2b2a26" />
          <Block position={[0.8, 0.026, 0.05]} size={[0.23, 0.004, 0.16]} color="#e8f0e0" />
          {[-0.07, -0.02, 0.03, 0.08].map((x, index) => (
            <Block key={x} position={[0.8 + x, 0.034 + index * 0.006, 0.07]} size={[0.03, 0.012 + index * 0.012, 0.03]} color={look.body} />
          ))}
          <Block position={[0.98, 0.02, 0.4]} size={[0.1, 0.03, 0.16]} color="#4a4640" />
          <Block position={[0.98, 0.037, 0.4]} size={[0.08, 0.004, 0.04]} color="#a9c58f" />
        </group>
      );
    case "marketing":
      return (
        <group>
          {["#e8b04a", "#d96a4a", "#6aa8c9", "#7aa86a"].map((color, index) => (
            <Block key={color} position={[-0.9 + index * 0.07, 0.006, 0.45]} size={[0.06, 0.012, 0.2]} color={color} rotation={[0, (index - 1.5) * 0.12, 0]} />
          ))}
          <mesh position={[0.95, 0.1, -0.3]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.03, 0.2, 14]} />
            <meshStandardMaterial color={look.body} roughness={0.5} />
          </mesh>
          <Block position={[0.82, 0.07, -0.3]} size={[0.06, 0.1, 0.05]} color={DARK} />
        </group>
      );
    case "document":
      return (
        <group>
          <Block position={[-0.95, 0.03, -0.25]} size={[0.34, 0.04, 0.42]} color="#8a8478" />
          <Block position={[-0.95, 0.075, -0.25]} size={[0.3, 0.05, 0.38]} color={PAPER} />
          <Block position={[-0.95, 0.13, -0.25]} size={[0.34, 0.04, 0.42]} color="#8a8478" />
          <Block position={[-0.95, 0.175, -0.25]} size={[0.3, 0.05, 0.38]} color={PAPER} />
          <Block position={[0.95, 0.02, 0.45]} size={[0.14, 0.04, 0.05]} color="#c04a3a" />
          <Block position={[0.95, 0.045, 0.45]} size={[0.13, 0.012, 0.045]} color="#8a2a22" />
        </group>
      );
    default:
      return (
        <group>
          <Block position={[0.8, 0.012, 0.28]} size={[0.24, 0.02, 0.32]} color={WOOD} rotation={[0, 0.15, 0]} />
          <Block position={[0.8, 0.024, 0.28]} size={[0.2, 0.006, 0.28]} color={PAPER} rotation={[0, 0.15, 0]} />
          {[0.18, 0.28, 0.38].map((z) => (
            <Block key={z} position={[0.74, 0.03, z]} size={[0.03, 0.006, 0.03]} color="#5f9a5a" />
          ))}
          <mesh position={[-0.9, 0.05, 0.42]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.1, 12]} />
            <meshStandardMaterial color="#b83a3a" roughness={0.5} />
          </mesh>
          <Block position={[-0.9, 0.02, 0.42]} size={[0.12, 0.04, 0.12]} color="#b83a3a" />
        </group>
      );
  }
}

// Perlengkapan umum di atas meja: keyboard, mouse, mug, buku catatan, lampu meja, tumpukan kertas, dan tempat pensil.
export function DeskAccessories({ agentId }: { agentId: AgentId }) {
  const look = AGENT_VISUALS[agentId];
  return (
    <group position={[0, DESK_TOP_Y, LOCAL_DESK_Z]}>
      <Block position={[0.5, 0.004, 0.32]} size={[0.26, 0.008, 0.22]} color="#4a4640" />
      <Block position={[0, 0.015, 0.32]} size={[0.5, 0.03, 0.17]} color={DARK} />
      <Block position={[0, 0.032, 0.32]} size={[0.44, 0.008, 0.12]} color="#9a948a" />
      <Block position={[0.5, 0.025, 0.32]} size={[0.07, 0.035, 0.11]} color="#d9d3c7" />
      <Mug position={[-0.8, 0, 0.12]} color={look.accent} />
      <DeskLamp position={[-1.0, 0, -0.3]} />
      <Block position={[0.9, 0.05, -0.12]} size={[0.3, 0.1, 0.4]} color={PAPER} />
      <Block position={[0.9, 0.105, -0.12]} size={[0.28, 0.01, 0.38]} color="#e9dfc9" rotation={[0, 0.1, 0]} />
      <mesh position={[0.62, 0.05, -0.3]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.1, 10]} />
        <meshStandardMaterial color="#4a4640" roughness={0.6} />
      </mesh>
      {[-0.015, 0.01, 0.025].map((dx, index) => (
        <Block key={dx} position={[0.62 + dx, 0.14, -0.3]} size={[0.01, 0.1, 0.01]} color={["#d9a04a", "#c04a3a", "#3b6a8c"][index] ?? GOLD} rotation={[0.1 * (index - 1), 0, 0.1 * (index - 1)]} />
      ))}
      <Block position={[-0.45, 0.003, 0.45]} size={[0.07, 0.006, 0.07]} color="#f5d86a" rotation={[0, 0.2, 0]} />
      <Block position={[-0.36, 0.003, 0.49]} size={[0.07, 0.006, 0.07]} color="#f2a0b8" rotation={[0, -0.1, 0]} />
      <RoleDeskItems agentId={agentId} />
    </group>
  );
}

// Laci di bawah meja, karpet, jam dinding, bingkai gambar, dan tempat sampah. Semua dalam koordinat lokal ruangan.
export function RoomDecor({ agentId }: { agentId: AgentId }) {
  const look = AGENT_VISUALS[agentId];
  return (
    <group>
      <Block position={[0, 0.012, 3.3]} size={[3.8, 0.024, 2.8]} color={look.body} roughness={1} />
      <Block position={[0, 0.02, 3.3]} size={[3.4, 0.024, 2.4]} color={look.accent} roughness={1} />

      <Block position={[0.82, 0.3, LOCAL_DESK_Z]} size={[0.5, 0.55, 0.5]} color={WOOD} roughness={0.6} />
      {[0.42, 0.18].map((y) => (
        <group key={y}>
          <Block position={[0.82, y, LOCAL_DESK_Z + 0.26]} size={[0.42, 0.2, 0.02]} color="#d9ae7a" roughness={0.5} />
          <Block position={[0.82, y, LOCAL_DESK_Z + 0.285]} size={[0.14, 0.025, 0.03]} color="#7b766b" />
        </group>
      ))}

      <group position={[-2.3, 2.1, 0.13]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.05, 20]} />
          <meshStandardMaterial color={DARK} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 20]} />
          <meshStandardMaterial color={PAPER} roughness={0.4} />
        </mesh>
        <Block position={[0, 0.07, 0.045]} size={[0.02, 0.14, 0.01]} color={DARK} />
        <Block position={[0.05, 0, 0.045]} size={[0.1, 0.02, 0.01]} color={DARK} rotation={[0, 0, 0.5]} />
      </group>

      <group position={[2.3, 1.9, 0.13]}>
        <Block position={[0, 0, 0]} size={[0.8, 0.58, 0.05]} color={DARK} />
        <Block position={[0, 0, 0.03]} size={[0.7, 0.48, 0.02]} color="#d8e6ec" />
        <Block position={[-0.12, -0.1, 0.045]} size={[0.3, 0.16, 0.01]} color={look.body} />
        <Block position={[0.14, -0.08, 0.045]} size={[0.26, 0.2, 0.01]} color={look.accent} />
        <Block position={[0.2, 0.12, 0.045]} size={[0.12, 0.12, 0.01]} color="#f5d86a" />
      </group>

      <group position={[ROOM_BIN_LOCAL.x, 0, ROOM_BIN_LOCAL.z]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[ROOM_BIN_RADIUS, ROOM_BIN_RADIUS * 0.85, 0.44, 14]} />
          <meshStandardMaterial color="#6f6a60" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[ROOM_BIN_RADIUS * 0.85, ROOM_BIN_RADIUS * 0.85, 0.01, 14]} />
          <meshStandardMaterial color="#26231f" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}
