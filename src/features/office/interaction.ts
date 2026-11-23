import { AGENTS, type AgentId } from "@/features/agents/definitions";
import { distance } from "@/features/office/movement";
import type { SceneRuntime } from "@/features/office/scene/scene-runtime";

export const INTERACT_RADIUS = 4;

export function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

export function nearestInteractableAgent(runtime: SceneRuntime, visibleIds: ReadonlySet<AgentId>): AgentId | null {
  let nearest: AgentId | null = null;
  let nearestDistance = INTERACT_RADIUS;
  for (const agent of AGENTS) {
    if (!visibleIds.has(agent.id)) continue;
    const d = distance(runtime.player.position, runtime.agents[agent.id].position);
    if (d <= nearestDistance) {
      nearestDistance = d;
      nearest = agent.id;
    }
  }
  return nearest;
}
