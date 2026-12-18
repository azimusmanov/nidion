import type { Tier } from "../data/prompts.ts";
import { BLUEBERRY, BRAIN, CAKE, CRY, SQUISHY, DOG, HEART, type Sprite } from "./sprites.ts";

export interface TierLook {
  color: string;
  sprite: Sprite;
  /** Text after "+Nm ·" on the result screen. */
  found: string;
  line: string;
}

export const TIER_LOOK: Record<Tier, TierLook> = {
  common: { color: "#bdb8e0", sprite: SQUISHY, found: "you found a squishy", line: "Everyone knew that one." },
  uncommon: { color: "#e0a46a", sprite: DOG, found: "you found Mando", line: "Okay, you actually know her." },
  clever: { color: "#ffa3c8", sprite: BRAIN, found: "Nice", line: "Too clever." },
  rare: { color: "#ff5a64", sprite: HEART, found: "you found a heart", line: "Deep lore. Respect." },
  legendary: { color: "#a58bff", sprite: BLUEBERRY, found: "You found a blueberry nut", line: "Who told you that?!" },
  nidion: { color: "#ff7ad9", sprite: CAKE, found: "you found the birthday cake", line: "One in a Nidion." },
};

/** Extra line when someone finds the birthday cake more than once in a run. */
export function cakeAgain(n: number): string {
  if (n === 2) return "You found the birthday cake again! You know Nidhi really well :o";
  if (n === 3) return "3?? You crazy";
  return `${n} cakes?!?! Are you Nidhi??`;
}

export const MISS_LOOK = { color: "#5fb8ff", sprite: CRY };

/** End-screen titles. `from` is the depth in meters needed (0–150, 151–250, 251–350, 351–449, 450+). */
export const RANKS: { from: number; title: string; line: string; tier: Tier }[] = [
  { from: 0, title: "Lagoon Paddler", line: "Still bobbing at the surface.", tier: "common" },
  { from: 151, title: "Lakefill Regular", line: "You've been around.", tier: "uncommon" },
  { from: 251, title: "Kellogg Deep Diver", line: "Below the reflections now.", tier: "rare" },
  { from: 351, title: "Nidhi Scholar", line: "Seriously deep lore.", tier: "legendary" },
  { from: 450, title: "Certified Nidhi Expert", line: "Are you Nidhi?", tier: "nidion" },
];

export function rankIndex(meters: number): number {
  let i = 0;
  RANKS.forEach((r, j) => {
    if (meters >= r.from) i = j;
  });
  return i;
}

export const rankFor = (meters: number) => RANKS[rankIndex(meters)].title;
