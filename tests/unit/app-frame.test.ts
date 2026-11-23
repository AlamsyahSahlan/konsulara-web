import { describe, expect, it } from "vitest";

import { isImmersivePath } from "@/components/layout/immersive-path";

describe("isImmersivePath", () => {
  it("menganggap /office dan sub-rutenya sebagai rute imersif", () => {
    expect(isImmersivePath("/office")).toBe(true);
    expect(isImmersivePath("/office/")).toBe(true);
    expect(isImmersivePath("/office/detail")).toBe(true);
  });

  it("tidak menganggap rute lain sebagai rute imersif", () => {
    expect(isImmersivePath("/")).toBe(false);
    expect(isImmersivePath("/dashboard")).toBe(false);
    expect(isImmersivePath("/officer")).toBe(false);
    expect(isImmersivePath("/agents/office")).toBe(false);
  });

  it("aman untuk pathname kosong", () => {
    expect(isImmersivePath(null)).toBe(false);
    expect(isImmersivePath("")).toBe(false);
  });
});
