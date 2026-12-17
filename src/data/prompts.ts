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

export type Tier = "common" | "uncommon" | "rare" | "legendary" | "nidion";

export interface Answer {
  text: string;
  aliases?: string[];
  tier: Tier;
  /** Optional custom line shown on the reveal instead of the tier's default line. */
  note?: string;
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
  /** Shows the DEV button for everyone. Set to false before sending the link out. */
  devMode: true,
};

/** Meters gained per tier. A miss or timeout is 0. */
/** "nidion" is a secret top tier: it isn't shown in the intro legend. */
export const TIERS: Record<Tier, { points: number; label: string; emoji: string }> = {
  common: { points: 10, label: "Common", emoji: "🪨" },
  uncommon: { points: 30, label: "Ball", emoji: "🐕" },
  rare: { points: 60, label: "Rare", emoji: "🫀" },
  legendary: { points: 85, label: "Deep Cut", emoji: "🫐" },
  nidion: { points: 100, label: "One in a Nidion", emoji: "🎂" },
};
export const MISS_EMOJI = "⬛";

/** What "Copy result" puts on the clipboard. */
export const shareText = (score: number, grid: string) =>
  `Nidion 🎂\n${score}\n\n${grid}\n\n🎉 Happy 20th Birthday Nidhi! 🎉`;

// ─── people lists ───────────────────────────────────────────
//
// For "name a person" prompts, write plain name lists per tier and let
// people() build the answers. It:
//   • drops duplicates (case/punctuation-insensitive), keeping the least rare copy
//   • adds each person's first name as an alias. If several people share a
//     first name, it goes to the LEAST rare one (typing "Nathan" credits
//     Nathan Miller, not Nathan Pistorius). Full names always work.
//   • a first-name-only entry that a less-rare person already claims (e.g. a
//     second "Katia") can never be reached, so it's removed and reported.
// Problems are listed by `npm run test:match`.

type PersonEntry = string | { name: string; aliases?: string[]; note?: string };

/** Data warnings collected while building answers (printed by the checker). */
export const DATA_NOTES: string[] = [];

const TIER_ASC: Tier[] = ["common", "uncommon", "rare", "legendary", "nidion"];
const nameKey = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const firstName = (s: string) => s.trim().split(/\s+/)[0];

function people(label: string, tiers: Partial<Record<Tier, PersonEntry[]>>): Answer[] {
  const out: Answer[] = [];
  const seen = new Map<string, Answer>();
  for (const tier of TIER_ASC) {
    for (const entry of tiers[tier] ?? []) {
      const p = typeof entry === "string" ? { name: entry } : entry;
      const key = nameKey(p.name);
      const dupe = seen.get(key);
      if (dupe) {
        if (dupe.tier !== tier)
          DATA_NOTES.push(`${label}: "${p.name}" is in both ${TIERS[dupe.tier].label} and ${TIERS[tier].label}; kept ${TIERS[dupe.tier].label}`);
        continue;
      }
      const answer: Answer = { text: p.name.trim(), tier, aliases: [...(p.aliases ?? [])] };
      if (p.note) answer.note = p.note;
      seen.set(key, answer);
      out.push(answer);
    }
  }
  // `out` is ordered least rare → rarest, so the first person per first name owns it.
  const byFirst = new Map<string, Answer[]>();
  for (const a of out) {
    const fn = nameKey(firstName(a.text));
    byFirst.set(fn, [...(byFirst.get(fn) ?? []), a]);
  }
  const unreachable = new Set<Answer>();
  for (const [fn, group] of byFirst) {
    const owner = group[0];
    if (nameKey(owner.text) !== fn) owner.aliases!.push(firstName(owner.text));
    for (const other of group.slice(1)) {
      if (nameKey(other.text) !== fn) continue;
      unreachable.add(other);
      DATA_NOTES.push(
        `${label}: "${other.text}" (${TIERS[other.tier].label}) removed: typing it credits ${owner.text}. Add a last name to keep them.`,
      );
    }
  }
  return out.filter((a) => !unreachable.has(a));
}

/** Shorthand for a plain list of answers that share a tier. */
function tier(t: Tier, list: (string | Omit<Answer, "tier">)[]): Answer[] {
  return list.map((a) => (typeof a === "string" ? { text: a, tier: t } : { ...a, tier: t }));
}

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
    // From the last ~2 weeks of the HR chat (~1,300 of her texts). Counts in comments.
    id: "hrchat",
    question: "Name a word, abbreviation, or phrase Nidhi texts in the HR chat",
    hint: "said 3+ times",
    answers: [
      // Common
      ...tier("common", [
        "bro", "ur", "js", { text: "y'all", aliases: ["u guys", "you guys"] }, "nah", "tho", "rn",
        "lol", "need to", "imma", "okok", "actually", "idk", "cuz",
        "mexican mango", // boosted (trending)
      ]),
      // Ball
      ...tier("uncommon", ["bruh", "pls", "should I", "tmrw", "chill", "sum", { text: "shii", aliases: ["shi"] }, "nahh", "bc"]),
      // Rare
      ...tier("rare", [
        "wtf", "lock in", "lowk", "aww", "anyway", "alr", { text: "bihh", aliases: ["bih"] }, "I js",
        "fkn", "btw", "loll", { text: "yess", aliases: ["yes"] }, "I'm dead", "chud", "oh nahh",
        "brodie", "prolly", "my mom",
      ]),
      // Deep Cut
      ...tier("legendary", [
        "omg", "ig", { text: "yuhh", aliases: ["yuh"] }, "hehehe", "genuinely", "rly", "ur a", "ion",
        { text: "fahh", aliases: ["fah"] }, "ur right", "I'm so fucked", "lit", "geek", "plss",
        "come over", "he hates", "cheat sheet", "mommy", "tf", "tn", "dam", "or sum",
        { text: "brawll", aliases: ["brawl"] }, "monkey", "fade", "survive", "horrible", "know shit",
        "ur gonna", "take it for me", "js write on my hand",
      ]),
      // One in a Nidion
      { text: "blue nut", aliases: ["blueberry nut", "blue nuts"], tier: "nidion", note: "“It’s js for finals week bro”" },
    ],
  },
  {
    // Draft list (Dec 17). Edit freely; people() handles dupes + first names.
    id: "spam",
    question: "Name someone tagged on Nidhi's spam account",
    answers: people("spam", {
      // Common
      common: ["Azim Usmanov", "Tomas Castillo", "Leila Nehra", "Natalie", "Harika Nareddy", "Pranav Neuprane"],
      uncommon: [
        "Josh", "Shayan",
        { name: "Siddharth Agrawal", aliases: ["Syd", "Sid", "Sidd", "Siddarth", "Sidharth", "Siddharth Agarwal"] },
        "Ali", "Phillip Jenouri", "Reid", "Mohammed", "Caitlyn", "Isabella",
        "Ethan Weingust",
      ],
      rare: [
        "Henry", "Tate", "Avantika", "Cheryl",
        { name: "Christian Edwards", aliases: ["Christian", "Christian N word"] }, "Mattia", "Simran", "Arjun",
        "Wanhan", "Jamie", "Selina", "Brian", "Pranith", "Jaden", "Nathan Miller", "Charlie",
        "Sean Qin", "Jovana", "Rohit", { name: "Nathan R", aliases: ["Brick"] }, "Manash", "Alberto",
        "Conrad", "Takeshi", "Milo", { name: "Maddy Sparks", aliases: ["Maddy Sparksm"] },
        { name: "Jonah Kim", aliases: ["Jonah K"] }, "Faylyn", "Romir", "Karl Barnickol",
        "Tonfai Nokhong", "Sonny", "Darryl",
      ],
      // Deep Cut
      legendary: [
        "Kevin Huo", { name: "Halley Liu", aliases: ["Haley", "Haley Liu"] }, "Ivy Li", "Santos", "Atu", "Vasan", "Sophie Morie",
        "Alan Zhang", "Elliot", "Christian Manabat", "Matt Xu", "Rayhan", "Lakshya", "Lara",
        "Reyan Datta", "Luke Brooks", "Shriyans", "Sebastian Hesser",
        { name: "Nikolas Camacho", aliases: ["Niko Camacho", "Niko"] }, "Arre",
        { name: "Auggie", aliases: ["Auggurtt"] }, "Emily", "Nathan", "Chloe",
        { name: "Alex Gonzaga", aliases: ["Alex G"] }, "Varsha", "Clara Wrolstad", "Ari",
        "Mayte Maria", { name: "LucyOnTheLow", aliases: ["Lucy"] }, "Aekum", "Nathan Pistorius",
        "Riley Musi", "Katelyn Rikardsen", "Pat Zheng", "April Zhang", "Sungmin You",
        "Jonathan Ogbomo", "Ella Kanas", "Caden Holcomb", "Zach Cook", "Steven He", "Daniel Li",
        "Yash Dighe", "Ayaan Khan", "Isabel", "Scarlett Yu", "Belle Smith", "Jessica Chen",
        "Joseph Wang", "Ben O'Shaughnessy", "Charlize Collado", "Andrew Joseph", "Tea Bartlett",
        "Bianca Dish", "Ardith Hunger", "Patrick Eleazar", "Jon Mandrell", "Yee Ning", "Samuel Lin",
        "Adam Wiseman", "Seoyon Yoon", { name: "George Sun", aliases: ["Goerge Sun"] }, "Ethan Li",
        "Ovya Diwak", "Stacy Yoon", "Bella Badral", "Winnie", "Bowen Xue", "Jiamu Zhao",
        "Matt Wang", "Aidan Kunimura", "Martha", "Corina", "Joseph Cheng", "ND", "Ellen",
        "Nitya", "Parnika", "Eric Shan", "Robert Glenn", "Ananya Parikh", "Taye Bradford",
        "Katia O", "Andrea Luna", "Marcus Yeung", "Laurie", "Philip Chen", "Abby Ho",
        "Anirudh Madhu", "Alyssa Shroff", "Yashika Singh", "Ellen Huang", "Sieun Lee", "Tadeo",
        "Andrea Kormaz", "Gaby Avila", "Jillian Suarezz", "Ethan Lopez", "Siwon Park", "John Xu",
        "Grace Zeng", "Daniel Kim", "Julia Zhao", "Katia", "Ankita", "Nila Sen",
      ],
      // One in a Nidion (secret tier)
      nidion: [{ name: "Raghu Thirthamattur", aliases: ["Ragu"], note: "Family Ties" }],
    }),
  },
];
