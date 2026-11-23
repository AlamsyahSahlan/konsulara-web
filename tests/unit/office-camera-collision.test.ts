import { describe, expect, it } from "vitest";
import { WALL_HEIGHT, cameraBlockers } from "@/features/office/layout";
import { clearDistance } from "@/features/office/scene/camera-collision";

const WALL = [{ minX: -5, maxX: 5, minZ: 2.9, maxZ: 3.1 }];

describe("clearDistance", () => {
  it("bebas bila tidak ada dinding di jalur", () => {
    expect(clearDistance({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 6, WALL, WALL_HEIGHT)).toBe(6);
  });

  it("berhenti tepat di muka dinding yang menghalangi", () => {
    const distance = clearDistance({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 6, WALL, WALL_HEIGHT);
    expect(distance).toBeCloseTo(2.9, 6);
  });

  it("tidak terhalang bila kamera melintas di atas dinding", () => {
    const direction = { x: 0, y: 0.8, z: 0.6 };
    expect(clearDistance({ x: 0, y: 1.5, z: 0 }, direction, 6, WALL, WALL_HEIGHT)).toBe(6);
  });

  it("tidak terhalang dinding yang berada di luar jarak maksimum", () => {
    expect(clearDistance({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 2, WALL, WALL_HEIGHT)).toBe(2);
  });

  it("melewati celah pintu tetapi terhalang di sebelah celah", () => {
    const gappedWall = [
      { minX: -5, maxX: -1, minZ: 2.9, maxZ: 3.1 },
      { minX: 1, maxX: 5, minZ: 2.9, maxZ: 3.1 },
    ];
    expect(clearDistance({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 6, gappedWall, WALL_HEIGHT)).toBe(6);
    expect(clearDistance({ x: 2, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 6, gappedWall, WALL_HEIGHT)).toBeCloseTo(2.9, 6);
  });
});

describe("cameraBlockers", () => {
  it("menghalangi kamera yang berada di luar dinding gedung, kecuali lewat celah pintu utama", () => {
    const blockers = cameraBlockers();
    const fromInsideToWest = clearDistance({ x: -15, y: 1.5, z: -5 }, { x: -1, y: 0, z: 0 }, 10, blockers, WALL_HEIGHT);
    expect(fromInsideToWest).toBeLessThan(4.2);
    const throughDoor = clearDistance({ x: 14.5, y: 1.5, z: 5 }, { x: 0, y: 0, z: 1 }, 10, blockers, WALL_HEIGHT);
    expect(throughDoor).toBe(10);
  });
});
