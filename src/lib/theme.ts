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

/** End-screen titles. `from` is the fraction of the max possible depth needed. */
export const RANKS: { from: number; title: string; line: string; tier: Tier }[] = [
  { from: 0, title: "Lagoon Paddler", line: "Still bobbing at the surface.", tier: "common" },
  { from: 0.15, title: "Lakefill Regular", line: "You've been around.", tier: "uncommon" },
  { from: 0.35, title: "Kellogg Deep Diver", line: "Below the reflections now.", tier: "rare" },
  { from: 0.55, title: "Nidhi Scholar", line: "Seriously deep lore.", tier: "legendary" },
  { from: 0.8, title: "Certified Nidhi Expert", line: "Are you Nidhi?", tier: "nidion" },
];

export function rankIndex(fraction: number): number {
  let i = 0;
  RANKS.forEach((r, j) => {
    if (fraction >= r.from) i = j;
  });
  return i;
}

export const rankFor = (fraction: number) => RANKS[rankIndex(fraction)].title;
