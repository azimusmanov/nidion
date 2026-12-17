import type { Tier } from "../data/prompts.ts";
import { BOOT, CAKE, CRAYFISH, GOLDEN_GOOSE, PERCH, STURGEON, type Sprite } from "./sprites.ts";

export interface TierLook {
  color: string;
  sprite: Sprite;
  creature: string;
  line: string;
}

export const TIER_LOOK: Record<Tier, TierLook> = {
  common: { color: "#6fc3ff", sprite: PERCH, creature: "a yellow perch", line: "Everyone knew that one." },
  uncommon: { color: "#7ee0a1", sprite: CRAYFISH, creature: "a crayfish", line: "Okay, you actually know her." },
  rare: { color: "#c49bff", sprite: STURGEON, creature: "a lake sturgeon", line: "Deep lore. Respect." },
  legendary: { color: "#ffd45c", sprite: GOLDEN_GOOSE, creature: "the golden goose", line: "Who told you that?!" },
  nidion: { color: "#ff7ad9", sprite: CAKE, creature: "the birthday cake", line: "One in a Nidion." },
};

export const MISS_LOOK = { color: "#8f8aa8", sprite: BOOT };

/** End-screen title by fraction of the max possible depth. */
export function rankFor(fraction: number): string {
  if (fraction < 0.15) return "Lagoon Paddler";
  if (fraction < 0.35) return "Lakefill Regular";
  if (fraction < 0.55) return "Kellogg Deep Diver";
  if (fraction < 0.8) return "Nidhi Scholar";
  return "Certified Nidhi Expert";
}
