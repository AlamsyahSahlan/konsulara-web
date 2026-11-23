// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { AGENTS } from "@/features/agents/definitions";
import { INTERACT_RADIUS, isTypingTarget, nearestInteractableAgent } from "@/features/office/interaction";
import { createSceneRuntime } from "@/features/office/scene/scene-runtime";

function runtime() {
  return createSceneRuntime({
    manager: "idle", research: "idle", analytics: "idle",
    marketing: "idle", document: "idle", review: "idle",
  });
}
const visible = new Set(AGENTS.map((agent) => agent.id));

describe("interaksi E", () => {
  it("memilih agen terdekat, termasuk tepat pada batas radius", () => {
    const state = runtime();
    const target = state.agents.analytics.position;
    state.player.position = { x: target.x + INTERACT_RADIUS, z: target.z };
    expect(nearestInteractableAgent(state, visible)).toBe("analytics");
    state.player.position = { x: target.x + INTERACT_RADIUS + 0.01, z: target.z };
    expect(nearestInteractableAgent(state, visible)).toBeNull();
  });
  it("tidak memilih agen yang disembunyikan filter", () => {
    const state = runtime();
    state.player.position = { ...state.agents.analytics.position };
    expect(nearestInteractableAgent(state, new Set(["manager"]))).toBeNull();
  });
  it("mengabaikan keyboard di elemen isian", () => {
    for (const tag of ["input", "select", "textarea"]) {
      expect(isTypingTarget(document.createElement(tag))).toBe(true);
    }
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
    const editable = document.createElement("div");
    Object.defineProperty(editable, "isContentEditable", { value: true });
    expect(isTypingTarget(editable)).toBe(true);
  });
});
