import type { ReactNode } from "react";

import type { AgentId } from "@/features/agents/definitions";
import { AGENT_VISUALS } from "@/features/office/agent-visuals";
import { ROOM_PROP_LOCAL } from "@/features/office/layout";
import { Block } from "@/features/office/scene/block";

// Semua properti memakai koordinat lokal ruangan: permukaan dinding belakang berada di z = 0.1 dan ruangan terbuka ke arah +z.
const BOARD_DEPTH = 0.1;
const BOARD_CENTER_Z = 0.15;
const BOARD_FRONT_Z = 0.21;
const WOOD_DARK_COLOR = "#c99a66";
const BOARD_COLOR = "#f7f2e7";
const INK_COLOR = "#3a3631";
const MUTED_COLOR = "#6b655a";
const NOTE_DEPTH = 0.03;

// Papan koordinator: rencana tim di dinding belakang.
function ManagerWhiteboard() {
  const accent = AGENT_VISUALS.manager;
  return (
    <group>
      <Block position={[0, 1.7, BOARD_CENTER_Z]} size={[2.6, 1.2, BOARD_DEPTH]} color={BOARD_COLOR} roughness={0.3} />
      <Block position={[0, 1.15, BOARD_FRONT_Z]} size={[2.4, 0.05, NOTE_DEPTH]} color={accent.body} />
      <Block position={[-0.6, 1.6, BOARD_FRONT_Z]} size={[0.5, 0.12, NOTE_DEPTH]} color={accent.body} />
      <Block position={[0.3, 1.85, BOARD_FRONT_Z]} size={[0.7, 0.12, NOTE_DEPTH]} color={accent.accent} />
    </group>
  );
}

// Rak buku peneliti di lantai, menghadap meja.
function ResearchShelf() {
  const frontZ = ROOM_PROP_LOCAL.z + 0.2;
  const colors = [AGENT_VISUALS.research.body, AGENT_VISUALS.research.accent, "#3b6a8c"];
  return (
    <group>
      <Block position={[ROOM_PROP_LOCAL.x, 0.85, ROOM_PROP_LOCAL.z]} size={[1.2, 1.7, 0.4]} color={WOOD_DARK_COLOR} roughness={0.6} />
      {[0.45, 0.95, 1.35].map((y, row) =>
        colors.map((color, index) => (
          <Block
            key={`${row}-${index}`}
            position={[ROOM_PROP_LOCAL.x - 0.36 + index * 0.36, y, frontZ + 0.01]}
            size={[0.3, 0.3, 0.02]}
            color={color}
          />
        )),
      )}
    </group>
  );
}

// Grafik batang sederhana untuk analitik data.
function AnalyticsChart() {
  const bars = [
    { x: -0.5, height: 0.4, color: AGENT_VISUALS.analytics.body },
    { x: -0.17, height: 0.7, color: AGENT_VISUALS.analytics.accent },
    { x: 0.17, height: 0.5, color: AGENT_VISUALS.analytics.body },
    { x: 0.5, height: 0.9, color: AGENT_VISUALS.analytics.accent },
  ];
  const baseHeight = 0.06;
  return (
    <group>
      <Block position={[ROOM_PROP_LOCAL.x, baseHeight / 2, ROOM_PROP_LOCAL.z]} size={[1.4, baseHeight, 0.5]} color={WOOD_DARK_COLOR} />
      {bars.map((bar) => (
        <Block
          key={bar.x}
          position={[ROOM_PROP_LOCAL.x + bar.x, baseHeight + bar.height / 2, ROOM_PROP_LOCAL.z]}
          size={[0.2, bar.height, 0.3]}
          color={bar.color}
          roughness={0.5}
        />
      ))}
    </group>
  );
}

// Papan tempel pemasaran di dinding belakang dengan catatan berwarna.
function MarketingPinboard() {
  const accent = AGENT_VISUALS.marketing;
  return (
    <group>
      <Block position={[0, 1.7, BOARD_CENTER_Z]} size={[2.2, 1.2, BOARD_DEPTH]} color="#fcd9a8" roughness={0.9} />
      <Block position={[-0.6, 1.9, BOARD_FRONT_Z]} size={[0.4, 0.3, NOTE_DEPTH]} color={accent.body} />
      <Block position={[0.3, 1.5, BOARD_FRONT_Z]} size={[0.5, 0.3, NOTE_DEPTH]} color={accent.accent} />
      <Block position={[0.1, 1.2, BOARD_FRONT_Z]} size={[0.4, 0.25, NOTE_DEPTH]} color="#fef3c7" />
    </group>
  );
}

// Lemari arsip rendah di lantai. Tingginya dijaga agar tetap rendah dan tidak menutupi pandangan.
function DocumentCabinet() {
  const frontZ = ROOM_PROP_LOCAL.z + 0.25;
  return (
    <group>
      <Block position={[ROOM_PROP_LOCAL.x, 0.35, ROOM_PROP_LOCAL.z]} size={[0.9, 0.7, 0.5]} color="#8a8478" roughness={0.5} />
      <Block position={[ROOM_PROP_LOCAL.x, 0.55, frontZ + 0.01]} size={[0.8, 0.02, 0.02]} color={MUTED_COLOR} />
      <Block position={[ROOM_PROP_LOCAL.x, 0.2, frontZ + 0.01]} size={[0.8, 0.02, 0.02]} color={MUTED_COLOR} />
    </group>
  );
}

// Checklist review di dinding belakang.
function ReviewChecklist() {
  const accent = AGENT_VISUALS.review;
  return (
    <group>
      <Block position={[0, 1.7, BOARD_CENTER_Z]} size={[1.2, 1.2, BOARD_DEPTH]} color={BOARD_COLOR} roughness={0.3} />
      <Block position={[0, 2.0, BOARD_FRONT_Z]} size={[1.0, 0.12, NOTE_DEPTH]} color={accent.body} />
      {[1.75, 1.55, 1.35].map((y) => (
        <Block key={y} position={[0, y, BOARD_FRONT_Z]} size={[0.8, 0.05, NOTE_DEPTH]} color={INK_COLOR} />
      ))}
    </group>
  );
}

const ROLE_PROPS: Record<AgentId, () => ReactNode> = {
  manager: ManagerWhiteboard,
  research: ResearchShelf,
  analytics: AnalyticsChart,
  marketing: MarketingPinboard,
  document: DocumentCabinet,
  review: ReviewChecklist,
};

type StationPropsProps = {
  agentId: AgentId;
};

// Properti peran per ruang. Nama dan peran agent sudah ditampilkan di label kepala avatar.
export function StationProps({ agentId }: StationPropsProps) {
  const RoleProp = ROLE_PROPS[agentId];
  return <RoleProp />;
}
