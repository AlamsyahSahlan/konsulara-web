import type { AgentId } from "@/features/agents/definitions";

export type HairStyle = "short" | "long" | "bun" | "spiky" | "ponytail" | "bob";

export type AvatarLook = {
  body: string;
  accent: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  pants: string;
  glasses?: boolean;
};

// Tampilan karakter dibuat sendiri (bukan meniru karakter berhak cipta) agar setiap agen mudah dibedakan
// lewat warna baju, model rambut, warna kulit, dan aksesori.
export const AGENT_VISUALS: Record<AgentId, AvatarLook> = {
  manager: { body: "#12325a", accent: "#b08d57", skin: "#e8b48c", hair: "#2b2623", hairStyle: "short", pants: "#2f3a45" },
  research: { body: "#3b6a8c", accent: "#c9dbe6", skin: "#f1c7a3", hair: "#6b4430", hairStyle: "long", pants: "#3b3a36", glasses: true },
  analytics: { body: "#5f7d4a", accent: "#c8d5b4", skin: "#a8734e", hair: "#1c1a19", hairStyle: "spiky", pants: "#3a3f33" },
  marketing: { body: "#a8643a", accent: "#ebc9a6", skin: "#f5d0b0", hair: "#b0532c", hairStyle: "bun", pants: "#4a3a33" },
  document: { body: "#7a6040", accent: "#dccab0", skin: "#d9a07a", hair: "#3a2a20", hairStyle: "ponytail", pants: "#3b3a36" },
  review: { body: "#7a5a7f", accent: "#d9c8dc", skin: "#c68863", hair: "#161414", hairStyle: "bob", pants: "#35323a", glasses: true },
};

export const PLAYER_VISUAL: AvatarLook = {
  body: "#f7f5f0",
  accent: "#b08d57",
  skin: "#f5c6a0",
  hair: "#8a5a34",
  hairStyle: "short",
  pants: "#2a2623",
};
