// ─────────────────────────────────────────────────────────────
//  NIDION: all game content lives in this file.
//
//  Each prompt has a list of valid answers. Each answer has:
//    text     what's shown on the reveal and end screens
//    aliases  other spellings or phrasings that count as this answer
//    tier     how rare / impressive it is. Rarer means deeper.
//
//  Matching ignores case, punctuation, spaces, accents and a leading "the",
//  and allows small typos (see src/lib/match.ts). So you DON'T need aliases
//  for "Lolla-palooza" or "LOLLAPALOOZA!!". Only add them for genuinely
//  different words, like "lolla" or "skrillex".
//
//  Run `npm run test:match` after editing to catch duplicate/conflicting answers.
// ─────────────────────────────────────────────────────────────

export type Tier = "common" | "uncommon" | "rare" | "legendary";

export interface Answer {
  text: string;
  aliases?: string[];
  tier: Tier;
}

export interface Prompt {
  id: string;
  question: string;
  /** Optional small line under the question. */
  hint?: string;
  answers: Answer[];
}

export const GAME = {
  title: "Nidion",
  subtitle: "a birthday dive for Nidhi",
  secondsPerPrompt: 25,
  shareUrl: "", // leave blank to use the current page URL
};

/** Meters gained per tier. A miss or timeout is 0. */
export const TIERS: Record<Tier, { points: number; label: string; emoji: string }> = {
  common: { points: 50, label: "Common", emoji: "🟦" },
  uncommon: { points: 120, label: "Uncommon", emoji: "🟩" },
  rare: { points: 250, label: "Rare", emoji: "🟪" },
  legendary: { points: 400, label: "Legendary", emoji: "🟨" },
};
export const MISS_EMOJI = "⬛";

export const PROMPTS: Prompt[] = [
  {
    id: "concerts",
    question: "Name a concert or festival Nidhi has been to",
    answers: [
      { text: "Lollapalooza", aliases: ["lolla"], tier: "common" },
      { text: "North Coast 2025", aliases: ["north coast", "ncmf", "ncmf 2025", "nc 2025", "north coast music festival"], tier: "common" },
      { text: "North Coast 2026", aliases: ["ncmf 2026", "nc 2026"], tier: "uncommon" },
      { text: "Madeon", tier: "uncommon" },
      { text: "Kim Petras", aliases: ["kim"], tier: "uncommon" },
      { text: "Snow Strippers", tier: "uncommon" },
      { text: "Skrillex (the 9/11 Chicago show)", aliases: ["skrillex", "slayr", "911", "911 show", "9/11 chicago show", "skrillex 911"], tier: "rare" },
      { text: "Brutalismus 3000", aliases: ["brutalismus"], tier: "rare" },
      { text: "Dabo", tier: "rare" },
      { text: "Bedroque", tier: "rare" },
      { text: "Syd's band", aliases: ["syds band", "syd", "syd band"], tier: "legendary" },
    ],
  },
  {
    id: "orgs",
    question: "Name a club or org Nidhi has been in",
    answers: [
      { text: "Run club", aliases: ["running club"], tier: "common" },
      { text: "KASA", tier: "uncommon" },
      { text: "TASA", tier: "uncommon" },
      { text: "NEMO", tier: "uncommon" },
      { text: "RAM", tier: "rare" },
      { text: "Girl Gains", tier: "rare" },
    ],
  },
  {
    id: "places",
    question: "Name a place Nidhi has lived",
    answers: [
      { text: "Naperville", aliases: ["naperville il", "naperville illinois"], tier: "common" },
      { text: "California", aliases: ["cali", "ca"], tier: "uncommon" },
      { text: "Arkansas", aliases: ["ar"], tier: "rare" },
      // TODO: Illinois? Evanston? Chicago? Decide whether broader answers count.
    ],
  },
  {
    id: "sayings",
    question: "Name something Nidhi always says",
    hint: "the exact words",
    answers: [
      { text: "Oh yeah", tier: "common" },
      { text: "Lit", tier: "common" },
      { text: "Think about it", tier: "uncommon" },
      { text: "Coo coo cooked", aliases: ["cuckoo cooked", "coocoo cooked", "cooked"], tier: "rare" },
      { text: "Phone time or friend time", aliases: ["phone time or friend time?", "phone time", "friend time"], tier: "legendary" },
    ],
  },
  {
    id: "nicknames",
    question: "Name one of Nidhi's nicknames",
    answers: [
      { text: "Nidhi", tier: "common" },
      { text: "Baby", aliases: ["babe"], tier: "common" },
      { text: "Nidiot", tier: "uncommon" },
      { text: "Nidda", tier: "uncommon" },
      { text: "Niddler", tier: "rare" },
      { text: "Ni dih", aliases: ["nidih"], tier: "rare" },
      { text: "Nidtard", tier: "legendary" },
    ],
  },
  {
    // TODO: real class list
    id: "classes",
    question: "Name a class Nidhi has taken",
    answers: [
      { text: "Placeholder Class A", tier: "common" },
      { text: "Placeholder Class B", tier: "uncommon" },
      { text: "Placeholder Class C", tier: "rare" },
    ],
  },
  {
    // TODO: real spam-account tags
    id: "spam",
    question: "Name someone tagged on Nidhi's spam account",
    answers: [
      { text: "Azim", tier: "common" },
      { text: "Placeholder Friend A", tier: "uncommon" },
      { text: "Placeholder Friend B", tier: "rare" },
    ],
  },
];
