import type { Tier } from "../data/prompts.ts";
import { BLUEBERRY, BOOT, CAKE, CHEESE, DOG, HEART, type Sprite } from "./sprites.ts";

export interface TierLook {
  color: string;
  sprite: Sprite;
  creature: string;
  line: string;
}

export const TIER_LOOK: Record<Tier, TierLook> = {
  common: { color: "#ffd45c", sprite: CHEESE, creature: "a cheese squishy", line: "Everyone knew that one." },
  uncommon: { color: "#e0a46a", sprite: DOG, creature: "Mando", line: "Okay, you actually know her." },
  rare: { color: "#ff5a64", sprite: HEART, creature: "a heart", line: "Deep lore. Respect." },
  legendary: { color: "#a58bff", sprite: BLUEBERRY, creature: "a blue nut", line: "Who told you that?!" },
  nidion: { color: "#ff7ad9", sprite: CAKE, creature: "the birthday cake", line: "One in a Nidion." },
};

/** Extra line when someone finds the birthday cake more than once in a run. */
export function cakeAgain(n: number): string {
  if (n === 2) return "You found the birthday cake again! You know Nidhi really well :o";
  if (n === 3) return "3?? You crazy";
  return `${n} cakes?!?! Are you Nidhi??`;
}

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
