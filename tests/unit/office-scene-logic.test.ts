import { describe, expect, it } from "vitest";
import { AGENT_ORDER, OFFICE_BOUNDS, PLAYER_SPAWN, ROOMS, SEATS, SEAT_BY_ID, playerObstacles, WORKSTATIONS, type AgentLocation } from "@/features/office/layout";
import {
  GREET_ENTER_MARGIN,
  GREET_LEAVE_MARGIN,
  advanceAgent,
  advancePlayer,
  createSceneRuntime,
  inputDirection,
  moveActionFromKey,
  nearestFreeSeat,
  playerInGreetZone,
  requestPlayerGoal,
  setMove,
  setPlayerGoal,
  standUp,
  stepAgent,
  stepPlayer,
  toggleSeat,
  type AgentRuntime,
  type MoveAction,
  type PlayerRuntime,
} from "@/features/office/scene/scene-runtime";
import type { AgentStatus } from "@/features/office/types";
import type { AgentId } from "@/features/agents/definitions";

const FRAME = 1 / 60;
const CAMERA_FORWARD = { x: 0, z: -1 };

function idlePlayer(x: number, z: number): PlayerRuntime {
  return { position: { x, z }, heading: 0, goal: null, stuckSec: 0, seatId: null, walking: false };
}

function allStatuses(status: AgentStatus): Record<AgentId, AgentStatus> {
  return Object.fromEntries(AGENT_ORDER.map((id) => [id, status])) as Record<AgentId, AgentStatus>;
}

describe("moveActionFromKey", () => {
  it("memetakan WASD dan tombol panah", () => {
    expect(moveActionFromKey("KeyW")).toBe("forward");
    expect(moveActionFromKey("ArrowUp")).toBe("forward");
    expect(moveActionFromKey("KeyS")).toBe("back");
    expect(moveActionFromKey("ArrowDown")).toBe("back");
    expect(moveActionFromKey("KeyA")).toBe("left");
    expect(moveActionFromKey("ArrowLeft")).toBe("left");
    expect(moveActionFromKey("KeyD")).toBe("right");
    expect(moveActionFromKey("ArrowRight")).toBe("right");
    expect(moveActionFromKey("Space")).toBeNull();
  });
});

describe("inputDirection", () => {
  it("maju searah kamera dan kanan menjadi +x saat kamera menghadap -z", () => {
    const forward = inputDirection(new Set<MoveAction>(["forward"]), CAMERA_FORWARD);
    expect(forward.x).toBeCloseTo(0);
    expect(forward.z).toBeCloseTo(-1);

    const right = inputDirection(new Set<MoveAction>(["right"]), CAMERA_FORWARD);
    expect(right.x).toBeCloseTo(1);
    expect(right.z).toBeCloseTo(0);
  });

  it("menormalkan arah diagonal dan membatalkan tombol yang berlawanan", () => {
    const diagonal = inputDirection(new Set<MoveAction>(["forward", "right"]), CAMERA_FORWARD);
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(1);

    const cancelled = inputDirection(new Set<MoveAction>(["forward", "back"]), CAMERA_FORWARD);
    expect(cancelled).toEqual({ x: 0, z: 0 });
  });

  it("mengikuti arah kamera yang diputar", () => {
    const rotated = inputDirection(new Set<MoveAction>(["forward"]), { x: 1, z: 0 });
    expect(rotated.x).toBeCloseTo(1);
    expect(rotated.z).toBeCloseTo(0);
  });
});

describe("advancePlayer", () => {
  it("bergerak dengan tombol dan menghadap arah gerak", () => {
    const start = idlePlayer(0, 0);
    const next = advancePlayer(start, new Set<MoveAction>(["forward"]), CAMERA_FORWARD, 0.5, []);
    expect(next.position.z).toBeLessThan(start.position.z);
    expect(next.walking).toBe(true);
  });

  it("tidak menembus rintangan dan tidak keluar batas kantor", () => {
    const wall = { minX: -1, maxX: 1, minZ: -3, maxZ: -2.5 };
    let player = idlePlayer(0, -1.5);
    for (let i = 0; i < 300; i += 1) {
      player = advancePlayer(player, new Set<MoveAction>(["forward"]), CAMERA_FORWARD, FRAME, [wall]);
    }
    expect(player.position.z).toBeGreaterThan(-2.5);

    let outside = idlePlayer(0, 0);
    for (let i = 0; i < 1200; i += 1) {
      outside = advancePlayer(outside, new Set<MoveAction>(["forward"]), CAMERA_FORWARD, FRAME, []);
    }
    expect(outside.position.z).toBeGreaterThanOrEqual(OFFICE_BOUNDS.minZ);
  });

  it("berjalan ke tujuan klik lalu berhenti", () => {
    let player = setPlayerGoal(idlePlayer(0, 0), { x: 2, z: 1 });
    for (let i = 0; i < 600 && player.goal; i += 1) {
      player = advancePlayer(player, new Set<MoveAction>(), CAMERA_FORWARD, FRAME, []);
    }
    expect(player.goal).toBeNull();
    expect(player.walking).toBe(false);
    expect(Math.hypot(player.position.x - 2, player.position.z - 1)).toBeLessThan(0.2);
  });

  it("membatalkan tujuan yang terhalang setelah beberapa saat", () => {
    const wall = { minX: -5, maxX: 5, minZ: 0.5, maxZ: 1 };
    let player = setPlayerGoal(idlePlayer(0, 0), { x: 0, z: 3 });
    for (let i = 0; i < 300 && player.goal; i += 1) {
      player = advancePlayer(player, new Set<MoveAction>(), CAMERA_FORWARD, FRAME, [wall]);
    }
    expect(player.goal).toBeNull();
    expect(player.walking).toBe(false);
  });

  it("tombol arah membatalkan tujuan klik", () => {
    const withGoal = setPlayerGoal(idlePlayer(0, 0), { x: 3, z: 3 });
    const next = advancePlayer(withGoal, new Set<MoveAction>(["left"]), CAMERA_FORWARD, FRAME, []);
    expect(next.goal).toBeNull();
  });

  it("tujuan klik dibatasi ke dalam kantor", () => {
    const player = setPlayerGoal(idlePlayer(0, 0), { x: 100, z: -100 });
    expect(player.goal?.x).toBeLessThanOrEqual(OFFICE_BOUNDS.maxX);
    expect(player.goal?.z).toBeGreaterThanOrEqual(OFFICE_BOUNDS.minZ);
  });

  it("posisi awal pemain bebas dari rintangan", () => {
    const obstacles = playerObstacles();
    const start = createSceneRuntime(allStatuses("idle")).player;
    expect(start.position).toEqual(PLAYER_SPAWN);
    const blocked = obstacles.some(
      (box) =>
        PLAYER_SPAWN.x > box.minX - 0.35 &&
        PLAYER_SPAWN.x < box.maxX + 0.35 &&
        PLAYER_SPAWN.z > box.minZ - 0.35 &&
        PLAYER_SPAWN.z < box.maxZ + 0.35,
    );
    expect(blocked).toBe(false);
  });
});

function runAgent(
  agentId: AgentId,
  start: AgentRuntime,
  desired: AgentLocation,
  seconds: number,
  player: { x: number; z: number } | null,
  onFrame?: (agent: AgentRuntime) => void,
): AgentRuntime {
  let agent = start;
  for (let i = 0; i < Math.round(seconds / FRAME); i += 1) {
    agent = advanceAgent(agentId, agent, desired, FRAME, player);
    onFrame?.(agent);
  }
  return agent;
}

function insideRoom(agentId: AgentId, position: { x: number; z: number }): boolean {
  const room = ROOMS[agentId];
  return Math.abs(position.x - room.centerX) <= 4.5 && position.z * room.side >= 3 && Math.abs(position.z) <= 10;
}

const FAR_AWAY = { x: 17, z: 8 };

// Titik di keset depan pintu ruangan agen, di sisi lorong.
function matOf(agentId: AgentId): { x: number; z: number } {
  const room = ROOMS[agentId];
  return { x: room.centerX, z: room.side * 2.3 };
}

describe("advanceAgent", () => {
  it("agen bertugas mulai duduk di kursinya, agen siaga mulai berdiri di ruangannya", () => {
    const busy = createSceneRuntime(allStatuses("working"));
    expect(busy.agents.manager.position).toEqual(WORKSTATIONS.manager.seat);
    expect(busy.agents.manager.walking).toBe(false);

    const idle = createSceneRuntime(allStatuses("idle"));
    for (const agentId of AGENT_ORDER) {
      expect(idle.agents[agentId].location).toBe("room");
      expect(insideRoom(agentId, idle.agents[agentId].position)).toBe(true);
    }
  });

  it("agen yang berkolaborasi tetap duduk di meja ruangannya sendiri", () => {
    const runtime = createSceneRuntime(allStatuses("collaborating"));
    const agentId: AgentId = "marketing";
    const room = ROOMS[agentId];
    expect(runtime.desired[agentId]).toBe("desk");
    const agent = runAgent(agentId, runtime.agents[agentId], runtime.desired[agentId], 20, FAR_AWAY, (frame) => {
      expect(insideRoom(agentId, frame.position)).toBe(true);
    });
    expect(agent.walking).toBe(false);
    expect(agent.position).toEqual(room.seat);
  });

  it("menunggu perpindahan antar lokasi selesai sebelum dialihkan", () => {
    const agentId: AgentId = "research";
    let agent = createSceneRuntime(allStatuses("working")).agents[agentId];

    agent = advanceAgent(agentId, agent, "room", FRAME, FAR_AWAY);
    expect(agent.location).toBe("room");
    expect(agent.walking).toBe(true);

    agent = advanceAgent(agentId, agent, "desk", FRAME, FAR_AWAY);
    expect(agent.location).toBe("room");

    for (let i = 0; i < 60 * 60 && agent.walking; i += 1) {
      agent = advanceAgent(agentId, agent, "desk", FRAME, FAR_AWAY);
    }
    expect(agent.location).toBe("room");

    agent = advanceAgent(agentId, agent, "desk", FRAME, FAR_AWAY);
    expect(agent.location).toBe("desk");
    expect(agent.walking).toBe(true);
  });

  it("agen siaga berjalan-jalan dan tidak pernah keluar dari ruangannya", () => {
    for (const agentId of AGENT_ORDER) {
      let walked = false;
      const start = createSceneRuntime(allStatuses("idle")).agents[agentId];
      runAgent(agentId, start, "room", 90, FAR_AWAY, (agent) => {
        walked ||= agent.walking;
        expect(insideRoom(agentId, agent.position), agentId).toBe(true);
        expect(agent.greeting).toBe(false);
      });
      expect(walked, agentId).toBe(true);
    }
  });

  it("agen siaga terus berjalan, jedanya singkat, dan sesekali duduk sebentar di kursinya lalu berjalan lagi", () => {
    const agentId: AgentId = "research";
    const seat = ROOMS[agentId].seat;
    let agent = createSceneRuntime(allStatuses("idle")).agents[agentId];
    let walkingFrames = 0;
    let sitFrames = 0;
    let stillRun = 0;
    let sitRun = 0;
    let longestStill = 0;
    let longestSit = 0;
    let sitSessions = 0;
    const total = Math.round(300 / FRAME);
    for (let i = 0; i < total; i += 1) {
      agent = advanceAgent(agentId, agent, "room", FRAME, FAR_AWAY);
      const seated = !agent.walking && agent.sitting;
      if (agent.walking) walkingFrames += 1;
      if (seated) {
        expect(agent.position).toEqual(seat);
        sitFrames += 1;
        sitRun += 1;
        longestSit = Math.max(longestSit, sitRun);
        if (sitRun === 1) sitSessions += 1;
      } else {
        sitRun = 0;
      }
      if (!agent.walking && !agent.sitting) {
        stillRun += 1;
        longestStill = Math.max(longestStill, stillRun);
      } else {
        stillRun = 0;
      }
    }
    expect(walkingFrames / total).toBeGreaterThan(0.5);
    expect(sitSessions).toBeGreaterThan(0);
    expect(sitFrames / total).toBeLessThan(0.35);
    expect(longestSit * FRAME).toBeLessThanOrEqual(6.5);
    expect(longestStill * FRAME).toBeLessThanOrEqual(1.5);
  });

  it("agen yang sedang duduk santai langsung bekerja di kursinya saat ada tugas", () => {
    const agentId: AgentId = "analytics";
    const seat = ROOMS[agentId].seat;
    let agent = createSceneRuntime(allStatuses("idle")).agents[agentId];
    for (let i = 0; i < Math.round(300 / FRAME) && !(agent.sitting && !agent.walking); i += 1) {
      agent = advanceAgent(agentId, agent, "room", FRAME, FAR_AWAY);
    }
    expect(agent.sitting && !agent.walking).toBe(true);
    const working = advanceAgent(agentId, agent, "desk", FRAME, FAR_AWAY);
    expect(working.location).toBe("desk");
    expect(working.walking).toBe(false);
    expect(working.sitting).toBe(false);
    expect(working.position).toEqual(seat);
  });

  it("agen siaga menyapa dengan mengangkat tangan saat pemain lewat di depan ruangannya", () => {
    const agentId: AgentId = "review";
    const room = ROOMS[agentId];
    const player = matOf(agentId);
    const start = createSceneRuntime(allStatuses("idle")).agents[agentId];

    const greeting = runAgent(agentId, start, "room", 15, player);
    expect(greeting.greeting).toBe(true);
    expect(greeting.walking).toBe(false);
    expect(Math.hypot(greeting.position.x - room.greet.x, greeting.position.z - room.greet.z)).toBeLessThan(0.01);
    const toPlayer = Math.atan2(player.x - greeting.position.x, player.z - greeting.position.z);
    expect(Math.abs(Math.atan2(Math.sin(greeting.heading - toPlayer), Math.cos(greeting.heading - toPlayer)))).toBeLessThan(0.1);
  });

  it("berhenti menyapa dan kembali jalan-jalan setelah pemain pergi", () => {
    const agentId: AgentId = "marketing";
    const start = createSceneRuntime(allStatuses("idle")).agents[agentId];
    const greeting = runAgent(agentId, start, "room", 10, matOf(agentId));
    expect(greeting.greeting).toBe(true);

    let walkedAfter = false;
    const after = runAgent(agentId, greeting, "room", 30, FAR_AWAY, (agent) => {
      walkedAfter ||= agent.walking;
      expect(insideRoom(agentId, agent.position)).toBe(true);
    });
    expect(after.greeting).toBe(false);
    expect(walkedAfter).toBe(true);
  });

  it("tidak menyapa pemain yang hanya lewat di depan ruangan tetangga", () => {
    const agentId: AgentId = "marketing";
    const neighbor = ROOMS.document;
    const start = createSceneRuntime(allStatuses("idle")).agents[agentId];
    const result = runAgent(agentId, start, "room", 10, { x: neighbor.centerX + 3.5, z: -8 });
    expect(result.greeting).toBe(false);
  });

  it("agen bertugas tetap di kursinya walau pemain lewat, dan agen yang menyapa kembali bekerja saat dapat tugas", () => {
    const agentId: AgentId = "research";
    const room = ROOMS[agentId];
    const player = matOf(agentId);

    const busy = createSceneRuntime(allStatuses("working")).agents[agentId];
    const stayed = runAgent(agentId, busy, "desk", 10, player);
    expect(stayed.greeting).toBe(false);
    expect(stayed.position).toEqual(room.seat);

    const idle = createSceneRuntime(allStatuses("idle")).agents[agentId];
    const greeting = runAgent(agentId, idle, "room", 15, player);
    expect(greeting.greeting).toBe(true);

    const seated = runAgent(agentId, greeting, "desk", 15, player);
    expect(seated.greeting).toBe(false);
    expect(seated.location).toBe("desk");
    expect(seated.walking).toBe(false);
    expect(Math.hypot(seated.position.x - room.seat.x, seated.position.z - room.seat.z)).toBeLessThan(0.01);
  });

  it("selesai tugas: agen berdiri dari meja lalu berjalan-jalan di ruangannya", () => {
    const agentId: AgentId = "analytics";
    const start = createSceneRuntime(allStatuses("working")).agents[agentId];
    const standing = advanceAgent(agentId, start, "room", FRAME, FAR_AWAY);
    expect(standing.location).toBe("room");
    expect(standing.walking).toBe(true);
    runAgent(agentId, standing, "room", 60, FAR_AWAY, (agent) => {
      expect(insideRoom(agentId, agent.position)).toBe(true);
    });
  });
});

describe("satu agen yang menyapa", () => {
  function simulate(player: { x: number; z: number }, seconds: number) {
    const runtime = createSceneRuntime(allStatuses("idle"));
    runtime.player.position = player;
    let maxGreeting = 0;
    for (let i = 0; i < Math.round(seconds / FRAME); i += 1) {
      for (const agentId of AGENT_ORDER) {
        stepAgent(runtime, agentId, FRAME);
      }
      maxGreeting = Math.max(maxGreeting, AGENT_ORDER.filter((id) => runtime.agents[id].greeting).length);
    }
    return { runtime, maxGreeting };
  }

  it("berdiri di keset depan pintu hanya membuat satu agen mengangkat tangan", () => {
    const { runtime, maxGreeting } = simulate(matOf("research"), 20);
    expect(maxGreeting).toBe(1);
    expect(runtime.greeter).toBe("research");
    expect(AGENT_ORDER.filter((id) => runtime.agents[id].greeting)).toEqual(["research"]);
  });

  it("lewat di tengah lorong atau jauh dari pintu tidak membuat agen mana pun menyapa", () => {
    const positions = [
      { x: ROOMS.research.centerX, z: 0 },
      { x: -18, z: 0 },
      { x: ROOMS.research.centerX + 3, z: ROOMS.research.side * 2.3 },
      { x: 1.5, z: 0 },
    ];
    for (const position of positions) {
      expect(simulate(position, 15).maxGreeting, JSON.stringify(position)).toBe(0);
    }
  });

  it("pemain yang sudah di dalam ruangan hanya disapa oleh agen pemilik ruangan itu", () => {
    const room = ROOMS.review;
    const { runtime, maxGreeting } = simulate({ x: room.centerX, z: room.side * 6 }, 20);
    expect(maxGreeting).toBe(1);
    expect(runtime.greeter).toBe("review");
    expect(runtime.agents.review.greeting).toBe(true);
  });

  it("penyapa dipertahankan sampai pemain menjauh, lalu semua agen kembali jalan-jalan", () => {
    const runtime = createSceneRuntime(allStatuses("idle"));
    const mat = matOf("research");
    runtime.player.position = mat;
    const step = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds / FRAME); i += 1) {
        for (const agentId of AGENT_ORDER) stepAgent(runtime, agentId, FRAME);
      }
    };
    step(10);
    const first = runtime.greeter;
    expect(first).toBe("research");

    runtime.player.position = { x: mat.x + 1.5, z: mat.z * 0.7 };
    step(5);
    expect(runtime.greeter).toBe(first);

    runtime.player.position = { x: 17, z: 8 };
    step(15);
    expect(runtime.greeter).toBeNull();
    expect(AGENT_ORDER.some((id) => runtime.agents[id].greeting)).toBe(false);
  });
});

describe("duduk dan berdiri dengan tombol E", () => {
  function runtimeNear(seatId: string) {
    const runtime = createSceneRuntime(allStatuses("idle"));
    const seat = SEAT_BY_ID.get(seatId);
    if (!seat) throw new Error("kursi tidak ditemukan");
    runtime.player.position = { x: seat.exit.x, z: seat.exit.z };
    return { runtime, seat };
  }

  it("duduk di kursi kosong terdekat, menghadap arah kursi, lalu berdiri di titik bebas", () => {
    const { runtime, seat } = runtimeNear("meeting-1");
    expect(toggleSeat(runtime)).toBe(true);
    expect(runtime.player.seatId).toBe("meeting-1");
    expect(runtime.player.position).toEqual(seat.position);
    expect(runtime.player.heading).toBeCloseTo(seat.heading, 6);

    expect(toggleSeat(runtime)).toBe(true);
    expect(runtime.player.seatId).toBeNull();
    expect(runtime.player.position).toEqual(seat.exit);
  });

  it("tidak melakukan apa pun bila tidak ada kursi dalam jangkauan", () => {
    const runtime = createSceneRuntime(allStatuses("idle"));
    runtime.player.position = { x: ROOMS.research.centerX, z: 0 };
    expect(nearestFreeSeat(runtime)).toBeNull();
    expect(toggleSeat(runtime)).toBe(false);
    expect(runtime.player.seatId).toBeNull();
  });

  it("tidak bisa duduk di kursi yang sedang dipakai agen", () => {
    const runtime = createSceneRuntime(allStatuses("working"));
    const seat = SEAT_BY_ID.get("desk-manager");
    if (!seat) throw new Error("kursi tidak ditemukan");
    runtime.player.position = { x: seat.exit.x, z: seat.exit.z };
    expect(nearestFreeSeat(runtime)).toBeNull();
    expect(toggleSeat(runtime)).toBe(false);
  });

  it("tidak bergerak saat duduk, dan tombol arah membuat pemain berdiri lalu berjalan", () => {
    const { runtime, seat } = runtimeNear("sofa-0");
    toggleSeat(runtime);
    for (let i = 0; i < 30; i += 1) stepPlayer(runtime, FRAME, playerObstacles());
    expect(runtime.player.position).toEqual(seat.position);
    expect(runtime.player.seatId).toBe("sofa-0");

    setMove(runtime, "right", true);
    for (let i = 0; i < 30; i += 1) stepPlayer(runtime, FRAME, playerObstacles());
    expect(runtime.player.seatId).toBeNull();
    expect(runtime.player.walking).toBe(true);
    expect(Math.hypot(runtime.player.position.x - seat.position.x, runtime.player.position.z - seat.position.z)).toBeGreaterThan(0.5);
  });

  it("klik lantai saat duduk membuat pemain berdiri dan berjalan ke tujuan", () => {
    const { runtime } = runtimeNear("meeting-0");
    toggleSeat(runtime);
    requestPlayerGoal(runtime, { x: 1.5, z: 0 });
    expect(runtime.player.seatId).toBeNull();
    expect(runtime.player.goal).not.toBeNull();
  });

  it("pemain keluar dari kursi mana pun tidak tersangkut furnitur", () => {
    for (const seat of SEATS) {
      const runtime = createSceneRuntime(allStatuses("idle"));
      runtime.player.position = { x: seat.exit.x, z: seat.exit.z };
      toggleSeat(runtime);
      expect(runtime.player.seatId, seat.id).not.toBeNull();
      standUp(runtime);
      for (const box of playerObstacles()) {
        const blocked =
          runtime.player.position.x > box.minX - 0.3 &&
          runtime.player.position.x < box.maxX + 0.3 &&
          runtime.player.position.z > box.minZ - 0.3 &&
          runtime.player.position.z < box.maxZ + 0.3;
        expect(blocked, seat.id).toBe(false);
      }
    }
  });
});

describe("playerInGreetZone", () => {
  it("hanya menghitung keset depan pintu dan dalam ruangannya sendiri", () => {
    const room = ROOMS.manager;
    const mat = matOf("manager");
    expect(playerInGreetZone("manager", mat, GREET_ENTER_MARGIN)).toBe(true);
    expect(playerInGreetZone("manager", { x: room.centerX, z: room.side * 6 }, GREET_ENTER_MARGIN)).toBe(true);
    expect(playerInGreetZone("manager", { x: room.centerX, z: 0 }, GREET_ENTER_MARGIN)).toBe(false);
    expect(playerInGreetZone("manager", { x: room.centerX + 3, z: mat.z }, GREET_ENTER_MARGIN)).toBe(false);
    expect(playerInGreetZone("manager", { x: -18, z: 0 }, GREET_ENTER_MARGIN)).toBe(false);
    expect(playerInGreetZone("manager", { x: ROOMS.research.centerX, z: room.side * 6 }, GREET_ENTER_MARGIN)).toBe(false);
    expect(playerInGreetZone("manager", { x: room.centerX, z: -room.side * 2.3 }, GREET_ENTER_MARGIN)).toBe(false);
    expect(playerInGreetZone("manager", { x: 17, z: 0 }, GREET_ENTER_MARGIN)).toBe(false);
  });

  it("area berhenti menyapa sedikit lebih lebar daripada area mulai menyapa", () => {
    const mat = matOf("manager");
    const nearby = { x: mat.x + 1.6, z: mat.z };
    expect(playerInGreetZone("manager", nearby, GREET_ENTER_MARGIN)).toBe(false);
    expect(playerInGreetZone("manager", nearby, GREET_LEAVE_MARGIN)).toBe(true);
  });
});
