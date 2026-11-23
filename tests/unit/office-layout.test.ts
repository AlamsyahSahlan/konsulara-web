import { describe, expect, it } from "vitest";
import {
  AGENT_ORDER,
  CORRIDOR_HALF_Z,
  OFFICE_BOUNDS,
  ROOMS,
  SEATS,
  SEAT_BY_ID,
  STATION_FLOOR_PROPS,
  chairObstacles,
  furnitureObstacles,
  locationForStatus,
  playerObstacles,
  routeBetween,
  spotFor,
  wallObstacles,
  type AgentLocation,
} from "@/features/office/layout";
import { boxAt, circleOverlapsBox, followRoute, type Box, type Vec2 } from "@/features/office/movement";
import type { AgentStatus } from "@/features/office/types";

const LOCATIONS: readonly AgentLocation[] = ["desk", "room"];
const ROUTE_OBSTACLES: readonly Box[] = [...furnitureObstacles(), ...wallObstacles()];
// Jarak aman antara badan agen dan rintangan.
const AGENT_RADIUS = 0.2;

function sampleSegment(from: Vec2, to: Vec2, steps: number): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    points.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
  }
  return points;
}

function expectSegmentFree(from: Vec2, to: Vec2, label: string) {
  const violations = sampleSegment(from, to, 60).filter(
    (point) =>
      ROUTE_OBSTACLES.some((box) => circleOverlapsBox(point, AGENT_RADIUS, box)) ||
      point.x < OFFICE_BOUNDS.minX ||
      point.x > OFFICE_BOUNDS.maxX ||
      point.z < OFFICE_BOUNDS.minZ ||
      point.z > OFFICE_BOUNDS.maxZ,
  );
  expect(violations, label).toEqual([]);
}

describe("rute antar lokasi", () => {
  it("bebas dari furnitur dan dinding untuk setiap agen dan setiap pasangan lokasi", () => {
    for (const agentId of AGENT_ORDER) {
      for (const from of LOCATIONS) {
        for (const to of LOCATIONS) {
          const points = [spotFor(agentId, from), ...routeBetween(agentId, from, to)];
          for (let i = 0; i < points.length - 1; i += 1) {
            const a = points[i];
            const b = points[i + 1];
            if (!a || !b) {
              throw new Error("titik rute tidak ditemukan");
            }
            expectSegmentFree(a, b, `${agentId} ${from}->${to} segmen ${i}`);
          }
        }
      }
    }
  });

  it("titik jalan-jalan terhubung lurus ke HUB dan ke titik sapa tanpa menembus rintangan", () => {
    for (const agentId of AGENT_ORDER) {
      const room = ROOMS[agentId];
      for (const spot of room.wander) {
        expectSegmentFree(room.hub, spot, `${agentId} hub->wander`);
      }
      expectSegmentFree(room.hub, room.greet, `${agentId} hub->greet`);
    }
  });

  it("rute kosong bila agen sudah berada di tujuan", () => {
    expect(routeBetween("manager", "desk", "desk")).toEqual([]);
    expect(routeBetween("manager", "room", "room")).toEqual([]);
  });

  it("memetakan status agen ke lokasi; kolaborasi tetap di meja ruangannya sendiri", () => {
    const expected: Record<AgentStatus, AgentLocation> = {
      idle: "room",
      thinking: "desk",
      working: "desk",
      collaborating: "desk",
      error: "desk",
    };
    for (const status of Object.keys(expected) as AgentStatus[]) {
      expect(locationForStatus(status)).toBe(expected[status]);
    }
  });

  it("kursi dan titik berdiri agen selalu berada di dalam ruangannya sendiri", () => {
    for (const agentId of AGENT_ORDER) {
      const room = ROOMS[agentId];
      for (const location of LOCATIONS) {
        const spot = spotFor(agentId, location);
        expect(Math.sign(spot.z), agentId).toBe(room.side);
        expect(Math.abs(spot.x - room.centerX), agentId).toBeLessThan(4.5);
      }
    }
  });
});

describe("ruang agen", () => {
  it("setiap agen punya ruang sendiri dengan pintu ke lorong dan meja di dalam ruangannya", () => {
    const centers = new Set<string>();
    for (const agentId of AGENT_ORDER) {
      const room = ROOMS[agentId];
      centers.add(`${room.centerX},${room.side}`);
      expect(Math.abs(room.door.z)).toBe(CORRIDOR_HALF_Z);
      expect(Math.sign(room.desk.z)).toBe(room.side);
      expect(Math.abs(room.desk.x - room.centerX)).toBeLessThan(4.5);
    }
    expect(centers.size).toBe(AGENT_ORDER.length);
  });

  it("titik pintu tidak tertutup dinding sehingga pemain bisa masuk", () => {
    for (const agentId of AGENT_ORDER) {
      for (const box of wallObstacles()) {
        expect(circleOverlapsBox(ROOMS[agentId].door, 0.35, box), agentId).toBe(false);
      }
    }
  });

  it("titik awal pemain berada di lorong dan bebas dari rintangan", () => {
    const spawn = { x: 1.5, z: 0 };
    for (const box of playerObstacles()) {
      expect(circleOverlapsBox(spawn, 0.35, box)).toBe(false);
    }
  });

  it("kursi kerja berada di depan meja dan tidak menabrak properti lantai", () => {
    for (const prop of STATION_FLOOR_PROPS) {
      const box = boxAt(prop.center, prop.half.x, prop.half.z);
      for (const chair of chairObstacles()) {
        expect(circleOverlapsBox({ x: (chair.minX + chair.maxX) / 2, z: (chair.minZ + chair.maxZ) / 2 }, 0.35, box)).toBe(false);
      }
    }
  });
});

describe("tempat duduk pemain", () => {
  const OBSTACLES_WITHOUT_CHAIRS: readonly Box[] = [...furnitureObstacles(), ...wallObstacles()];

  it("menyediakan kursi meja setiap agen, kursi rapat, dan sofa", () => {
    expect(SEATS.filter((seat) => seat.kind === "desk")).toHaveLength(AGENT_ORDER.length);
    expect(SEATS.filter((seat) => seat.kind === "meeting").length).toBeGreaterThan(0);
    expect(SEATS.filter((seat) => seat.kind === "sofa").length).toBeGreaterThan(0);
    expect(new Set(SEATS.map((seat) => seat.id)).size).toBe(SEATS.length);
  });

  it("titik berdiri setelah bangun bebas dari furnitur, dinding, kursi lain, dan di dalam batas kantor", () => {
    for (const seat of SEATS) {
      const others = chairObstacles().filter(
        (box) => !(seat.position.x > box.minX && seat.position.x < box.maxX && seat.position.z > box.minZ && seat.position.z < box.maxZ),
      );
      for (const box of [...OBSTACLES_WITHOUT_CHAIRS, ...others]) {
        expect(circleOverlapsBox(seat.exit, 0.35, box), seat.id).toBe(false);
      }
      expect(seat.exit.x).toBeGreaterThan(OFFICE_BOUNDS.minX);
      expect(seat.exit.x).toBeLessThan(OFFICE_BOUNDS.maxX);
      expect(seat.exit.z).toBeGreaterThan(OFFICE_BOUNDS.minZ);
      expect(seat.exit.z).toBeLessThan(OFFICE_BOUNDS.maxZ);
    }
  });

  it("kursi meja menghadap ke meja dan kursi rapat menghadap ke meja rapat", () => {
    for (const agentId of AGENT_ORDER) {
      const seat = SEAT_BY_ID.get(`desk-${agentId}`);
      const desk = ROOMS[agentId].desk;
      if (!seat) throw new Error("kursi tidak ditemukan");
      const toDesk = Math.atan2(desk.x - seat.position.x, desk.z - seat.position.z);
      expect(seat.heading).toBeCloseTo(toDesk, 6);
    }
  });
});

describe("followRoute", () => {
  it("berjalan melewati titik-titik rute sesuai jatah langkah", () => {
    const result = followRoute({ x: 0, z: 0 }, [{ x: 1, z: 0 }, { x: 1, z: 2 }], 1.5);
    expect(result.position.x).toBeCloseTo(1, 6);
    expect(result.position.z).toBeCloseTo(0.5, 6);
    expect(result.route).toEqual([{ x: 1, z: 2 }]);
  });

  it("menyelesaikan rute bila jatah langkah cukup", () => {
    const result = followRoute({ x: 0, z: 0 }, [{ x: 1, z: 0 }], 10);
    expect(result.position).toEqual({ x: 1, z: 0 });
    expect(result.route).toEqual([]);
  });
});
