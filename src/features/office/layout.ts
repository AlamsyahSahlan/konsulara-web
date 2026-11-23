import { AGENTS, type AgentId } from "@/features/agents/definitions";
import { boxAt, type Box, type Vec2 } from "@/features/office/movement";
import type { AgentStatus } from "@/features/office/types";

// Kantor berukuran 38 x 20 unit. Pusat lantai berada di (0, 0).
// Tiga ruang agen di sisi utara, tiga di sisi selatan, lorong di tengah, dan aula di sisi timur.
export const OFFICE_HALF_X = 19;
export const OFFICE_HALF_Z = 10;
export const WALL_HEIGHT = 2.8;
export const WALL_THICKNESS = 0.2;

export const PLAYER_RADIUS = 0.35;
export const PLAYER_SPAWN: Vec2 = { x: 1.5, z: 0 };
// Pemain muncul menghadap timur (ke aula) sehingga kamera di belakangnya berada di lorong yang lapang.
export const PLAYER_SPAWN_HEADING = Math.PI / 2;
// Saat kamera lebih tinggi dari ini, dinding lorong dipendekkan (potongan denah) dan tidak lagi menghalangi kamera.
export const CUTAWAY_CAMERA_HEIGHT = 5;
export const OFFICE_BOUNDS: Box = {
  minX: -OFFICE_HALF_X + WALL_THICKNESS,
  maxX: OFFICE_HALF_X - WALL_THICKNESS,
  minZ: -OFFICE_HALF_Z + WALL_THICKNESS,
  maxZ: OFFICE_HALF_Z - WALL_THICKNESS,
};

export const AGENT_ORDER: readonly AgentId[] = AGENTS.map((agent) => agent.id);

export const CORRIDOR_HALF_Z = 3;
export const ROOM_WIDTH = 9;
export const ROOM_DEPTH = 7;
export const DOOR_HALF_WIDTH = 1;
export const HALL_MIN_X = 8;
const ROOM_ROW_START_X = -OFFICE_HALF_X;

export type RoomSide = -1 | 1;

// Ruang agen memakai koordinat lokal: x ke kanan, z dari dinding belakang (0) menuju pintu (ROOM_DEPTH).
// Ruang selatan diputar 180 derajat sehingga semua ruang bisa digambar dengan satu kerangka lokal.
export function roomToWorld(centerX: number, side: RoomSide, local: Vec2): Vec2 {
  return side === -1
    ? { x: centerX + local.x, z: -OFFICE_HALF_Z + local.z }
    : { x: centerX - local.x, z: OFFICE_HALF_Z - local.z };
}

const LOCAL_DESK: Vec2 = { x: 0, z: 2.2 };
const LOCAL_SEAT: Vec2 = { x: 0, z: 3.3 };
const LOCAL_HUB: Vec2 = { x: 0, z: 5 };
const LOCAL_GREET: Vec2 = { x: 0, z: 6.4 };
const LOCAL_DOOR: Vec2 = { x: 0, z: ROOM_DEPTH };
// Semua titik jalan-jalan terhubung lurus ke HUB tanpa melewati meja atau kursi.
const LOCAL_WANDER: readonly Vec2[] = [
  { x: -3.2, z: 3.4 },
  { x: 3.2, z: 3.6 },
  { x: -2.6, z: 5.9 },
  { x: 2.6, z: 5.9 },
  { x: -3.3, z: 4.8 },
];
export const ROOM_PROP_LOCAL: Vec2 = { x: 3.4, z: 0.4 };
export const ROOM_PLANT_LOCAL: Vec2 = { x: -3.7, z: 0.8 };
export const ROOM_PLANT_RADIUS = 0.4;
export const ROOM_BIN_LOCAL: Vec2 = { x: 1.8, z: 2.0 };
export const ROOM_BIN_RADIUS = 0.2;

export type Workstation = {
  desk: Vec2;
  seat: Vec2;
  aisle: Vec2;
};

export type Room = {
  agentId: AgentId;
  centerX: number;
  side: RoomSide;
  desk: Vec2;
  seat: Vec2;
  hub: Vec2;
  greet: Vec2;
  door: Vec2;
  wander: readonly Vec2[];
  plant: Vec2;
  bin: Vec2;
};

const ROOM_PLACEMENT: Record<AgentId, { slot: number; side: RoomSide }> = {
  manager: { slot: 0, side: 1 },
  research: { slot: 1, side: 1 },
  analytics: { slot: 2, side: 1 },
  marketing: { slot: 0, side: -1 },
  document: { slot: 1, side: -1 },
  review: { slot: 2, side: -1 },
};

function buildRoom(agentId: AgentId): Room {
  const { slot, side } = ROOM_PLACEMENT[agentId];
  const centerX = ROOM_ROW_START_X + ROOM_WIDTH * slot + ROOM_WIDTH / 2;
  const world = (local: Vec2) => roomToWorld(centerX, side, local);
  return {
    agentId,
    centerX,
    side,
    desk: world(LOCAL_DESK),
    seat: world(LOCAL_SEAT),
    hub: world(LOCAL_HUB),
    greet: world(LOCAL_GREET),
    door: world(LOCAL_DOOR),
    wander: LOCAL_WANDER.map(world),
    plant: world(ROOM_PLANT_LOCAL),
    bin: world(ROOM_BIN_LOCAL),
  };
}

export const ROOMS = Object.fromEntries(AGENT_ORDER.map((id) => [id, buildRoom(id)])) as Record<AgentId, Room>;

export const WORKSTATIONS = Object.fromEntries(
  AGENT_ORDER.map((id) => [id, { desk: ROOMS[id].desk, seat: ROOMS[id].seat, aisle: ROOMS[id].hub }]),
) as Record<AgentId, Workstation>;

export const DESK_HALF: Vec2 = { x: 1.2, z: 0.6 };
export const CHAIR_HALF = 0.35;

// Aula di timur lorong berisi meja rapat dan sofa sebagai dekorasi. Agen tidak duduk di sini: semua agen tetap di ruangannya.
export const MEETING_TABLE_CENTER: Vec2 = { x: 13.5, z: -5.5 };
export const MEETING_TABLE_HALF: Vec2 = { x: 1.6, z: 0.7 };
const MEETING_SEAT_XS = [12.2, 13.5, 14.8] as const;

// Kursi rapat: tiga di sisi selatan meja dan tiga di sisi utara.
export const MEETING_SEATS: readonly Vec2[] = [
  ...MEETING_SEAT_XS.map((x) => ({ x, z: -3.9 })),
  ...MEETING_SEAT_XS.map((x) => ({ x, z: -7.1 })),
];

export const SOFA_CENTER: Vec2 = { x: 11.2, z: 7.4 };
export const SOFA_HALF: Vec2 = { x: 1.4, z: 0.5 };
export const COFFEE_TABLE_CENTER: Vec2 = { x: 11.2, z: 5.5 };
export const COFFEE_TABLE_HALF: Vec2 = { x: 0.7, z: 0.35 };
export const BOOKCASE_CENTER: Vec2 = { x: 10.5, z: 9.65 };
export const BOOKCASE_HALF: Vec2 = { x: 0.9, z: 0.2 };
export const HALL_PLANT_CENTER: Vec2 = { x: 17.9, z: 6.6 };

// Pintu utama gedung berada di dinding selatan, di sisi aula, menghadap ke jalan.
export const ENTRANCE_X = 14.5;
export const ENTRANCE_HALF_WIDTH = 1.4;
export const ENTRANCE_PLANTS: readonly Vec2[] = [
  { x: 12.3, z: 9.2 },
  { x: 16.7, z: 9.2 },
];

// Tanaman di lorong: dua di ujung barat dan dua di bukaan menuju aula.
export const CORRIDOR_PLANTS: readonly Vec2[] = [
  { x: -17.9, z: -2.1 },
  { x: -17.9, z: 2.1 },
  { x: 6.8, z: -2.3 },
  { x: 6.8, z: 2.3 },
];

export const TASK_BOARD_CENTER: Vec2 = { x: 13.5, z: -9.85 };
export const TASK_BOARD_HALF: Vec2 = { x: 2, z: 0.05 };

// Properti lantai per peran. Footprint ini dipakai juga untuk deteksi tabrakan pemain dan rute agen.
const FLOOR_PROP_HALF: Partial<Record<AgentId, Vec2>> = {
  research: { x: 0.6, z: 0.2 },
  analytics: { x: 0.7, z: 0.25 },
  document: { x: 0.45, z: 0.25 },
};
export const STATION_FLOOR_PROPS: readonly { agentId: AgentId; center: Vec2; half: Vec2 }[] = AGENT_ORDER.flatMap((agentId) => {
  const half = FLOOR_PROP_HALF[agentId];
  if (!half) {
    return [];
  }
  const room = ROOMS[agentId];
  return [{ agentId, center: roomToWorld(room.centerX, room.side, ROOM_PROP_LOCAL), half }];
});

// "desk": duduk di kursi mejanya. "room": berdiri dan berjalan-jalan di ruangannya.
export type AgentLocation = "desk" | "room";

// Agen yang punya tugas (termasuk berkolaborasi) duduk di mejanya, agen siaga berjalan-jalan di ruangannya.
export function locationForStatus(status: AgentStatus): AgentLocation {
  return status === "idle" ? "room" : "desk";
}

export function spotFor(agentId: AgentId, location: AgentLocation): Vec2 {
  return location === "desk" ? ROOMS[agentId].seat : ROOMS[agentId].hub;
}

// Sudut rotasi Y agar avatar menghadap mejanya atau pintu ruangannya.
export function facingFor(agentId: AgentId, location: AgentLocation): number {
  const spot = spotFor(agentId, location);
  const room = ROOMS[agentId];
  const target = location === "desk" ? room.desk : room.door;
  return Math.atan2(target.x - spot.x, target.z - spot.z);
}

// Rute antar lokasi. Di dalam ruangan agen selalu berada di jari-jari yang terhubung lurus ke HUB,
// jadi berjalan ke HUB aman dari titik mana pun.
export function routeBetween(agentId: AgentId, from: AgentLocation, to: AgentLocation): Vec2[] {
  if (from === to) {
    return [];
  }
  const room = ROOMS[agentId];
  return to === "desk" ? [room.hub, room.seat] : [room.hub];
}

// Tempat duduk yang bisa dipakai pemain dengan tombol E: kursi meja agen, kursi rapat, dan sofa.
export type SeatKind = "desk" | "meeting" | "sofa";

export type Seat = {
  id: string;
  kind: SeatKind;
  // Posisi pinggul pemain saat duduk, dan arah hadap (sudut rotasi Y).
  position: Vec2;
  heading: number;
  // Titik berdiri yang bebas tabrakan saat pemain bangun dari kursi.
  exit: Vec2;
};

export const SEAT_INTERACT_RADIUS = 1.4;
const CHAIR_EXIT_DISTANCE = 0.9;
const SOFA_EXIT_DISTANCE = 1.0;

// Titik berdiri di belakang kursi (berlawanan arah hadap) atau di depannya bila jaraknya negatif.
function exitFrom(position: Vec2, heading: number, behind: number): Vec2 {
  return { x: position.x - Math.sin(heading) * behind, z: position.z - Math.cos(heading) * behind };
}

function chairSeat(id: string, kind: SeatKind, position: Vec2, lookAt: Vec2): Seat {
  const heading = Math.atan2(lookAt.x - position.x, lookAt.z - position.z);
  return { id, kind, position, heading, exit: exitFrom(position, heading, CHAIR_EXIT_DISTANCE) };
}

const SOFA_SEAT_OFFSETS = [-0.6, 0.6] as const;

export const SEATS: readonly Seat[] = [
  ...AGENT_ORDER.map((agentId) => chairSeat(`desk-${agentId}`, "desk", ROOMS[agentId].seat, ROOMS[agentId].desk)),
  ...MEETING_SEATS.map((seat, index) => chairSeat(`meeting-${index}`, "meeting", seat, MEETING_TABLE_CENTER)),
  ...SOFA_SEAT_OFFSETS.map((dx, index): Seat => {
    const position = { x: SOFA_CENTER.x + dx, z: SOFA_CENTER.z - 0.02 };
    return { id: `sofa-${index}`, kind: "sofa", position, heading: Math.PI, exit: exitFrom(position, Math.PI, -SOFA_EXIT_DISTANCE) };
  }),
];

export const SEAT_BY_ID: ReadonlyMap<string, Seat> = new Map(SEATS.map((seat) => [seat.id, seat]));

const WALL_HALF = 0.1;

// Segmen dinding lorong di setiap sisi. Celah pintu selebar 2 unit berada di tengah setiap ruang.
export function corridorWallSegments(): { minX: number; maxX: number }[] {
  const segments: { minX: number; maxX: number }[] = [];
  let cursor = -OFFICE_HALF_X;
  for (let slot = 0; slot < 3; slot += 1) {
    const centerX = ROOM_ROW_START_X + ROOM_WIDTH * slot + ROOM_WIDTH / 2;
    segments.push({ minX: cursor, maxX: centerX - DOOR_HALF_WIDTH });
    cursor = centerX + DOOR_HALF_WIDTH;
  }
  segments.push({ minX: cursor, maxX: HALL_MIN_X });
  return segments;
}

// Garis pembatas antar ruang agen dan pembatas aula. Membentang dari lorong ke dinding luar di setiap sisi.
export const ROOM_DIVIDER_XS: readonly number[] = [
  ROOM_ROW_START_X + ROOM_WIDTH,
  ROOM_ROW_START_X + ROOM_WIDTH * 2,
  HALL_MIN_X,
];

export function wallObstacles(): Box[] {
  const boxes: Box[] = [];
  for (const side of [-1, 1] as const) {
    const near = side * CORRIDOR_HALF_Z;
    const far = side * OFFICE_HALF_Z;
    for (const x of ROOM_DIVIDER_XS) {
      boxes.push({ minX: x - WALL_HALF, maxX: x + WALL_HALF, minZ: Math.min(near, far), maxZ: Math.max(near, far) });
    }
    for (const segment of corridorWallSegments()) {
      boxes.push({ minX: segment.minX, maxX: segment.maxX, minZ: near - WALL_HALF, maxZ: near + WALL_HALF });
    }
  }
  return boxes;
}

export function furnitureObstacles(): Box[] {
  const desks = AGENT_ORDER.map((id) => boxAt(ROOMS[id].desk, DESK_HALF.x, DESK_HALF.z));
  const plants = AGENT_ORDER.map((id) => boxAt(ROOMS[id].plant, ROOM_PLANT_RADIUS, ROOM_PLANT_RADIUS));
  const bins = AGENT_ORDER.map((id) => boxAt(ROOMS[id].bin, ROOM_BIN_RADIUS, ROOM_BIN_RADIUS));
  const table = boxAt(MEETING_TABLE_CENTER, MEETING_TABLE_HALF.x, MEETING_TABLE_HALF.z);
  const sofa = boxAt(SOFA_CENTER, SOFA_HALF.x, SOFA_HALF.z);
  const coffeeTable = boxAt(COFFEE_TABLE_CENTER, COFFEE_TABLE_HALF.x, COFFEE_TABLE_HALF.z);
  const bookcase = boxAt(BOOKCASE_CENTER, BOOKCASE_HALF.x, BOOKCASE_HALF.z);
  const hallPlant = boxAt(HALL_PLANT_CENTER, 0.4, 0.4);
  const corridorPlants = [...CORRIDOR_PLANTS, ...ENTRANCE_PLANTS].map((plant) => boxAt(plant, 0.4, 0.4));
  const props = STATION_FLOOR_PROPS.map((prop) => boxAt(prop.center, prop.half.x, prop.half.z));
  return [...desks, ...plants, ...bins, table, sofa, coffeeTable, bookcase, hallPlant, ...corridorPlants, ...props];
}

export function chairObstacles(): Box[] {
  const desks = AGENT_ORDER.map((id) => boxAt(ROOMS[id].seat, CHAIR_HALF, CHAIR_HALF));
  const meeting = MEETING_SEATS.map((seat) => boxAt(seat, CHAIR_HALF, CHAIR_HALF));
  return [...desks, ...meeting];
}

// Semua rintangan yang dipakai pemain untuk deteksi tabrakan.
export function playerObstacles(): Box[] {
  return [...furnitureObstacles(), ...chairObstacles(), ...wallObstacles()];
}

// Dinding yang menghalangi kamera orang ketiga: dinding dalam dan dinding luar gedung (dengan celah pintu utama).
export function cameraBlockers(): Box[] {
  const outer = OFFICE_HALF_X + WALL_HALF;
  const outerZ = OFFICE_HALF_Z + WALL_HALF;
  const doorLeft = ENTRANCE_X - ENTRANCE_HALF_WIDTH;
  const doorRight = ENTRANCE_X + ENTRANCE_HALF_WIDTH;
  return [
    ...wallObstacles(),
    { minX: -outer, maxX: outer, minZ: -outerZ, maxZ: -OFFICE_HALF_Z + WALL_HALF },
    { minX: -outer, maxX: doorLeft, minZ: OFFICE_HALF_Z - WALL_HALF, maxZ: outerZ },
    { minX: doorRight, maxX: outer, minZ: OFFICE_HALF_Z - WALL_HALF, maxZ: outerZ },
    { minX: -outer, maxX: -OFFICE_HALF_X + WALL_HALF, minZ: -outerZ, maxZ: outerZ },
    { minX: OFFICE_HALF_X - WALL_HALF, maxX: outer, minZ: -outerZ, maxZ: outerZ },
  ];
}
