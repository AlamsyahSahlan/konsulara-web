import { describe, expect, it } from "vitest";

import { FOV_MAX_DEG, FOV_MIN_DEG, overviewScale, verticalFovDeg } from "@/features/office/scene/camera-fit";

const BASE_DISTANCE = Math.hypot(30, 20);

describe("verticalFovDeg", () => {
  it("menjaga FOV standar mendekati 45 derajat pada layar lebar", () => {
    expect(verticalFovDeg(16 / 9)).toBeCloseTo(45, 0);
  });

  it("dibatasi pada rentang FOV yang aman", () => {
    expect(verticalFovDeg(3)).toBe(FOV_MIN_DEG);
    expect(verticalFovDeg(0.2)).toBe(FOV_MAX_DEG);
  });

  it("menaikkan FOV ketika layar makin sempit", () => {
    expect(verticalFovDeg(0.6)).toBeGreaterThan(verticalFovDeg(1.5));
  });
});

describe("overviewScale", () => {
  it("tidak memperjauh kamera pada layar lebar", () => {
    const aspect = 16 / 9;
    expect(overviewScale(aspect, verticalFovDeg(aspect), BASE_DISTANCE)).toBe(1);
  });

  it("memperjauh kamera pada layar potret agar kantor tetap muat", () => {
    const aspect = 0.5;
    const scale = overviewScale(aspect, verticalFovDeg(aspect), BASE_DISTANCE);
    expect(scale).toBeGreaterThan(1);
    expect(scale).toBeLessThanOrEqual(2.2);
  });
});
