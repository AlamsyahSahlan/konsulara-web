import type { AgentId } from "@/features/agents/definitions";
import {
  AGENT_ORDER,
  CORRIDOR_HALF_Z,
  OFFICE_BOUNDS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  PLAYER_SPAWN_HEADING,
  ROOMS,
  ROOM_WIDTH,
  SEATS,
  SEAT_BY_ID,
  SEAT_INTERACT_RADIUS,
  facingFor,
  locationForStatus,
  routeBetween,
  spotFor,
  type AgentLocation,
  type Seat,
} from "@/features/office/layout";
import { clampToBounds, distance, followRoute, moveWithCollision, type Box, type Vec2 } from "@/features/office/movement";
import type { AgentStatus } from "@/features/office/types";

export type MoveAction = "forward" | "back" | "left" | "right";

// "transit": perpindahan antar lokasi yang tidak boleh dipotong. "free": jalan-jalan atau menyapa di dalam ruangan.
export type RouteKind = "transit" | "free";

export type AgentRuntime = {
  position: Vec2;
  heading: number;
  location: AgentLocation;
  route: readonly Vec2[];
  routeKind: RouteKind;
  walking: boolean;
  // Agen siaga mengangkat satu tangan dan menghadap pemain yang lewat di depan ruangannya.
  greeting: boolean;
  // Agen siaga sedang menuju atau duduk santai di kursinya sendiri.
  sitting: boolean;
  restSec: number;
  wanderIndex: number;
  rng: number;
};

export type PlayerRuntime = {
  position: Vec2;
  heading: number;
  goal: Vec2 | null;
  stuckSec: number;
  // Kursi yang sedang diduduki (lihat SEATS), atau null bila berdiri.
  seatId: string | null;
  walking: boolean;
};

export type SceneRuntime = {
  moves: Set<MoveAction>;
  cameraForward: Vec2;
  player: PlayerRuntime;
  agents: Record<AgentId, AgentRuntime>;
  // Lokasi yang diminta oleh status terbaru. Diperbarui dari luar frame loop.
  desired: Record<AgentId, AgentLocation>;
  // Hanya satu agen pada satu waktu yang boleh menyapa pemain.
  greeter: AgentId | null;
  // Kamera sangat dekat dengan pemain (mode pandangan orang pertama), sehingga avatar pemain disembunyikan.
  firstPerson: boolean;
};

export const PLAYER_WALK_SPEED = 3.2;
export const AGENT_WALK_SPEED = 2.2;
// Agen mulai menyapa saat pemain berdiri di keset depan pintunya atau masuk ke ruangannya, dan berhenti
// setelah pemain menjauh dari area itu (area berhenti sedikit lebih lebar agar tidak berkedip).
export const GREET_ENTER_MARGIN = 0;
export const GREET_LEAVE_MARGIN = 0.8;
const DOORMAT_HALF_WIDTH = 1.1;
const DOORMAT_DEPTH = 1.3;
const OFFICE_BOUNDS_DEPTH = 10;
const REST_MIN_SEC = 0.3;
const REST_RANGE_SEC = 0.9;
// Sesekali agen siaga duduk sebentar di kursinya sebelum berjalan lagi.
const SIT_CHANCE = 0.3;
const SIT_MIN_SEC = 3;
const SIT_RANGE_SEC = 3;
const ON_SEGMENT_TOLERANCE = 0.05;
// Agen yang berdiri atau duduk sedekat ini dari kursi dianggap sedang memakainya.
const SEAT_OCCUPIED_DISTANCE = 0.6;
const GOAL_REACHED_DISTANCE = 0.12;
const GOAL_STUCK_SEC = 0.6;
const TURN_RATE = 8;

export function moveActionFromKey(code: string): MoveAction | null {
  switch (code) {
    case "KeyW":
    case "ArrowUp":
      return "forward";
    case "KeyS":
    case "ArrowDown":
      return "back";
    case "KeyA":
    case "ArrowLeft":
      return "left";
    case "KeyD":
    case "ArrowRight":
      return "right";
    default:
      return null;
  }
}

// Arah input relatif terhadap kamera. Dengan kamera menghadap -z, tombol kanan menghasilkan +x.
export function inputDirection(moves: ReadonlySet<MoveAction>, cameraForward: Vec2): Vec2 {
  const length = Math.hypot(cameraForward.x, cameraForward.z) || 1;
  const fx = cameraForward.x / length;
  const fz = cameraForward.z / length;
  const rx = -fz;
  const rz = fx;

  let x = 0;
  let z = 0;
  if (moves.has("forward")) {
    x += fx;
    z += fz;
  }
  if (moves.has("back")) {
    x -= fx;
    z -= fz;
  }
  if (moves.has("right")) {
    x += rx;
    z += rz;
  }
  if (moves.has("left")) {
    x -= rx;
    z -= rz;
  }

  const magnitude = Math.hypot(x, z);
  if (magnitude === 0) {
    return { x: 0, z: 0 };
  }
  return { x: x / magnitude, z: z / magnitude };
}

// Sudut berputar secara bertahap dengan jalur terpendek, agar avatar tidak berputar mendadak.
function turnToward(current: number, target: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * Math.min(1, dt * TURN_RATE);
}

function headingTo(from: Vec2, to: Vec2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function setPlayerGoal(player: PlayerRuntime, goal: Vec2): PlayerRuntime {
  return { ...player, goal: clampToBounds(goal, OFFICE_BOUNDS, PLAYER_RADIUS), stuckSec: 0 };
}

export function advancePlayer(
  player: PlayerRuntime,
  moves: ReadonlySet<MoveAction>,
  cameraForward: Vec2,
  dt: number,
  obstacles: readonly Box[],
): PlayerRuntime {
  const dir = inputDirection(moves, cameraForward);
  if (dir.x !== 0 || dir.z !== 0) {
    const step = { x: dir.x * PLAYER_WALK_SPEED * dt, z: dir.z * PLAYER_WALK_SPEED * dt };
    const position = moveWithCollision(player.position, step, PLAYER_RADIUS, obstacles, OFFICE_BOUNDS);
    return {
      position,
      goal: null,
      stuckSec: 0,
      seatId: player.seatId,
      walking: distance(position, player.position) > 1e-4,
      heading: turnToward(player.heading, Math.atan2(dir.x, dir.z), dt),
    };
  }

  if (!player.goal) {
    return player.walking || player.stuckSec > 0 ? { ...player, walking: false, stuckSec: 0 } : player;
  }

  const goal = player.goal;
  const remaining = distance(player.position, goal);
  if (remaining <= GOAL_REACHED_DISTANCE) {
    return { ...player, goal: null, walking: false, stuckSec: 0 };
  }

  const stepLength = Math.min(PLAYER_WALK_SPEED * dt, remaining);
  const unitX = (goal.x - player.position.x) / remaining;
  const unitZ = (goal.z - player.position.z) / remaining;
  const position = moveWithCollision(
    player.position,
    { x: unitX * stepLength, z: unitZ * stepLength },
    PLAYER_RADIUS,
    obstacles,
    OFFICE_BOUNDS,
  );

  // Tujuan dibatalkan bila pemain tidak bergerak selama beberapa saat, misalnya terhalang furnitur.
  const progressed = distance(player.position, position);
  const stuckSec = progressed < stepLength * 0.25 ? player.stuckSec + dt : 0;
  if (stuckSec >= GOAL_STUCK_SEC) {
    return { ...player, position, goal: null, walking: false, stuckSec: 0 };
  }

  return {
    ...player,
    position,
    stuckSec,
    walking: true,
    heading: turnToward(player.heading, Math.atan2(unitX, unitZ), dt),
  };
}

function createAgentRuntime(agentId: AgentId, status: AgentStatus): AgentRuntime {
  const location = locationForStatus(status);
  const index = AGENT_ORDER.indexOf(agentId);
  const room = ROOMS[agentId];
  // Agen siaga mulai di titik jalan-jalan berbeda agar tidak bergerak serempak.
  const wanderIndex = index % room.wander.length;
  const position = location === "room" ? (room.wander[wanderIndex] ?? room.hub) : spotFor(agentId, location);
  return {
    position,
    heading: facingFor(agentId, location),
    location,
    route: [],
    routeKind: "transit",
    walking: false,
    greeting: false,
    sitting: false,
    restSec: 0.2 + index * 0.15,
    wanderIndex,
    rng: (index + 1) * 7919,
  };
}

export function createSceneRuntime(statuses: Record<AgentId, AgentStatus>): SceneRuntime {
  const agents = {} as Record<AgentId, AgentRuntime>;
  const desired = {} as Record<AgentId, AgentLocation>;
  for (const agentId of AGENT_ORDER) {
    agents[agentId] = createAgentRuntime(agentId, statuses[agentId]);
    desired[agentId] = locationForStatus(statuses[agentId]);
  }
  return {
    moves: new Set<MoveAction>(),
    cameraForward: { x: 0, z: -1 },
    player: {
      position: PLAYER_SPAWN,
      heading: PLAYER_SPAWN_HEADING,
      goal: null,
      stuckSec: 0,
      seatId: null,
      walking: false,
    },
    agents,
    desired,
    greeter: null,
    firstPerson: false,
  };
}

// Arah pandang kamera dipakai untuk menerjemahkan tombol WASD ke arah relatif kamera.
export function setCameraForward(runtime: SceneRuntime, forward: Vec2): void {
  runtime.cameraForward = forward;
}

// Dipanggil kamera: pada pandangan orang pertama avatar pemain disembunyikan.
export function setFirstPerson(runtime: SceneRuntime, firstPerson: boolean): void {
  runtime.firstPerson = firstPerson;
}

export function setMove(runtime: SceneRuntime, action: MoveAction, pressed: boolean): void {
  if (pressed) {
    runtime.moves.add(action);
  } else {
    runtime.moves.delete(action);
  }
}

export function clearMoves(runtime: SceneRuntime): void {
  runtime.moves.clear();
}

export function requestPlayerGoal(runtime: SceneRuntime, goal: Vec2): void {
  standUp(runtime);
  runtime.player = setPlayerGoal(runtime.player, goal);
}

// Pemain yang sedang duduk tidak bergerak sampai berdiri (tombol E, tombol arah, atau klik lantai).
export function stepPlayer(runtime: SceneRuntime, dt: number, obstacles: readonly Box[]): void {
  if (runtime.player.seatId !== null) {
    if (runtime.moves.size === 0) {
      return;
    }
    standUp(runtime);
  }
  runtime.player = advancePlayer(runtime.player, runtime.moves, runtime.cameraForward, dt, obstacles);
}

function seatOccupiedByAgent(runtime: SceneRuntime, seat: Seat): boolean {
  return AGENT_ORDER.some((agentId) => {
    const agent = runtime.agents[agentId];
    return !agent.walking && distance(agent.position, seat.position) < SEAT_OCCUPIED_DISTANCE;
  });
}

// Kursi kosong terdekat dalam jangkauan pemain, atau null bila tidak ada.
export function nearestFreeSeat(runtime: SceneRuntime): Seat | null {
  let nearest: Seat | null = null;
  let nearestDistance = SEAT_INTERACT_RADIUS;
  for (const seat of SEATS) {
    const d = distance(runtime.player.position, seat.position);
    if (d <= nearestDistance && !seatOccupiedByAgent(runtime, seat)) {
      nearestDistance = d;
      nearest = seat;
    }
  }
  return nearest;
}

export function standUp(runtime: SceneRuntime): boolean {
  const seat = runtime.player.seatId === null ? undefined : SEAT_BY_ID.get(runtime.player.seatId);
  if (runtime.player.seatId === null) {
    return false;
  }
  runtime.player = {
    ...runtime.player,
    position: seat ? seat.exit : runtime.player.position,
    seatId: null,
    goal: null,
    walking: false,
    stuckSec: 0,
  };
  return true;
}

// Tombol E: bangun bila sedang duduk, atau duduk di kursi kosong terdekat. Mengembalikan false bila tidak ada yang dilakukan.
export function toggleSeat(runtime: SceneRuntime): boolean {
  if (standUp(runtime)) {
    return true;
  }
  const seat = nearestFreeSeat(runtime);
  if (!seat) {
    return false;
  }
  runtime.player = {
    ...runtime.player,
    position: seat.position,
    heading: seat.heading,
    seatId: seat.id,
    goal: null,
    walking: false,
    stuckSec: 0,
  };
  return true;
}

export function stepAgent(runtime: SceneRuntime, agentId: AgentId, dt: number): void {
  runtime.greeter = chooseGreeter(runtime);
  runtime.agents[agentId] = advanceAgent(
    agentId,
    runtime.agents[agentId],
    runtime.desired[agentId],
    dt,
    runtime.player.position,
    runtime.greeter,
  );
}

// Memilih satu agen siaga yang menyapa: penyapa saat ini dipertahankan sampai pemain menjauh,
// lalu yang berikutnya adalah agen siaga dengan pintu terdekat dari pemain.
export function chooseGreeter(runtime: SceneRuntime): AgentId | null {
  const player = runtime.player.position;
  const eligible = (agentId: AgentId) =>
    runtime.desired[agentId] === "room" && runtime.agents[agentId].location === "room";

  const current = runtime.greeter;
  if (current && eligible(current) && playerInGreetZone(current, player, GREET_LEAVE_MARGIN)) {
    return current;
  }

  let best: AgentId | null = null;
  let bestDistance = Infinity;
  for (const agentId of AGENT_ORDER) {
    if (!eligible(agentId) || !playerInGreetZone(agentId, player, GREET_ENTER_MARGIN)) {
      continue;
    }
    const d = distance(player, ROOMS[agentId].door);
    if (d < bestDistance) {
      bestDistance = d;
      best = agentId;
    }
  }
  return best;
}

// Dipanggil saat status berubah. Runtime diubah di tempat agar frame loop tidak membuat ulang objek scene.
export function applyStatuses(runtime: SceneRuntime, statuses: Record<AgentId, AgentStatus>): void {
  for (const agentId of AGENT_ORDER) {
    runtime.desired[agentId] = locationForStatus(statuses[agentId]);
  }
}

// Pemain dianggap "di depan pintu" bila berdiri di keset di lorong tepat depan pintu ruangan agen, atau sudah
// masuk ke dalam ruangan itu sendiri. Berjalan lewat di tengah lorong atau di depan ruangan lain tidak dihitung.
// `margin` memperlebar area keset agar agen tidak langsung berhenti menyapa saat pemain bergeser sedikit.
export function playerInGreetZone(agentId: AgentId, player: Vec2, margin: number): boolean {
  const room = ROOMS[agentId];
  const depth = player.z * room.side;
  if (depth < CORRIDOR_HALF_Z - (DOORMAT_DEPTH + margin) || depth > OFFICE_BOUNDS_DEPTH) {
    return false;
  }
  const halfWidth = depth > CORRIDOR_HALF_Z ? ROOM_WIDTH / 2 : DOORMAT_HALF_WIDTH + margin;
  return Math.abs(player.x - room.centerX) <= halfWidth;
}

function onSegment(point: Vec2, from: Vec2, to: Vec2): boolean {
  return distance(from, point) + distance(point, to) - distance(from, to) < ON_SEGMENT_TOLERANCE;
}

// Generator acak sederhana yang deterministik per agen sehingga perilaku mudah diuji.
function nextRandom(seed: number): { seed: number; value: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { seed: next, value: next / 2 ** 32 };
}

// Memilih kegiatan berikutnya di ruangan: biasanya berjalan ke titik lain, sesekali duduk sebentar di kursinya.
// Rute selalu lewat HUB agar tidak menembus meja atau kursi.
function startWander(agentId: AgentId, agent: AgentRuntime, allowSit = true): AgentRuntime {
  const room = ROOMS[agentId];
  const pickRoll = nextRandom(agent.rng);
  const restRoll = nextRandom(pickRoll.seed);
  const sitRoll = nextRandom(restRoll.seed);
  if (allowSit && sitRoll.value < SIT_CHANCE) {
    return {
      ...agent,
      route: [room.hub, room.seat],
      routeKind: "free",
      sitting: true,
      restSec: SIT_MIN_SEC + restRoll.value * SIT_RANGE_SEC,
      rng: sitRoll.seed,
    };
  }
  let index = Math.floor(pickRoll.value * room.wander.length);
  if (index === agent.wanderIndex) {
    index = (index + 1) % room.wander.length;
  }
  const target = room.wander[index] ?? room.hub;
  return {
    ...agent,
    route: [room.hub, target],
    routeKind: "free",
    sitting: false,
    wanderIndex: index,
    restSec: REST_MIN_SEC + restRoll.value * REST_RANGE_SEC,
    rng: sitRoll.seed,
  };
}

// Perilaku agen siaga di ruangannya: berjalan-jalan terus dengan jeda singkat, sesekali duduk sebentar
// di kursinya, lalu menyapa saat pemain lewat di depan pintu.
// `playerNear` bernilai true hanya untuk agen yang terpilih menyapa pemain saat ini.
function advanceRoomBehavior(agentId: AgentId, agent: AgentRuntime, dt: number, playerNear: boolean): AgentRuntime {
  if (agent.routeKind === "transit" && agent.route.length > 0) {
    return agent;
  }
  const room = ROOMS[agentId];

  if (playerNear && !agent.greeting) {
    const alreadyOnGreetPath = onSegment(agent.position, room.hub, room.greet);
    return {
      ...agent,
      greeting: true,
      sitting: false,
      route: alreadyOnGreetPath ? [room.greet] : [room.hub, room.greet],
      routeKind: "free",
    };
  }
  if (!playerNear && agent.greeting) {
    return startWander(agentId, { ...agent, greeting: false }, false);
  }
  if (agent.greeting || agent.route.length > 0) {
    return agent;
  }
  if (agent.restSec > 0) {
    return { ...agent, restSec: agent.restSec - dt };
  }
  // Selesai duduk: bangun dan jalan lagi, tanpa langsung duduk kembali.
  return startWander(agentId, agent, !agent.sitting);
}

// Agen menunggu perpindahan antar lokasi selesai sebelum dialihkan. Jalan-jalan di ruangan boleh dipotong
// kapan saja karena agen selalu berada di jari-jari yang terhubung ke HUB.
// `greeter` adalah agen yang dipilih menyapa; bila tidak diberikan, agen menilai sendiri jarak pemain.
export function advanceAgent(
  agentId: AgentId,
  agent: AgentRuntime,
  desired: AgentLocation,
  dt: number,
  player: Vec2 | null = null,
  greeter?: AgentId | null,
): AgentRuntime {
  let current = agent;
  const interruptible = current.location === "room" && current.routeKind === "free";
  if (desired !== current.location && (current.route.length === 0 || interruptible)) {
    // Agen yang sedang duduk santai di kursinya langsung lanjut bekerja tanpa memutar lewat HUB.
    const alreadySeated = current.sitting && current.route.length === 0 && desired === "desk";
    current = {
      ...current,
      location: desired,
      route: alreadySeated ? [] : routeBetween(agentId, current.location, desired),
      routeKind: "transit",
      greeting: false,
      sitting: false,
    };
  } else if (current.location === "room" && desired === "room") {
    const margin = current.greeting ? GREET_LEAVE_MARGIN : GREET_ENTER_MARGIN;
    const playerNear =
      player !== null &&
      (greeter === undefined ? playerInGreetZone(agentId, player, margin) : greeter === agentId);
    current = advanceRoomBehavior(agentId, current, dt, playerNear);
  }

  const stepped = followRoute(current.position, current.route, AGENT_WALK_SPEED * dt);
  const next = stepped.route[0];
  let targetHeading = current.heading;
  if (next) {
    targetHeading = headingTo(stepped.position, next);
  } else if (current.location !== "room") {
    targetHeading = facingFor(agentId, current.location);
  } else if (current.sitting) {
    targetHeading = facingFor(agentId, "desk");
  } else if (current.greeting && player) {
    targetHeading = headingTo(stepped.position, player);
  }

  return {
    ...current,
    position: stepped.position,
    route: stepped.route,
    walking: stepped.route.length > 0,
    heading: turnToward(current.heading, targetHeading, dt),
  };
}
