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

export type Tier = "common" | "uncommon" | "clever" | "rare" | "legendary" | "nidion";

export interface Answer {
  text: string;
  aliases?: string[];
  tier: Tier;
  /**
   * Optional message shown on the reveal and in the answer list. Only the
   * "clever" and "nidion" tiers show notes (the checker flags any others).
   */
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
  devMode: false,
};

/** Meters gained per tier. A miss or timeout is 0. */
/** Order here is the order everywhere (legends, tier keys): least → most points. */
export const TIERS: Record<Tier, { points: number; label: string; emoji: string }> = {
  common: { points: 10, label: "Common", emoji: "🪨" },
  uncommon: { points: 30, label: "Ball", emoji: "🐕" },
  clever: { points: 40, label: "Too Clever", emoji: "🧠" },
  rare: { points: 60, label: "Rare", emoji: "🫀" },
  legendary: { points: 85, label: "Deep Cut", emoji: "🫐" },
  nidion: { points: 100, label: "One in a Nidion", emoji: "🎂" },
};
export const MISS_EMOJI = "⬛";

/** What "Copy result" puts on the clipboard. */
export const shareText = (score: number, grid: string) =>
  `Nidion 🎂\n${score}\n\n${grid}\n\n🎉 Happy 20th Birthday Nidhi! 🎉\nhttps://nidion.azimusmanov.com`;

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

const TIER_ASC: Tier[] = ["common", "uncommon", "clever", "rare", "legendary", "nidion"];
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

/** Tiers whose answers may carry a note (message on the reveal / answer list). */
export const NOTE_TIERS: Tier[] = ["clever", "nidion"];
export const noteFor = (a: Answer) => (NOTE_TIERS.includes(a.tier) ? a.note : undefined);

/**
 * Answers shown with a label, like "Run Club (University)". Typing just the
 * name (or any alias) matches the labeled answer.
 */
type LabeledEntry = [name: string, label: string, aliases?: string[], note?: string];
function labeled(t: Tier, list: LabeledEntry[]): Answer[] {
  return list.map(([name, label, aliases = [], note]) => ({
    text: `${name} (${label})`,
    aliases: [name, ...aliases],
    tier: t,
    ...(note ? { note } : {}),
  }));
}

/**
 * Courses: shown as "EA 1 · GEN_ENG 205-1" (or just the name for AP classes
 * with no code). The name and the course code also match on their own.
 */
type CourseEntry = [name: string, code: string | null, aliases?: string[], note?: string];
function courses(t: Tier, list: CourseEntry[]): Answer[] {
  return list.map(([name, code, aliases = [], note]) => ({
    text: code ? `${name} · ${code}` : name,
    aliases: [...(code ? [name, code] : []), ...aliases],
    tier: t,
    ...(note ? { note } : {}),
  }));
}

/** Shorthand for a plain list of answers that share a tier. */
function tier(t: Tier, list: (string | Omit<Answer, "tier">)[]): Answer[] {
  return list.map((a) => (typeof a === "string" ? { text: a, tier: t } : { ...a, tier: t }));
}

export const PROMPTS: Prompt[] = [
  // Replaced by the Spotify artists question below (Dec 17). Kept for reference:
  // {
  //   id: "concerts",
  //   question: "Name a concert or festival Nidhi has been to",
  //   answers: [
  //     { text: "Lollapalooza", aliases: ["lolla"], tier: "common" },
  //     { text: "North Coast 2025", aliases: ["north coast", "ncmf", "ncmf 2025", "nc 2025", "north coast music festival"], tier: "common" },
  //     { text: "North Coast 2026", aliases: ["ncmf 2026", "nc 2026"], tier: "uncommon" },
  //     { text: "Madeon", tier: "uncommon" },
  //     { text: "Kim Petras", aliases: ["kim"], tier: "uncommon" },
  //     { text: "Snow Strippers", tier: "uncommon" },
  //     { text: "Skrillex (the 9/11 Chicago show)", aliases: ["skrillex", "slayr", "911", "911 show", "9/11 chicago show", "skrillex 911"], tier: "rare" },
  //     { text: "Brutalismus 3000", aliases: ["brutalismus"], tier: "rare" },
  //     { text: "Dabo", tier: "rare" },
  //     { text: "Bedroque", tier: "rare" },
  //     { text: "Syd's band", aliases: ["syds band", "syd", "syd band"], tier: "legendary" },
  //   ],
  // },
  {
    // Every artist on her 70 public Spotify playlists (7,699 tracks, pulled Dec 17).
    // Tier = how many times the artist shows up across all of them, features and
    // repeats included (same song on 3 playlists = 3). Count in each /* */.
    // Re-tiered Dec 18: score = 0.6 × rank(log monthly listeners) + 0.4 × rank(log appearances),
    // tiers filled by score at the previous sizes. Comments: /* appearances, monthly listeners */.
    // Hand overrides: Eminem → Rare; Jane Remover, underscores → Schooler.
    id: "spotify",
    question: "Name an artist on one of Nidhi's PUBLIC Spotify playlists",
    answers: [
      // Plankton: 12 artists
      ...tier("common", [
        /* 88, 119.8M */ "The Weeknd",
        /* 82, 96.1M */ "Drake",
        /* 151, 74.2M */ { text: "Lana Del Rey", aliases: ["Lana"] },
        /* 89, 75.7M */ "Tame Impala",
        /* 42, 86.5M */ "SZA",
        /* 84, 71.9M */ { text: "Kanye West", aliases: ["Kanye"] },
        /* 30, 119.1M */ "Ariana Grande",
        /* 30, 114.2M */ "Rihanna",
        /* 61, 69.4M */ "Kendrick Lamar",
        /* 26, 93.8M */ "Lady Gaga",
        /* 120, 58.5M */ "Arctic Monkeys",
        /* 40, 69.0M */ "Travis Scott",
      ]),
      // Schooler: 291 artists
      ...tier("uncommon", [
        /* 22, 77.8M */ "Michael Jackson",
        /* 43, 57.4M */ "Doja Cat",
        /* 23, 72.7M */ "Pitbull",
        /* 29, 60.9M */ "Beyoncé",
        /* 17, 87.9M */ "Katy Perry",
        /* 116, 46.8M */ "Radiohead",
        /* 38, 49.1M */ "The Neighbourhood",
        /* 20, 60.7M */ "Britney Spears",
        /* 47, 46.7M */ "Fleetwood Mac",
        /* 12, 89.0M */ "Coldplay",
        /* 11, 122.4M */ "Bruno Mars",
        /* 25, 52.6M */ "Future",
        /* 11, 92.4M */ "Bad Bunny",
        /* 43, 42.5M */ { text: "Red Hot Chili Peppers", aliases: ["RHCP", "Chili Peppers"] },
        /* 16, 59.4M */ "Queen",
        /* 20, 51.9M */ "Don Toliver",
        /* 11, 77.1M */ "Billie Eilish",
        /* 88, 39.2M */ "Frank Ocean",
        /* 54, 39.5M */ "ABBA",
        /* 9, 99.6M */ "Taylor Swift",
        /* 10, 77.5M */ "David Guetta",
        /* 26, 44.5M */ "Metro Boomin",
        /* 26, 43.7M */ "Kesha",
        /* 11, 68.3M */ "Calvin Harris",
        /* 11, 66.1M */ "Elton John",
        /* 46, 38.7M */ { text: "Tyler, The Creator", aliases: ["Tyler"] },
        /* 14, 53.0M */ "JAŸ-Z",
        /* 26, 41.1M */ "Daniel Caesar",
        /* 51, 37.6M */ "Malcolm Todd",
        /* 14, 51.3M */ "Tate McRae",
        /* 28, 39.5M */ "Mac Miller",
        /* 28, 39.4M */ "Green Day",
        /* 10, 60.2M */ "Adele",
        /* 14, 48.6M */ "Frank Sinatra",
        /* 40, 37.5M */ "Nirvana",
        /* 18, 44.2M */ "Nicki Minaj",
        /* 9, 64.8M */ "Harry Styles",
        /* 9, 61.3M */ "Black Eyed Peas",
        /* 19, 41.9M */ "21 Savage",
        /* 31, 37.6M */ "Gorillaz",
        /* 12, 48.7M */ "Madonna",
        /* 69, 34.4M */ "Kali Uchis",
        /* 22, 38.0M */ "The Police",
        /* 134, 32.3M */ "The Beatles",
        /* 7, 79.8M */ "Olivia Rodrigo",
        /* 12, 44.7M */ "Disney",
        /* 20, 38.0M */ "The Cranberries",
        /* 42, 33.3M */ "Cigarettes After Sex",
        /* 21, 37.0M */ "Steve Lacy",
        /* 31, 34.4M */ "Paramore",
        /* 16, 39.0M */ "Guns N' Roses",
        /* 9, 48.7M */ "Lil Wayne",
        /* 11, 42.5M */ "Akon",
        /* 33, 32.6M */ "Childish Gambino",
        /* 6, 86.8M */ "Mariah Carey",
        /* 6, 79.4M */ "Shakira",
        /* 15, 37.2M */ "Laufey",
        /* 21, 34.3M */ "AC/DC",
        /* 12, 38.8M */ "A$AP Rocky",
        /* 6, 74.4M */ "Dua Lipa",
        /* 21, 34.0M */ "Chappell Roan",
        /* 8, 45.7M */ "Ne-Yo",
        /* 16, 34.4M */ "Empire Of The Sun",
        /* 13, 35.8M */ "The Killers",
        /* 10, 39.0M */ "Gwen Stefani",
        /* 33, 28.7M */ "Pink Floyd",
        /* 7, 48.9M */ "The Chainsmokers",
        /* 17, 32.4M */ "The Marías",
        /* 37, 27.4M */ { text: "Charli xcx", aliases: ["Charli"] },
        /* 8, 41.0M */ "Diplo",
        /* 12, 34.8M */ "Nelly Furtado",
        /* 5, 76.1M */ "Maroon 5",
        /* 20, 28.8M */ "PARTYNEXTDOOR",
        /* 5, 72.5M */ "J Balvin",
        /* 23, 27.3M */ "The Rolling Stones",
        /* 37, 25.5M */ "Megan Thee Stallion",
        /* 62, 24.3M */ "TV Girl",
        /* 11, 33.7M */ "Daryl Hall & John Oates",
        /* 14, 29.8M */ "Lil Uzi Vert",
        /* 9, 35.7M */ "Ty Dolla $ign",
        /* 5, 60.7M */ "Sabrina Carpenter",
        /* 14, 29.3M */ "Billy Joel",
        /* 9, 35.1M */ "Pharrell Williams",
        /* 12, 30.5M */ "PinkPantheress",
        /* 6, 44.9M */ "DJ Snake",
        /* 14, 29.3M */ "KATSEYE",
        /* 26, 25.5M */ "Lorde",
        /* 5, 56.9M */ "Justin Timberlake",
        /* 16, 27.8M */ "Sade",
        /* 6, 42.4M */ "Eagles",
        /* 15, 27.5M */ "Aerosmith",
        /* 16, 26.4M */ "Tory Lanez",
        /* 41, 22.9M */ "The Beach Boys",
        /* 9, 31.3M */ "Tiësto",
        /* 6, 39.9M */ "J. Cole",
        /* 14, 26.6M */ "Kid Cudi",
        /* 8, 33.7M */ "Cardi B",
        /* 123, 20.9M */ "Mitski",
        /* 24, 23.5M */ "Foo Fighters",
        /* 6, 39.1M */ "Twenty One Pilots",
        /* 64, 21.1M */ "Mac DeMarco",
        /* 27, 22.9M */ "Amy Winehouse",
        /* 10, 28.7M */ "Timbaland",
        /* 193, 20.3M */ "David Bowie",
        /* 43, 21.1M */ "The Smiths",
        /* 5, 44.6M */ "Wiz Khalifa",
        /* 14, 25.2M */ "Joji",
        /* 21, 22.8M */ "beabadoobee",
        /* 8, 29.8M */ "Macklemore",
        /* 5, 40.5M */ "Hozier",
        /* 4, 55.8M */ "Chris Brown",
        /* 4, 55.7M */ "Miley Cyrus",
        /* 36, 19.9M */ "Clairo",
        /* 47, 19.3M */ "Weezer",
        /* 12, 23.9M */ "The Cure",
        /* 4, 53.6M */ "Halsey",
        /* 9, 26.0M */ "Tears For Fears",
        /* 4, 52.6M */ "Zara Larsson",
        /* 8, 27.6M */ "Bee Gees",
        /* 55, 18.6M */ "Deftones",
        /* 4, 49.2M */ "JENNIE",
        /* 9, 25.2M */ "Panic! At The Disco",
        /* 4, 48.5M */ "USHER",
        /* 7, 28.6M */ "Daft Punk",
        /* 5, 37.1M */ "Ravyn Lenae",
        /* 16, 21.1M */ "Zedd",
        /* 6, 30.4M */ "Young Thug",
        /* 10, 23.2M */ "Conan Gray",
        /* 8, 25.5M */ "Tinashe",
        /* 4, 43.7M */ "Swae Lee",
        /* 6, 29.4M */ "BTS",
        /* 13, 20.5M */ "BigXthaPlug",
        /* 7, 25.9M */ "GIVĒON",
        /* 75, 16.9M */ "The Strokes",
        /* 21, 18.7M */ "Muse",
        /* 6, 28.1M */ "Kings of Leon",
        /* 4, 39.7M */ "Elvis Presley",
        /* 8, 23.3M */ "Keane",
        /* 34, 17.2M */ "Fetty Wap",
        /* 7, 24.7M */ "Florence + The Machine",
        /* 8, 23.1M */ "Brent Faiyaz",
        /* 13, 19.5M */ "Mazzy Star",
        /* 4, 38.5M */ "Snoop Dogg",
        /* 4, 38.1M */ "Gracie Abrams",
        /* 12, 19.6M */ "Migos",
        /* 7, 23.7M */ "Bryson Tiller",
        /* 3, 72.6M */ "KAROL G",
        /* 12, 19.0M */ "blink-182",
        /* 3, 63.8M */ "Wham!",
        /* 11, 19.3M */ "Omar Apollo",
        /* 8, 21.7M */ "Bob Marley & The Wailers",
        /* 52, 15.7M */ "Hans Zimmer",
        /* 8, 21.6M */ "KPop Demon Hunters Cast",
        /* 16, 17.8M */ "KISS",
        /* 3, 57.7M */ "sombr",
        /* 8, 21.1M */ "Central Cee",
        /* 6, 24.7M */ "Shaggy",
        /* 3, 56.8M */ "Rauw Alejandro",
        /* 47, 15.1M */ "Jeff Buckley",
        /* 8, 20.1M */ "Imogen Heap",
        /* 19, 16.6M */ "The Smashing Pumpkins",
        /* 3, 51.6M */ "Imagine Dragons",
        /* 35, 15.1M */ "fun.",
        /* 3, 50.6M */ "Khalid",
        /* 22, 15.8M */ "Phoebe Bridgers",
        /* 11, 17.9M */ "Yeat",
        /* 4, 32.4M */ "Tove Lo",
        /* 6, 22.4M */ "Måneskin",
        /* 10, 18.0M */ "BLACKPINK",
        /* 3, 45.8M */ "OneRepublic",
        /* 8, 18.9M */ "MGMT",
        /* 10, 17.8M */ "Creed",
        /* 4, 29.4M */ "Fall Out Boy",
        /* 6, 21.5M */ "ILLIT",
        /* 9, 17.9M */ "Sexyy Red",
        /* 4, 29.3M */ "Major Lazer",
        /* 5, 24.0M */ "AFROJACK",
        /* 19, 15.2M */ "GloRilla",
        /* 7, 19.0M */ "My Chemical Romance",
        /* 3, 40.6M */ "Flo Rida",
        /* 9, 17.4M */ "LE SSERAFIM",
        /* 6, 20.4M */ "Macklemore & Ryan Lewis",
        /* 4, 27.9M */ "Swedish House Mafia",
        /* 6, 20.4M */ "5 Seconds of Summer",
        /* 3, 39.5M */ "Selena Gomez",
        /* 19, 14.7M */ "Cage The Elephant",
        /* 5, 22.7M */ "Rex Orange County",
        /* 3, 39.2M */ "Jennifer Lopez",
        /* 22, 14.1M */ "NewJeans",
        /* 28, 13.7M */ "Suki Waterhouse",
        /* 9, 16.7M */ "The Lumineers",
        /* 5, 22.3M */ "EJAE",
        /* 4, 26.3M */ "TOTO",
        /* 3, 38.6M */ "John Lennon",
        /* 4, 26.2M */ "DaBaby",
        /* 4, 25.7M */ "Vance Joy",
        /* 3, 37.4M */ "The Kid LAROI",
        /* 3, 37.3M */ "Miguel",
        /* 3, 36.2M */ "Noah Kahan",
        /* 3, 36.1M */ "Djo",
        /* 12, 14.7M */ "The Cardigans",
        /* 8, 16.3M */ "girl in red",
        /* 12, 14.5M */ "Addison Rae",
        /* 3, 34.6M */ "Gunna",
        /* 3, 34.5M */ "JHAYCO",
        /* 4, 23.4M */ "Doechii",
        /* 3, 34.1M */ "Bon Jovi",
        /* 6, 17.8M */ "Ella Fitzgerald",
        /* 8, 15.7M */ "Chief Keef",
        /* 6, 17.8M */ "M83",
        /* 7, 16.4M */ "bôa",
        /* 3, 32.9M */ "Lil Baby",
        /* 6, 17.5M */ "Ryan Lewis",
        /* 8, 15.2M */ "JID",
        /* 6, 17.3M */ "F1 The Album",
        /* 5, 18.8M */ "Cyndi Lauper",
        /* 6, 17.1M */ "Foster The People",
        /* 4, 22.2M */ "Marvin Gaye",
        /* 4, 22.2M */ "Robin Schulz",
        /* 6, 16.9M */ "Skepta",
        /* 19, 12.1M */ "Soundgarden",
        /* 5, 18.3M */ "Bonnie Tyler",
        /* 4, 21.5M */ "Earth, Wind & Fire",
        /* 2, 126.2M */ "Justin Bieber",
        /* 26, 11.0M */ "Sublime",
        /* 12, 12.7M */ "Flo Milli",
        /* 5, 17.9M */ "Beach House",
        /* 5, 17.9M */ "Stromae",
        /* 4, 20.5M */ "Jeremih",
        /* 2, 90.0M */ "Sia",
        /* 5, 17.7M */ "Rick Ross",
        /* 5, 17.6M */ "Jhené Aiko",
        /* 4, 20.0M */ "Lynyrd Skynyrd",
        /* 6, 15.8M */ "Hotel Ugly",
        /* 4, 20.0M */ "The Fray",
        /* 18, 11.0M */ "Pyotr Ilyich Tchaikovsky",
        /* 4, 19.6M */ "Gym Class Heroes",
        /* 3, 26.4M */ "ROSALÍA",
        /* 4, 19.5M */ "Summer Walker",
        /* 2, 68.6M */ "Daddy Yankee",
        /* 5, 16.7M */ "Ms. Lauryn Hill",
        /* 4, 18.9M */ "REI AMI",
        /* 5, 16.6M */ "Bon Iver",
        /* 10, 12.2M */ "MARINA",
        /* 2, 60.6M */ "Post Malone",
        /* 4, 18.5M */ "HUNTR/X",
        /* 3, 25.0M */ "El Alfa",
        /* 3, 25.0M */ "Lily-Rose Depp",
        /* 5, 15.9M */ "Steve Aoki",
        /* 7, 13.4M */ "Alice In Chains",
        /* 2, 55.5M */ "Sam Smith",
        /* 5, 15.8M */ "Blondie",
        /* 4, 18.1M */ "AUDREY NUNA",
        /* 2, 55.1M */ "Shawn Mendes",
        /* 3, 24.1M */ "Lola Young",
        /* 2, 53.9M */ "Linkin Park",
        /* 13, 10.6M */ "Blood Orange",
        /* 3, 23.7M */ "T-Pain",
        /* 11, 10.9M */ "Wheatus",
        /* 3, 23.5M */ "Limp Bizkit",
        /* 6, 14.1M */ "TWICE",
        /* 2, 49.1M */ "Brenda Lee",
        /* 3, 23.1M */ "ROSÉ",
        /* 6, 13.6M */ "EsDeeKid",
        /* 13, 10.2M */ "Pierce The Veil",
        /* 4, 17.1M */ "Labrinth",
        /* 2, 45.8M */ "50 Cent",
        /* 12, 10.2M */ "Pixies",
        /* 8, 11.7M */ "Ricky Montgomery",
        /* 6, 13.3M */ "Icona Pop",
        /* 3, 22.3M */ "a-ha",
        /* 5, 14.4M */ "Latto",
        /* 2, 42.5M */ "The Ronettes",
        /* 3, 21.5M */ "De La Soul",
        /* 5, 14.4M */ "Baby Keem",
        /* 6, 12.9M */ "Ben E. King",
        /* 5, 14.2M */ "Indila",
        /* 4, 16.2M */ "Lil Tecca",
        /* 2, 40.4M */ "Dominic Fike",
        /* 7, 11.6M */ "King Von",
        /* 7, 11.5M */ "Franz Ferdinand",
        /* 7, 11.2M */ "Eyedress",
        /* 4, 15.7M */ "Sixpence None The Richer",
        /* 4, 15.6M */ "Wizkid",
        /* 9, 9.9M */ "The Cars",
        /* 9, 9.9M */ "Cults",
        /* 3, 19.6M */ "Led Zeppelin",
        /* 7, 10.8M */ "The Mamas & The Papas",
        /* 4, 15.0M */ "Yebba",
        /* 12, 2.2M */ "underscores",
        /* 45, 1.3M */ "Jane Remover",
        /* moved up by Azim */ "Frost Children",
      ]),
      // Rare: 739 artists
      ...tier("rare", [
        "070 Shake", "100 gecs", "10cc", "2 Chainz", "24kGoldn", "3OH!3", "4 Non Blondes", "42 Dugg",
        "6arelyhuman", "6LACK", "9lives", "A Boogie Wit da Hoodie", "A$AP Ferg", "A-Trak", "adore",
        "Adrianne Lenker", "Adèle Castillon", "aespa", "Air", "Al Green", "Alan Menken", "Alec Benjamin",
        "Alesso", "Alex G", "Alex Turner", "Alex Warren", "alex_g_offline", "Alexandra Stan", "Alice Deejay",
        "Alicia Keys", "All Time Low", "Alok", "Alphaville", "alt-J", "AlunaGeorge", "Amaarae",
        "Amanda Seyfried", "America", "American Football", "Anderson .Paak", "Andrew Choi",
        "Andrew Lloyd Webber", "Angèle", "Anitta", "Anne-Marie", "Annie Lennox", "Antonio Vivaldi",
        "Antonín Dvořák", "Aqua", "AronChupa", "Artemas", "Asha Bhosle", "Ashley Lilley", "AURORA", "Avicii",
        "Avril Lavigne", "Axwell", "Ayesha Erotica", "B.o.B", "Baby Tate", "BABYMETAL", "BABYMONSTER",
        "Bad Gyal", "Bad Omens", "Bakermat", "BANNERS", "Barrett Wilbert Weed", "Basement", "Basement Jaxx",
        "Bassvictim", "Bastille", "bbno$", "Beach Bunny", "Beach Weather", "Bebe Rexha", "Beck",
        "bees & honey", "Belinda Carlisle", "Ben Platt", "BENNETT", "Benson Boone", "Berlin Philharmonic",
        "BIA", "Big Mountain", "Big Sean", "Big Thief", "Bigflo & Oli", "Bill Withers", "Billy Idol",
        "Bipolar Sunshine", "Bizarrap", "BJ Lips", "Björk", "Björn Skifs", "Black Box Recorder",
        "Black Dresses", "Black M", "Black Sabbath", "Bleachers", "Blue Swede", "Blur", "Bo Burnham",
        "Bob Dylan", "Bob Sinclar", "Bobby Darin", "Boney M.", "Bootie Brown", "Bootsy Collins",
        "Bring Me The Horizon", "Bronski Beat", "Brray", "Buckshot", "Busta Rhymes", "BØRNS", "C418",
        "cade clair", "CAKE", "CAMELPHAT", "Cannons", "Capital Cities", "Car Seat Headrest",
        "Caroline Polachek", "Carpenters", "Cascada", "Cassie", "Cast of Mamma Mia! The Movie", "Cavetown",
        "Cece Natalie", "Ceechynaa", "CeeLo Green", "Chance the Rapper", "Charles Aznavour", "Charlie Puth",
        "Chase Atlantic", "Chencho Corleone", "Cher", "Cherub", "Chet Baker", "CHIC", "Chris Isaak",
        "Chris Lake", "Christina Aguilera", "Christine Baranski", "Chrystal", "Ciara", "City Girls", "CJ",
        "Clams Casino", "Claude Debussy", "Clean Bandit", "Coco & Clair Clair", "Cocteau Twins", "Coolio",
        "CORTIS", "Coyote Theory", "Creedence Clearwater Revival", "Creepy Nuts", "Cris MJ",
        "Crosby, Stills, Nash & Young", "Crowded House", "Crystal Castles", "Crystal Waters", "Culture Club",
        "cupcakKe", "Current Joys", "Cutting Crew", "Cynthia Erivo", "Céline Dion", "D-Block Europe", "D.O.D",
        "d00mscrvll", "d4vd", "Danny Brown", "Danny Chung", "Danny Ocean", "Dave", "Dave Stewart", "Daya",
        "Dazey and the Scouts", "Dead Calm", "Declan McKenna", "DECO*27", "Del The Funky Homosapien",
        "Demi Lovato", "Dent May", "Denzel Curry", "Deorro", "Depeche Mode", "Descemer Bueno",
        "Destiny's Child", "Destroy Boys", "DEV", "Dexys Midnight Runners", "Diana Ross", "Diddy", "Dido",
        "Dimitri Vegas & Like Mike", "Dirty Heads", "Disciples", "Disclosure", "Disco Lines", "Disturbed",
        "DJ Khaled", "DMX", "DNCE", "dodie", "Dom Dolla", "Don McLean", "Don Omar", "Dove Cameron", "Dr. Dog",
        "Dragonette", "Dream Theater", "Duke Dumont", "Duke Ellington", "DVBBS", "Dylan Brady",
        "Earl Sweatshirt", "Eartha Kitt", "Edward Maya", "El Cherry Scom", "Eladio Carrion", "Elderbrook",
        "Elyanna", "Eminem", "Emmy Rossum", "Enrique Iglesias", "Enur", "Erykah Badu", "Estelle", "Ethel Cain",
        "Etta James", "Eurythmics", "Evanescence", "Eve", "fakemink", "Far East Movement", "Farruko",
        "Father John Misty", "Faye Webster", "Feid", "felix jaehn", "Feng", "Fergie", "Fiona Apple", "FISHER",
        "Fitz and The Tantrums", "flipturn", "Flume", "Flyleaf", "Fontaines D.C.", "Fountains Of Wayne",
        "Francis Cabrel", "Frankie Valli", "Franz Schubert", "Free Throw", "French Montana",
        "Frou Frou", "Frédéric Chopin", "Fugees", "Fujii Kaze", "Galantis", "Gary Jules", "Gente De Zona",
        "George Harrison", "George Martin", "Gerard Butler", "Gerry Rafferty", "Gesaffelstein", "Ghost",
        "Gigi Perez", "Ginuwine", "Giuseppe Verdi", "Glass Animals", "Gloria Gaynor", "Gotye",
        "Gregory Alan Isakov", "Grey", "Grimes", "GROUPLOVE", "Gucci Mane", "Gunter Kallmann Choir",
        "Gustav Holst", "Guy Sigsworth", "H.E.R.", "H3adband", "Haddaway", "Hailee Steinfeld", "Hanumankind",
        "Harold Budd", "Harry Belafonte", "Hatsune Miku", "HAYLA", "Hayley Williams", "Her's",
        "Herbert von Karajan", "Hippie Sabotage", "Hole", "Hollywood Undead", "Hot Mulligan", "HR", "HUGEL",
        "Hugh Jackman", "i don't like mirrors", "Ice Spice", "IDK", "ILLENIUM", "it's murph", "ITZY", "IVE",
        "ivri", "Ivy Queen", "j-hope", "Jack Harlow", "Jamie Foxx", "Janelle Monáe", "Jason Derulo",
        "Jay Rock", "Jazzy", "Jean-Jacques Goldman", "Jem Cooke", "Jess Glynne", "Jessie J", "Jet",
        "Jian Wang", "Jim Croce", "Jimi Hendrix", "JISOO", "Joan Jett & the Blackhearts", "Joey Bada$$",
        "Joey Valence & Brae", "Johann Sebastian Bach", "Johannes Brahms", "John + Jane Q. Public",
        "John Martin", "John Mayer", "John Powell", "Jonas Blue", "Jordana", "Jorja Smith", "Journey",
        "Jowell & Randy", "Joy Again", "JT", "Juicy J", "Julia Wolf", "Julie Walters", "Jung Kook", "Jungle",
        "Justice", "JUVENILE", "K.Flay", "Kaliii", "Kate Bush", "Katrina & The Waves", "Katya Lel",
        "KAYTRANADA", "Keala Settle", "Kehlani", "Kellin Quinn", "Kelly Clarkson", "Kelly Rowland",
        "Kenshi Yonezu", "kensuke ushio", "Keri Hilson", "KEVIN WOO", "KHEA", "Kiki Dee", "Kim Petras",
        "Kimbra", "King Harvest", "Kishore Kumar", "KK", "Kodak Black", "Konshens", "Kool & The Gang",
        "Kordhell", "Korn", "Kygo", "Kylie Minogue", "L.V.", "La Bouche", "La Femme", "La Roux", "Labi Siffre",
        "Lang Lang", "Laurence O'Keefe", "Lay Bankz", "Le Tigre", "Lenny Kravitz", "Leon Thomas",
        "Leonard Bernstein", "Lesley Gore", "Leslie Odom Jr.", "Lil Darkie", "Lil Jon", "Lil Nas X",
        "Lil Texas", "Lil Yachty", "Lily Allen", "Lin-Manuel Miranda", "Lit", "Lithe", "Little Dragon",
        "Little Sis Nora", "Lizzo", "Lizzy McAlpine", "LMFAO", "Logic", "London Philharmonic Orchestra",
        "London Symphony Orchestra", "Lord Huron", "Louis Armstrong", "Lovejoy", "LOVELI LORI",
        "Loving Caliber", "Lucenzo", "Lucky Daye", "Ludacris", "Luiz Bonfá", "Lupe Fiasco", "Lustra", "Lyanno",
        "Lykke Li", "M.I.A.", "MAGIC!", "Majid Jordan", "Mandy Moore", "Manu Chao", "Marcy Playground",
        "Maren Morris", "Mariah the Scientist", "Marina and The Diamonds", "Mark Morrison", "Mark Ronson",
        "Martha Argerich", "Martin Solveig", "Mary J. Blige", "Masego", "Massive Attack", "Matisyahu",
        "Matt Maeson", "Matt Maltese", "Matt Sassari", "Mattel", "Mattyeux", "McCafferty", "Melanie Martinez",
        "Men I Trust", "MEOVV", "Mereba", "Meryl Streep", "Metric", "MF DOOM", "mgk", "Michael Bublé",
        "Michelle Williams", "Miho Hatori", "MIKA", "Mike Posner", "mikeeysmind", "Milky Chance",
        "Missy Elliott", "MK", "MNEK", "Modern Baseball", "Modjo", "MOLIY", "Mom Jeans.", "Monaleo",
        "Moneybagg Yo", "Monster High", "Mother Mother", "Mr. Probz", "Mr.Kitty", "Musical Youth", "MØ",
        "Naeleck", "Nancy Sinatra", "Nas", "nate sib", "Nayer", "Neckwav", "Neil Diamond", "Neil Young",
        "Nelly", "Neneh Cherry", "Neon Trees", "Nettspend", "Neutral Milk Hotel", "New Order",
        "Nick Cave & The Bad Seeds", "Nightcrawlers", "NIKI", "Nile Rodgers", "Nina Simone", "Nine Inch Nails",
        "No Doubt", "Nobu Woods", "Normani", "NOTION", "Oasis", "ODESZA", "Odetari", "Offset", "Oliver Tree",
        "Olivia Newton-John", "OMI", "One Direction", "Original Broadway Cast of Hamilton", "oskar med k",
        "Outkast", "Ozuna", "Ozzy Osbourne", "P!nk", "Passion Pit", "Patrick Watson", "Paul Anka", "Pearl Jam",
        "Penelope Scott", "Peso Pluma", "Peter, Paul and Mary", "Phantogram", "Phil Collins",
        "Philharmonia Orchestra", "Phillipa Soo", "Pierce Brosnan", "Pinegrove", "Plain White T's",
        "Polo & Pan", "Pomme", "Poolside", "Poppy Baskcomb", "Portishead", "Portugal. The Man", "ppcocaine",
        "Prince", "princess paparazzi", "Project Pat", "Purple Disco Machine", "Pusha T", "R.E.M.",
        "Rachel McDowall", "Rae Sremmurd", "Rage Against The Machine", "Rainbow Kitten Surprise",
        "Ray Charles", "Ray Dalton", "RAYE", "Red Velvet", "Redbone", "Rema", "Renée Elise Goldsberry",
        "Richy Mitch & The Coal Miners", "Rick Astley", "Rick Springfield", "Rico Ace", "Rico Nasty",
        "Rio Romeo", "Ritchie Valens", "RM", "Roar", "Rob Zombie", "Robin Thicke", "Robyn", "Rockwell",
        "Roses Gabor", "Route 94", "Roy Orbison", "Royal Philharmonic Orchestra", "Ruki Vverh!",
        "Rupert Holmes", "Rush", "Rusted Root", "Ruth B.", "Ryan McCartan", "RÜFÜS DU SOL", "Saint Avangeline",
        "Saja Boys", "Salaam Remi", "salvia palth", "Sam Cooke", "Sam Feldt", "samUIL Lee", "Santigold",
        "saraunh0ly", "ScHoolboy Q", "Sean Kingston", "Sean Paul", "Seeb", "SEREBRO", "Sergei Rachmaninoff",
        "Sevek", "Shaan", "Shankar-Ehsaan-Loy", "Shaun Ryder", "She & Him", "Shouse", "SIDEPIECE",
        "Sidney Gish", "sign crushes motorist", "SiR", "Sir Chloe", "Sir Mix-A-Lot", "skyemane", "Skylar Grey",
        "Slipknot", "Slow Pulp", "Slowdive", "Smash Mouth", "SNAP!", "Snow Patrol", "Sonder", "Sonique",
        "Sonny & Cher", "Sonny Fodera", "Soulja Boy", "Spice Girls", "Spin Doctors", "Stellan Skarsgård",
        "Steve Miller Band", "Stevie Wonder", "Sting", "Strawberry Guy", "Stunna Girl", "Sufjan Stevens",
        "Supertramp", "Surf Curse", "Survivor", "SYML", "t.A.T.u.", "T.I.", "Tainy", "Talking Heads",
        "Tally Hall", "Tammi Terrell", "Taye Diggs", "Tazzy", "Tego Calderón", "Tems",
        "The All-American Rejects", "The American Dawn", "The Animals", "The Basement Boys", "The Cataracs",
        "The Clash", "The Dare", "The Daughters Of Eve", "The Everly Brothers", "The Foundations",
        "The Front Bottoms", "The Goo Goo Dolls", "The Hellp", "The Internet", "The Kinks", "The La's",
        "The Last Shadow Puppets", "The Little Dippers", "The Living Tombstone", "The Magician",
        "The Magnetic Fields", "The Monkees", "The Notorious B.I.G.", "The Offspring", "The Rah Band",
        "The Script", "The Sundays", "The Temptations", "The Turtles", "The Velvet Underground", "The Verve",
        "The Walters", "The White Stripes", "The Who", "Thee Sacred Souls", "Theory of a Deadman",
        "Three Days Grace", "Tiffany", "Tila Tsoli", "Timmy Trumpet", "Tina Turner", "Tina Weymouth",
        "Title Fight", "Tokischa", "Tom Odell", "TOOL", "Topic", "Train", "Trey Songz", "Trippie Redd",
        "Twista", "Tyga", "Vacations", "Van Morrison", "Vendredi sur Mer", "verana", "Victony", "Videoclub",
        "Vika Jigulina", "Vintage", "Violent Femmes", "VIOLENT VIRA", "Vundabar", "Waka Flocka Flame", "Wale",
        "Wallows", "wave to earth", "Weyes Blood", "Whitney Houston", "will.i.am", "WILLIS", "WILLOW",
        "Willy William", "Wisp", "WizTheMc", "Wolfgang Amadeus Mozart", "Woodkid", "Wyclef Jean",
        "X Ambassadors", "xaviersobased", "Ye", "Yeah Yeah Yeahs", "YOASOBI", "Young Miko", "Young Nudy",
        "Young the Giant", "yung kai", "Yung Lean", "YUNGBLUD", "Yuno Miles", "Zach Templar", "Zak Conner",
        "ZAYN", "Zaz", "ZZ Top", "Ñengo Flow", "Öwnboss", "落日飛車 Sunset Rollercoaster",
      ]),
      // Deep cut: 1396 artists
      ...tier("legendary", [
        "2006WR", "24hrs", "311", "49th & Main", "50jittsteppa", "66samus", "6rxmeyy", "702", "79.5",
        "_BY.ALEXANDER", "A Flock Of Seagulls", "A Great Big Pile of Leaves", "A Place for Owls", "A. G. Cook",
        "A7S", "Aatig", "abandoned dog", "Abdul Cisse", "Abiotic", "Academy of Ancient Music",
        "Adjust the Sails", "Adrian Chafer", "Adrian Chandler", "Adrian Delgado", "AHEE", "Ahmed Spins",
        "Akano", "Akula", "Alex Brightman", "Alex Isley", "Alex Schor", "Alexander Rybak", "Alexis Roberts",
        "Alexis Weissenberg", "Alice et Moi", "Alice Lee", "Alice Phoebe Lou", "Alix Reid",
        "Aliyah's Interlude", "Alla Pugacheva", "AllStar Lee", "Alluvial", "Alxander Timchenko", "Aly & AJ",
        "Amadou & Mariam", "Amar", "Amarii", "Amber Coffman", "Ambrxse", "Amin Payne", "Aminé", "Amplitunez",
        "Anarbor", "Anders Ulrich", "Andre Kostelanetz", "Andrea Bejar", "Andrew Garfield", "Andrew Spencer",
        "André 3000", "angel vox", "Angèle Dubeau", "Ani Klang", "Anna Bessi", "anna luna", "Anna Wise",
        "Anri", "Anson Long-Seabra", "Anson Seabra", "Antoine Karacostas", "Antonin Herbeck", "Antonio Greco",
        "Antônio Carlos Jobim", "Anycia", "AP The Plan", "Arcade Fire", "Arcadian", "Archspire",
        "Ariel Martin", "Arm's Length", "Army Of Lovers", "ARTBAT", "Arvo Pärt", "Ash", "ash tuesday",
        "asteria", "Audiotree", "Auli'i Cravalho", "Autoheart", "Avenoir", "Avi Snow", "Axzured", "Ayah Marar",
        "Ayo & Teo", "AYO SK3TCH", "AZ Chike", "Azealia Banks", "B. Swanson Quartet", "babyjupe",
        "Backflip Studios", "Bad Brains", "Bad Nerves", "BADBADNOTGOOD", "BadKidsGoodPeople", "Baird",
        "Bananarama", "Bankroll Freddie", "Barbara Mason", "Barry Manilow", "Bay Faction", "BC Willz", "BEAM",
        "Bear Ghost", "Beatgees", "Beetlejuice Original Broadway Cast Recording Ensemble", "Bell Biv DeVoe",
        "Bernadette Carroll", "best dad ever", "Betsy", "Bettye LaVette", "Between The Buried And Me",
        "Bibi Rum", "biblemami", "BICEP", "Big Freedia", "Big Grip", "Big K.R.I.T.", "Big L", "Bilal",
        "Bill Lee", "Billie Holiday", "Billy Craven", "Bishop Briggs", "Bits of Alan", "Biz Markie",
        "BJ Lips HDD", "Black Coffee", "Black Country, New Road", "Bladee", "Blair Muir", "Blanks",
        "Blasterjaxx", "Blind Monkey", "bloom effect", "Blossom Dearie", "Blue Foster", "Blue Nature",
        "Bobby Day", "Bobby McFerrin", "Bon Entendeur", "Bone Thugs-N-Harmony", "Booboo Stewart",
        "Born Without Bones", "Boss Eisley", "boygenius", "Branchez", "Breakbot", "Brie Larson",
        "Brittany Bindrim", "Brond", "Brothel in Belize", "Bruce Reitherman", "Buckets", "Bud Powell",
        "Buddah Bless", "Buddy Rich And His Sextet", "Budman.", "Bulé", "BURNOUT SYNDROMES", "BURNS",
        "Béatrice Dupont", "bülow", "Cafe Music BGM channel", "Cages", "Cam'ron", "Cameron Boyce",
        "Camille Saint-Saëns", "Camo!", "Camping In Alaska", "Cap'n Jazz", "capella", "Carl Czerny",
        "Carl Douglas", "Carlo Colombara", "Carly Simon", "Carmen Giannattasio", "Carolina Liar",
        "Carrick Moore Gerety", "Casa Di", "Casa Noir", "Cass Elliot", "cassö", "Caswell",
        "Catherine Zeta-Jones", "Caving", "Cedric Gervais", "Celeste", "Chael Produciendo", "Chandler Kinney",
        "Channel Tres", "Chantal Andranian", "Charles Bradley", "Charles Mingus", "Charlie Parker",
        "Charlotte Day Wilson", "Charmer", "Charmian Carr", "Chase Icon", "Che Ecru", "Chef Boy", "Cheryl",
        "Cheryl Freeman", "Chico Rose", "China Anne McClain", "Chino Grande", "Chloe Elise", "Chloe x Halle",
        "Choir and Orchestra Charlie Steinmann", "Choir of King's College, Cambridge", "Chorus - Mulan",
        "Chris Martin", "Christoph Eschenbach", "Christopher Jackson", "Chubby Checker", "Chxrry",
        "Chyna Doll", "ciaffa", "Cicada VHS", "City Spud", "Claire Laffut", "Clara Luciani", "Claude François",
        "Claudia Leitte", "Claudio Abbado", "Clea Vincent", "Cleve Asbury", "Cobrah", "Coffee Stain", "COIN",
        "Colby O'Donis", "Cole Hokua", "Cole Wild", "Colin Firth", "Colman Domingo",
        "Columbia Symphony Orchestra", "Com Truise", "Concrete Boys", "Conrad Sewell", "Consequence",
        "Constance Power", "Coralie Clement", "Cordae", "Coro Costanzo Porta", "CORPSE", "corruptme", "COSKO",
        "Count Basie", "Coupe", "Courtney Love", "Cristoph", "Crywank", "Cumbiafrica", "Cœur De Pirate",
        "D.O.E.", "Dads", "Dakota", "Damo10Kk", "Dan E.T.", "Dana Williams", "dandelion hands",
        "Daniel Balavoine", "Daniele Gaither", "Danjalé", "Danny End the Dictators", "Danny L Harle", "Darude",
        "Daughter", "Dave Matthews Band", "Daveed Diggs", "David Arnold",
        "David Bowie & The Spiders From Mars", "Day Lee", "DC THE DON", "Dc2trill", "Death",
        "Death Cab for Cutie", "Deidre Goodwin", "Delli Boe", "Delta Sleep", "Delusional Days", "Demo",
        "Denise Faye", "Denise Julia", "Dennis Brown", "Dennis Kruissen", "Dennis Quin", "dentist",
        "Derek & The Dominos", "Dess Dior", "Diana Gordon", "Diana Gurtskaya", "Diego Maccagnola", "DigBar",
        "Dikembe", "Dion", "Dion & The Belmonts", "Discobitch", "ditto", "Dizzy Gillespie", "DJ BEATCOIN",
        "DJ Fresh", "DJ Gotta", "Dj Katya Guseva", "DJ Khalil", "DJ Premier", "DJ SARKE", "DJ Shaan",
        "DJ Vybeout", "DJ ZUP RAlii", "Dmitri Shostakovich", "Dmitry Yablonsky", "Doc Backer", "Dody6",
        "Dominic Cooper", "Donna Summer", "Donny Osmond", "DPACHECO", "DPR IAN", "Dr Packer", "Draft Day",
        "Drax Project", "Dream Widow", "Dream, Ivory", "Dreamer Isioma", "DREAMERS", "Dreamshade", "Drew Love",
        "Duo Blanc & Noir", "Duo Crommelynck", "Duo d'Accord", "DuoKeira Piano Duo", "Durand Jones", "Dwele",
        "DyCy", "Dyer", "Dylan Playfair", "Dyro", "Dzeko", "E-40", "Easy Honey", "Ecco2k", "Echoes",
        "Edison Lighthouse", "Egg", "Ekali", "Ekaterina Chtchelkanova", "El Guincho", "Elias", "Eliza Rose",
        "Elle McLemore", "Ellen May", "Else", "elude", "Elvis Depressedly", "Emerson, Lake & Palmer",
        "Emile Pandolfi", "Emma Stone", "EMPIRICAL", "Empress Of", "empty parking lot", "Endor",
        "ENEMY AC130 ABOVE", "Engelbert Humperdinck", "ENU (AU)", "Eric Bellinger", "ericdoa",
        "Erick the Architect", "Erik Loo", "ero808", "Essosa", "Ethan Fields", "Eugy Official",
        "Eurobeat Brony", "Eurotripp", "Evalyn", "Eve", "Everybody's Worried About Owen",
        "Everything But The Girl", "Evgeny Kissin", "EVVAN", "Excision", "Eye Candy", "Fake Tides", "Falco",
        "fallen angel", "Fana Hues", "fawn burke", "Fazıl Say", "fedo DJ", "Feenixpawl", "Felix Mendelssohn",
        "femdot.", "Fetch Tiger", "FIFTY FIFTY", "findnothing", "Fish Go Deep", "Flavien Berger",
        "Flawed Mangoes", "Flight Patterns", "Flipmode Squad", "Florent Mothe", "Florina", "Floter!",
        "Floyd Whitaker", "Flyboy Jetty", "Football, Etc.", "forlorn", "Forrest Hill ", "fortaliax",
        "Four Tops", "Foxes", "foxtails", "Foxy Brown", "Fractalize", "Francesco Pasqualotto",
        "Francesco Yates", "Frankie Cosmos", "Franz Liszt", "Françoise Hardy", "Frat Mouse", "Freddy Loeb",
        "Freedom Fry", "friendly to crows", "Frisky Risk", "Full Tac", "Gabbo", "gabby start",
        "Gabriella Flores", "Gael Garcia Bernal", "GAMPER & DADONI", "Gan Gou", "Gang of Youths",
        "Gangsta Boo", "Ganja White Night", "Gary Lucas", "General Shrubs", "Genia", "George Gershwin",
        "Georgi Kay", "Giampaolo Pasquile", "Gillian Hills", "Girl Ray", "Girlfriends", "Gisèle Andranian",
        "GLC", "GMY Ville", "Godsmack", "Good Sleepy", "GoodBooks", "GoonRock", "Goose house", "Gordon Tracks",
        "Grant Steller", "Great Gable", "Gregory Isaacs", "Grindol", "GRLwood", "Guthrie Govan",
        "Guy Lukowski", "Guz", "h3artcrush", "Hairpin", "Haken", "Hal Walker", "Hannah Williams",
        "Happy Case Scenario", "Hardtekk", "Hayley Kiyoko", "Heems", "Helen's Bay", "hey, nothing",
        "Hi-Fi Set", "High School Musical Cast", "Hikaru Shirosu", "Hiko", "Hildir Svensson", "Hinds",
        "Hitta J3", "Hive", "Hollis", "HOLYCHILD", "homesick", "Honeyblood", "Hope Levy", "Horace Andy",
        "Hoshi", "Hospital Bracelet", "Hot Chocolate", "Hot Girl Meg", "Howard Ashman", "Hpsb", "HRXSTAL",
        "Hurricane Wisdom", "Hurts", "Hypnolove", "I DONT KNOW HOW BUT THEY FOUND ME", "I Monster",
        "i smile u smile", "I'm Glad It's You", "Ian McFarland", "Igor Sklyar", "Igorek", "Ikimonogakari",
        "iKON", "iLOVEFRiDAY", "Inkay2x", "Inner Circle", "Interplanetary Criminal", "INTERWORLD", "Into Surf",
        "Irfane", "Iron Butterfly", "It Looks Sad.", "Ivan Gough", "J Hus", "J.A.C. Redford",
        "Jack August", "Jack Black", "Jack Dine", "Jack White", "jackzebra", "Jade.", "JaidynAlexis",
        "Jake Pearce", "Jalen Ngonda", "James Brown", "James Brown & The Famous Flames", "James Levine",
        "Jane Krakowski", "Jank", "Janna Friske", "January Thompson", "Jared Dines", "Jasmine Cephas-Jones",
        "Jason Richardson", "Jasper Tygner", "Jauz", "javicanx", "JAWNY", "JB3", "Jeff Germita",
        "JEL: The Digital Dream Girl", "Jeremy Brown", "Jeremy Ng", "Jeremy Zucker", "Jerry Lee Lewis",
        "Jesediah", "Jesse Novak", "Jessica Keenan Wynn", "Jessie Mueller", "Jill Barber", "Jill Bogard",
        "Jim Beanz", "Jinu", "Jiwon", "Jodi Benson", "Joe Hisaishi", "John Cale", "John Coltrane",
        "John Parricelli", "John Ryan", "John Travolta", "Johnny Vulture", "Jon Batiste", "Jon Bellion",
        "Jonathan Groff", "Jordan Ward", "Jordan Whitlock", "JORDAZ", "Joriah Kwamé", "Josh Manuel",
        "Joy Division", "Joyce Jonathan", "Joyce Manor", "Juan José Chuquisengo", "Juan Tizol", "Juniore",
        "Just Brittany", "Justend", "Justus Frantz", "Jónsi", "K Shiday", "Kacy Hill", "Kaeshani", "Kal Banx",
        "Kalmi", "kamen!", "Kamo2700", "KARRAHBOOO", "Kassia", "Katherine Lynn-Rose", "Kathryn Stott",
        "Kayla Nicole", "KAYTRAMINÉ", "Kelsey Feral", "Kenny G", "Kero Kero Bonito", "Kerri Chandler",
        "Kerry Butler", "Kevin Klein", "Kevin Murphy", "Khatia Buniatishvili", "Kid Ink", "Kidd Kenn",
        "Kiiara", "Kimiko Glenn", "kimj", "Kindt", "Kingo Hamada", "Kirill Petrenko", "Kishi Bashi",
        "Kita Alexander", "Klingande", "kmoe", "Knxwledge", "KOKAYNA", "Kombinaciya", "KOPPY", "Korea Girl",
        "Kranium", "KrashOut", "Kreayshawn", "Kristen Bell", "Kristolyn Lloyd", "Kronan", "KSHMR",
        "Ku$h Drifter", "Kumi Koda", "Kurt Cobain", "Kyla", "KYLE", "Kyle Landry", "Kyle Richh",
        "L'Impératrice", "L.E.J", "La Dispute", "La Pietà", "LA Priest", "La Serenissima", "LaChanze",
        "Ladytron", "LaLion", "Lane Gang Wells", "Lastfragment", "late night drive home", "Laura Dreyfuss",
        "Laura Les", "Lauren Bennett", "Lavern", "Lazy Jay", "LCN!", "Lea Salonga", "Leah Greenhaus",
        "Leanna Firestone", "Ledbyher", "Lefty Gunplay", "Lei Swan", "Leith Ross", "les", "Les Chauds Lapins",
        "LES ESCROCS", "Les Frangines", "Lewis OfMan", "Ley Soul", "LF SYSTEM", "Libertad García Fonzi",
        "lil aaron", "Lil Godd", "lil hero", "Lil M.U.", "Lil Mama", "Lil Mariko", "Lil Reese", "Lilac",
        "Lilianne Coeverden", "Lillias White", "Lilo Key", "Limitlezz", "Lincoln", "Linda XO",
        "Lindsey Stamey", "Linked Horizon", "Lipps Inc.", "Liquid Stranger", "Little Richard", "Living Colour",
        "LIZ", "llanzellot", "Loane Coste", "Local Singles", "Lonely God", "Lookas", "Louis Lortie",
        "Louis Prima", "Lous and The Yakuza", "Loy Mendonsa", "LSD", "Lucas Dekker", "Lucy Dacus",
        "Luke Holland", "luvdosi", "Luísa Sobral", "LXNGVX", "Léa Paci", "MAB", "Mach-Hommy", "Machine Girl",
        "Macseal", "Madelyn Grant", "Magdalena Bay", "Magoo", "Makayla Lynn", "Manfred Mann", "maniia",
        "Mannie Fresh", "Manta", "Manus", "Marco Sollini", "Maretu", "Mareux", "Mari Kodama",
        "Marie Madeleine", "Marietta", "Marissa O'Donnell", "MaRLo", "Marlon Magnée", "Marluxiam", "MARTIAL!",
        "Martin Jones", "Martina Topley-Bird", "Mary Lambert", "Matt Skelton", "Matt Squire", "Matthew Koma",
        "Matthew Wilder", "Maude Latour", "Maurice Ravel", "Maurizio Pollini", "MAX DIAZ", "Max Roach",
        "Maxine Nightingale", "Mazy", "Maëlle", "MC Solaar", "Mc Staff", "Mechatok", "Mediavolo", "mei ehara",
        "MeloMance", "Memento Mori", "Merchant Ships", "mercury", "Mesa & Boss", "METRI", "Metro Voices",
        "Metro Voices London", "Michael Andrews", "Michael Cera", "Michael Cera Palin", "Michael Drislane",
        "Michael Finnissy", "Michael Francis", "Michael Jones", "Michael Sembello", "Michelle Branch",
        "Mick Jagger", "Mickey & Sylvia", "Midwest December", "Miel De Montagne", "miercoles", "Mika Montag",
        "MIKE", "Mike Faist", "Miki Matsubara", "Mikky Ekko", "Mila J", "Mila Josef", "Mild High Club",
        "Mindless Self Indulgence", "Mintd", "Miracle Musical", "MMY Ash", "Mo Beats", "Modest Mouse",
        "Moe Shop", "Moisés Nieto", "Mojave 3", "Molchat Doma", "Momo Kodama", "Monica Barbaro", "Monty",
        "Moonshine", "Moose Blood", "Moral", "MOTi", "Mougleta", "Mouloudji", "Mountain", "Mousse T.",
        "Movements", "Mozart Opera Rock", "Mr Eazi", "Mr. Oizo", "Ms Krazie", "Mud Whale", "Muddy Monk",
        "Muhnday", "Mungo Jerry", "Murat Nasyrov", "Murray Perahia", "Mustafa", "Mya Harrison", "Myaap",
        "Mystikal", "NAAR (US)", "Naila", "Nakama", "Naked Eyes", "Namika", "Nash Rly", "Nassi", "Natali",
        "Natasja", "NAYEON", "NEIL FRANCES", "Nevada", "Nevin", "Nevve", "New Beat Fund", "New Husband",
        "New York Philharmonic", "NewDad", "NextYoungin", "Ngahere Wafer", "Nia Monét", "Nicky Romero", "Nico",
        "Nicolas Economou", "Nicxletina", "Night Tales", "NIGHTMARE", "Nikki Natural", "Niko Sitaras",
        "nilöwh.", "nimphia", "Nimstarr", "Niyah DeNae", "NO STATIC", "no.way.out", "NO1-NOAH",
        "Noah Nolastname", "Noise Star", "Noizu", "nvrrest", "NX!ZE", "NxWorries", "Nyaruach", "NYNE", "Nyv",
        "Oakwood", "Oatmilkandcodeine", "Oberhofer", "Obey Me!", "Obey Me! Boys", "Obskür", "Oceano",
        "Oceans Ate Alaska", "Odd Future", "Of Mice & Men", "ok", "ok cuddle", "Okieriete Onaodowan",
        "Okthxbb", "Ol' Dirty Bastard", "Ola Englund", "Olga Bordas", "Olivia", "Oolong Black",
        "Oracle Sisters", "Orchestral Manoeuvres In The Dark", "Origami Angel",
        "Original Broadway Cast of Dear Evan Hansen", "ORION", "Os Quatro e Meia", "Oso Oso", "Ouroboros",
        "Oyatan", "P-Lo", "Pale Jay", "Panama", "Panucci's Pizza", "Paradis", "Paris Combo", "Park National",
        "Parkway Drive", "Parson James", "Passion Parade", "Pastel Ghost", "Pat Metheny Group",
        "Patrick Carney", "Patrick Wilson", "Paul Elstak", "Paul Wall", "Pavement", "Peach Pit",
        "Peach Tree Rascals", "Peaches & Herb", "Pearce Joza", "Peen", "Peggy Gou", "pennines",
        "Perspective, a Lovely Hand to Hold", "Pet Symmetry", "Peter Baker", "Petrov, the Hero", "Phil Harris",
        "Philip Michael", "Phillip Phillips", "PHOPHO8IGHT", "Pictures of Vernon", "Pigeon Pit", "Pillow Fite",
        "Pink Butter", "Pink Guy", "Pisse", "Pizza Academy", "Placebo", "PlayaPhonk", "Playuncle Farti",
        "PLUTO", "POLTERGST", "Polyphia", "Pomplamoose", "Pond", "Poppy", "Porter Robinson", "POWERS", "Pras",
        "Preme", "Princess Chelsea", "Princess Nokia", "project alpha", "Punkinloveee", "Pépite", "QKReign",
        "Quadeca", "r0pss", "Radu Lupu", "Raer One", "Raffaele Giordani", "Rahill", "Rainer Maria",
        "Rajé Shwari", "Rakim", "Ralph Carney", "Randy Diggs", "Ratatat", "Rayne Blakeman", "Rayvon",
        "Real Friends", "Real Resilient", "Rebecca Black", "Relient K", "Remo Drive", "removeface",
        "Remy Boyz", "Remzcore", "Renaud", "renewwed", "Requin Chagrin", "Retirement Party", "Reykon",
        "Riccardo Dernini", "Rich The Kid", "Richard Gere", "RichMook", "Rick James", "Rick Negron", "Ricoe",
        "Riff Raff", "Rik Rok", "Rina Sawayama", "Rina Whorgan", "Rings of Saturn", "Rio Da Yung Og", "RIOPY",
        "River Tiber", "Rixh Prez", "RL Grime", "RMR", "Rob McClure", "Robo Pumpkin", "Robosonic",
        "Rocket Rese", "Rockin Moroccin", "Rocklife Zho", "Roisee", "rommulas", "Roméo Elvis", "Ron E",
        "Rooler", "Roots Manuva", "Roscoe Dash", "Rosecrans HopOut", "Royal Blood", "ROZES", "RSCL",
        "rudo made it", "Ruel", "Rumi", "Russian State Symphony Orchestra", "Ryan Gosling", "S3RL", "Saba",
        "Sad Soundcloud", "Sage The Gemini", "Saint Queen", "Salvador Sobral", "Salvatore Barbatano",
        "Sam Austins", "Sam WOLFE", "Samar Foe", "Sampha", "Samuel T. Herring", "Santino Fontana",
        "Sarah R Jay", "sarahlevy", "Sardos97", "Saska", "saturdays at your place", "Saucy Santana", "Savage",
        "Savage Ga$p", "Saweetie", "Saxa Goth", "SBTRKT", "Scissor Sisters", "Scruffpuppie", "Sean Garrett",
        "Sean Ono Lennon", "SEATBELTS", "Sebastian", "Sebxstian", "see through person", "See You Next Year",
        "Segan", "Selecta Ghost", "Selin Şekeranber", "Serge Blazhko", "Sergei Babayan", "Sergei Prokofiev",
        "serpentwithfeet", "Set It Off", "SG Lewis", "Sgt Slick", "Shanghai Roxi Musical Studio Choirs",
        "Shankz", "Shaun Amyot", "Shay Lia", "Shayfer James", "SHEE", "Shelest Piano Duo", "Shelly",
        "Shudder To Think", "Shura", "Sickmode", "Silvia Frigato", "Simon Bernier", "Sincere Engineer",
        "Sirima", "Sisyfuss", "SIX", "Six Dior", "Skee-Lo", "Slaughter Beach, Dog", "Sleepy Gonzales",
        "SLVSHY", "Smino", "Smokey Robinson & The Miracles", "Sns", "SOB X RBE", "Sofia Carson", "Soft Cell",
        "Sohodolls", "Solange", "Somewhere Special", "sonicreations!", "Sophia Anne Caruso", "Sophie Powers",
        "Sorority Noise", "Sorry Mom", "Soto The Activist", "Souly Had", "Sparky Deathcap", "Spire of Lazarus",
        "sports.", "SQL2VD", "SRI", "St. Panther", "St. Petersburg Philharmonic Orchestra", "St. Vincent",
        "Stacey Kent", "StarBoi3", "Stas Kostyushkin", "StaySolidRocky", "Steady Holiday", "Stephanie Mabey",
        "Stephen Cleobury", "Stereosity", "Steve Baltes", "Steve Terrell", "Steven Darnell", "Stevie Appleton",
        "Stevo Atambire", "StickGonBang", "Strawberry Switchblade", "Stunna 4 Vegas", "Stunna Sandy",
        "Sub Urban", "Sub Zero Project", "Sukuward", "Sully", "Sunny Day Real Estate", "Sup, Muscles?",
        "Super Whatevr", "Superheaven", "SUPXR", "Susan Egan", "Susan Misner", "Sushi Soucy", "Sutton Foster",
        "Suzane", "svdst", "Sveta", "Svetlana Gorokhovich & Liliya Khobotkova", "SwampStation", "SWAVAY",
        "Sweet Boy", "Sweet Pill", "Swizz Beatz", "Swordfish", "sxhinophonk", "Sybyr", "Syd",
        "Sydney James Harcourt", "Sydney Rose", "Syleena Johnson", "T-Jones", "Taco", "Taeko Onuki",
        "Take Care", "Tal & Groethuysen", "Tangerine Kitty", "Tanin Jazz", "Tarah Jade", "Tatiana Bulanova",
        "Tayc", "Taylor Girlz", "Taylor Louderman", "Technotronic", "Teddy Hyde", "Teen Suicide",
        "Teena Marie", "Teenage Cool Kids", "Teezo Touchdown", "TEKKCAT", "Tempoe", "ten leaves",
        "Ten Minute Detour", "Tenacious D", "Tevin Campbell", "Texas Is The Reason", "Tha Alkaholiks",
        "That Chick Angel", "The Adventures Of Stevie V", "The Affirmations", "The Alan Parsons Project",
        "The Aquadolls", "The Archies", "The Army, The Navy", "The Backseat Lovers", "The Brobecks",
        "The Budos Band", "The Buggles", "The Cast of RuPaul's Drag Race", "The Champs", "The Chordettes",
        "The Commission", "The Dialectic", "The Dillinger Escape Plan", "The Dixie Cups", "The Dresden Dolls",
        "The Drums", "The Emotions", "The Five Stairsteps", "The Flamingos", "The Flat Stanleys",
        "The Four Seasons", "The Frights", "The Handsome Family", "The Harvard Krokodiloes",
        "The Hundred Acre Woods", "The Ink Spots", "The Isley Brothers", "The Knocks", "The Lonely Tree",
        "The Lovin' Spoonful", "The Main Ingredient", "The Merrier", "The Moldy Peaches", "The Notations",
        "The Obsessives", "THE ORAL CIGARETTES", "The Orion Experience", "The Pirouettes", "The Roots",
        "The Seattle Grace Choir", "The Sharps", "The Shirelles", "The Sonder Bombs", "The Story So Far",
        "The Struts", "The Stygian Complex", "The Tony Visconti Trio", "The Veronicas", "The Water Cycle",
        "The Wild Conductor", "The Wombats", "Thee Sinseers", "TheManjaKing", "They Owe Us", "Thomas Doherty",
        "Thoom", "Thoughts on Bowling", "Three 6 Mafia", "Thurston Harris", "Tiago Francis", "Tiffany Day",
        "Tigers Jaw", "Tikkle Me", "TIMAA", "Timothée Chalamet", "Tiny Moving Parts",
        "TK from Ling tosite sigure", "Tkay Maidza", "TMackk", "Toby Gad", "Todd Terry", "Together Pangea",
        "TOKYO’S REVENGE", "Tom Jones", "Tom Santa", "Tommy Fleece", "Tommy Genesis", "Tommy Ragen", "Tomo",
        "Tomoko Aran", "TOMÓRROW", "TONI", "Tony Junior", "Toploader", "Toro y Moi", "Tracey K",
        "Train Breaks Down", "Traveler", "Trevor Rich", "Trivium", "Troy Denari", "TRSH", "Truth Hurts",
        "Twelve Foot Ninja", "TWENTY SIX", "Twin Diplomacy", "two legged sheep", "TXKUMOON", "Type O Negative",
        "U96", "UGK", "UMBRELLA", "umru", "Underoath", "Upon Your Dead Body", "UPSAHL", "V.I.C.",
        "Valentina Lisitsa", "Valentina Soto", "Valerie Broussard", "Valeriya", "Valter Lobo", "Van Cliburn",
        "Vaneese Thomas", "Vanessa Hudgens", "Vanilla Ice", "VaporGod", "VASSY", "Vasundhara Das", "VENDETTA",
        "Vengaboys", "Vera Lynn", "Veronica Simeoni", "Vestron Vulture", "Vienna Mozart Orchestra",
        "Vildhjarta", "Village People", "Vince Staples", "Vinny Radio", "Vitamin String Quartet",
        "Vittal Flex", "VIZE", "Vladimir Feltsman", "Voyou", "Vs Self", "Vylence!", "vyrval", "Wabie",
        "Waitress Original Broadway Cast Ensemble", "Wallie the Sensei", "Wanz", "Washed Out",
        "Weather Report", "What So Not", "When In Rome", "WHOKILLEDXIX", "widowdusk", "Wiener Singverein",
        "Wifisfuneral", "Wilbur Soot", "Will Roland", "Willa", "Willix", "Wilson Pickett", "Windell Lewis",
        "wings for myself", "with the boys", "Wooli", "Worst Party Ever", "Wreckno", "Write Out Loud",
        "WYDROB", "XEOE", "XIRA", "Yann Tiersen", "Yasmin Pigeon", "Yasuha", "Yawning", "YKNIECE", "YNG BNZO",
        "YNG Martyr", "Yo-Yo Ma", "yobryy", "Yoko Gold", "Yolka", "You Blew It!", "Youngn MH",
        "Your Old Droog", "YS", "Yudum Çetiner", "Yugen Blakrok", "Yung Frendi", "Yung Gravy", "Yung Ralph",
        "yunomarr", "Yuri Temirkanov", "Zachary Levi", "ZAPRAVKA", "Zay Hilfigerrr", "Zayion McCall",
        "Zeki Müren", "Ziv Zaifman", "ZOMBIES – Cast", "Édith Piaf", "Øneheart", "Блестящие", "Глюк'oZa",
        "Планка", "фрози", "ジミー", "加島優", "明美圭一", "田村唯", "百合絢斗", "矢口恭介", "糸目幸士郎", "遠野高志", "高橋　洋子", "鹿谷樹",
      ]),
      // Hand-picked by Azim (Dec 17): these override the frequency tiers above.
      // Common: /* 106 */ 2hollis, /* 0, not on her playlists */ Skrillex,
      //         /* 35 */ Snow Strippers, /* 4 */ John Summit
      ...tier("common", [
        "2hollis",
        "Skrillex",
        { text: "Snow Strippers", aliases: ["Snow Stripper"] },
        "John Summit",
      ]),
      // Ball: /* 5 */ Ninajirachi, /* 4 */ Ken Carson, + Madeon, Slayer, Osamason (0)
      ...tier("uncommon", [
        "Ninajirachi",
        "Ken Carson",
        // not on her playlists, added by request
        "Madeon",
        "Slayer",
        { text: "Osamason", aliases: ["OsamaSon", "Osama Son"] },
      ]),
      // Deep Cut, added by request (not on her playlists)
      ...tier("legendary", [{ text: "Brutalismus 3000", aliases: ["brutalismus3000", "Brutalismus"] }]),
      // One in a Nidion (secret tier)
      { text: "Juice WRLD", aliases: ["juice world", "juicewrld", "juice"], tier: "nidion", note: "WASTED, GTA LOVE BITCHES WASTEDD" },
      // Too clever
      { text: "IShowSpeed", aliases: ["speed", "i show speed"], tier: "clever", note: "bruh" },
      { text: "Lucy Bedroque", aliases: ["Bedroque"], tier: "clever", note: "MARRIED TO MY JEWELER" }, // 9 on her playlists
      { text: "Playboi Carti", aliases: ["Carti", "Playboy Carti"], tier: "clever", note: "AH YEAAAA" }, // 34
      { text: "AzAz", aliases: ["Azim", "Azim Usmanov", "Az"], tier: "clever", note: "idk if I'm on the playlist, but close enough" },
    ],
  },
  // Replaced by the classes question below (Dec 17): fewest answers, and it overlaps
  // the clubs/orgs/company question. Kept for reference:
  // {
  //   id: "orgs",
  //   question: "Name a club or org Nidhi has been in",
  //   answers: [
  //     { text: "Run club", aliases: ["running club"], tier: "common" },
  //     { text: "KASA", tier: "uncommon" },
  //     { text: "TASA", tier: "uncommon" },
  //     { text: "NEMO", tier: "uncommon" },
  //     { text: "RAM", tier: "rare" },
  //     { text: "Girl Gains", tier: "rare" },
  //   ],
  // },
  {
    // Northwestern classes + AP credit (Dec 17). Each course is its own answer.
    // A bare sequence name ("EA", "DTC", "gen chem", "orgo", "calc"...) matches the
    // lowest-numbered course in it, since each question takes one answer per dive.
    id: "classes",
    question: "Name a class Nidhi has earned college credit for",
    hint: "Northwestern classes or AP exams",
    answers: [
      ...courses("common", [
        ["EA 1", "GEN_ENG 205-1", ["EA", "EA1", "engineering analysis", "engineering analysis 1", "eng analysis 1", "gen eng 205-1", "205-1"]],
        ["EA 3", "GEN_ENG 205-3", ["EA3", "engineering analysis 3", "gen eng 205-3", "205-3"]],
        ["Orgo 1", "CHEM 215-1", [
          "orgo", "ochem", "organic chem", "organic chemistry", "orgo 1", "ochem 1", "o chem", "organic chem 1",
          "organic chemistry 1", "chem 215", "215-1",
        ]],
        ["Orgo Lab 1", "CHEM 235-1", ["orgo lab", "ochem lab", "organic lab", "organic chem lab", "chem 235", "235-1"]],
        ["Gen Chem 1", "CHEM 151", ["gen chem", "general chemistry", "chem", "gen chem 1", "general chemistry 1", "chem 151", "151"]],
        ["Prob & Stats", "GEN_ENG 231", [
          "prob and stats", "probability and statistics", "probstat", "stats", "engineering stats", "gen eng 231", "231",
        ]],
      ]),
      ...courses("uncommon", [
        ["DTC 1", "DSGN 106-1", ["DTC", "DTC1", "design thinking", "design thinking 1", "design thinking and communication", "design thinking and communication 1", "dsgn 106-1"]],
        ["Gen Chem 2", "CHEM 152", ["gen chem 2", "general chemistry 2", "chem 152", "152"]],
        ["Gen Chem Lab 1", "CHEM 161", ["gen chem lab", "chem lab", "general chemistry lab", "gen chem lab 1", "chem lab 1", "chem 161"]],
        ["Gen Chem Lab 2", "CHEM 162", ["gen chem lab 2", "chem lab 2", "chem 162"]],
        ["Thermo", "BMD_ENG 250", ["thermodynamics", "BME thermo", "bmd eng 250", "bme 250"]],
        ["Multivariable Calc", "MATH 228-2", [
          "multi", "multivar", "multivariable", "calc 3", "vector calc", "MENU math", "math 228", "228-2",
        ]],
        ["Cell Bio", "BIOL_SCI 202", ["cell biology", "bio 202", "biol sci 202", "intro bio"]],
        ["Intro to BME", "BMD_ENG 101", ["intro to biomedical engineering", "BME 101", "bmd eng 101", "biomed 101", "intro bme"]],
        ["Biostats", "BMD_ENG 220", ["biostat", "biostatistics", "biomedical statistics", "BME 220", "bmd eng 220"]],
        ["Calc 1 (AP)", "MATH 220-1", [
          "calc", "calculus", "calc 1", "AP calc", "calc AB", "AP calc AB", "single variable", "differential calculus",
          "math 220-1", "220-1",
        ]],
        ["Calc 2 (AP)", "MATH 220-2", ["calc 2", "integral calc", "integral calculus", "math 220-2", "220-2"]],
        ["AP Bio", null, ["AP biology"]],
      ]),
      ...courses("clever", [
        ["PATH", "PRDV 200", ["personal development", "Personal Development StudioLab", "studiolab", "prdv 200"], "Shoutout Jacob Jensen"],
      ]),
      ...courses("rare", [
        ["DTC 2", "DSGN 106-2", ["DTC2", "design thinking 2", "design thinking and communication 2", "dsgn 106-2"]],
        ["Genetics & Evolution", "BIOL_SCI 203", ["genetics", "gen and evo", "genetics and evolution", "evolution", "bio 203", "biol sci 203"]],
        ["Intro Psych (AP)", "PSYCH 110", ["psych", "intro psych", "AP psych", "psychology", "psych 110"]],
        ["Cell & Molecular Lab", "BIOL_SCI 232", ["cell bio lab", "bio lab", "cell and molecular lab", "bio 232"]],
        ["Genetics & Molecular Lab", "BIOL_SCI 233", ["genetics lab", "bio lab 2", "genetics and molecular lab", "bio 233"]],
        ["Intro to Sociology", "SOCIOL 110", ["intro soc", "soc 110", "sociology", "intro to soc", "sociol 110"]],
        ["Intermediate Comp", "ENGLISH 205", ["intermediate composition", "inter comp", "comp", "english 205"]],
        ["McCormick First-Year Experience 1", "PRDV 101-1", ["MFYE", "FYE", "MFYE 1", "FYE 1", "first year experience", "prdv 101-1"]],
        ["McCormick First-Year Experience 2", "PRDV 101-2", ["MFYE 2", "FYE 2", "prdv 101-2"]],
        ["AP Chem", null, ["AP chemistry"]],
        ["AP World History", null, ["AP world", "APWH", "world history"]],
        ["AP Gov", null, ["AP government", "AP gopo", "gov", "poli sci", "AP comp gov"]],
      ]),
      ...courses("legendary", [
        ["EA 4", "GEN_ENG 205-4", ["EA4", "engineering analysis 4", "gen eng 205-4", "205-4"]],
        ["EA 2 Peer-Guided Study", "GEN_ENG 205-SG-2", ["EA peer study", "EA study group", "peer-guided study", "peer guided study", "PGS"]],
        ["Health, Biomedicine, Culture & Society", "SOCIOL 220", [
          "soc 220", "health and society", "medical sociology", "med soc", "sociol 220",
          "health biomedicine culture and society",
        ]],
        ["DTC Writing 1", "ENGLISH 106-1", ["DTC writing", "writing in special contexts", "writing in special contexts 1", "english 106-1", "DTC english 1", "DTC english"]],
        ["DTC Writing 2", "ENGLISH 106-2", ["writing in special contexts 2", "english 106-2", "DTC english 2"]],
        ["AP Lang", null, ["AP english language", "APLAC", "lang"]],
        ["AP Lit", null, ["AP english literature", "lit"]],
        ["Intro Programming (AP)", "COMP_SCI 150", ["AP CS", "APCSA", "AP comp sci", "AP computer science", "CS 150", "comp sci 150", "java"]],
        ["Calc BC / Sequences & Series (AP)", "MATH 226", [
          "calc BC", "AP calc BC", "sequences and series", "series", "math 226", "226",
        ]],
      ]),
      ...courses("nidion", [
        ["EA 2", "GEN_ENG 205-2", ["EA2", "engineering analysis 2", "gen eng 205-2", "205-2"], "Shady Gomaa added Nidhi on LinkedIn!"],
      ]),
    ],
  },
  {
    id: "concerts",
    question: "Name a concert or festival Nidhi has been to",
    answers: [
      { text: "North Coast 2025", aliases: ["north coast", "ncmf", "ncmf 2025", "nc 2025", "north coast music festival", "northcoast", "northcoast 2025", "north coast 25"], tier: "common" },
      { text: "Lucy Bedroque", aliases: ["bedroque", "lucy"], tier: "common" },
      { text: "Skrillex (9/11 Chicago)", aliases: ["skrillex", "slayr", "911", "9/11", "911 show", "9/11 show", "9/11 chicago", "9/11 chicago show", "skrillex 911", "skrillex 9/11", "skrillex chicago"], tier: "common" },
      { text: "John Summit", aliases: ["summit", "john summit"], tier: "common" },
      { text: "Lollapalooza", aliases: ["lolla", "lollapalooza 2025", "lolla 2025", "lollapalooza 2026", "lolla 2026"], tier: "uncommon" },
      { text: "Kim Petras", aliases: ["kim", "petras"], tier: "uncommon" },
      { text: "Madeon", tier: "uncommon" },
      { text: "Carti (2025 Opium Tour)", aliases: ["carti", "playboi carti", "playboy carti", "opium", "opium tour", "antagonist tour", "destroy lonely", "dlonely", "ken carson", "ken", "carson"], tier: "uncommon" },
      { text: "Osamason (Aragon, Halloween 2026)", aliases: ["osamason", "osama son", "osama", "god of chaos", "god of chaos tour", "aragon", "osamason aragon"], tier: "uncommon" },
      { text: "Frost Children", aliases: ["frost children", "frost kids", "frostchildren", "frost"], tier: "uncommon" },
      { text: "Snow Strippers", aliases: ["snow stripper", "snowstrippers"], tier: "clever", note: "Our first concert 😊" },
      { text: "North Coast 2026", aliases: ["ncmf 2026", "nc 2026", "northcoast 2026", "north coast 26"], tier: "rare" },
      { text: "Zedd", tier: "rare" },
      { text: "Laufey", tier: "rare" },
      { text: "keshi", tier: "rare" },
      { text: "Brutalismus 3000", aliases: ["brutalismus", "brutalismus3000", "brutalismus 3k"], tier: "legendary" },
      { text: "Dabin afterparty", aliases: ["dabin", "dabin after party", "dabin afters"], tier: "legendary" },
      { text: "Anime rave", aliases: ["anime", "anime party", "anime edm", "anime rave chicago"], tier: "legendary" },
      { text: "Illenium", tier: "legendary" },
      { text: "A Platypus?", aliases: ["a platypus", "platypus", "syd's band", "syds band", "syd band", "sid's band", "sids band", "sid band", "syd", "sid"], tier: "nidion", note: "Sid tuff" },
    ],
  },
  // Replaced by the concerts question above (Dec 18). Kept for reference:
  // {
  //   id: "places",
  //   question: "Name a place Nidhi has lived",
  //   answers: [
  //     // Areas are easier; specific buildings are rarer.
  //     { text: "Naperville", aliases: ["naperville il", "naperville illinois"], tier: "common" },
  //     { text: "Evanston", aliases: ["evanston il", "evanston illinois"], tier: "common" },
  //     { text: "California", aliases: ["cali", "ca"], tier: "uncommon" },
  //     { text: "Arkansas", aliases: ["ar"], tier: "uncommon" },
  //     { text: "Bentonville", aliases: ["bentonville ar", "bentonville arkansas"], tier: "uncommon" },
  //     { text: "India", tier: "uncommon" },
  //     { text: "Illinois", aliases: ["il"], tier: "uncommon" },
  //     { text: "Elder", aliases: ["Elder Hall", "Elder dorm"], tier: "rare" },
  //     { text: "KD house", aliases: ["KD", "Kappa Delta", "Kappa Delta house"], tier: "rare" },
  //     { text: "West Fairchild", aliases: ["Fairchild"], tier: "rare" },
  //     { text: "2038 Sherman", aliases: ["2038 Sherman Ave", "Sherman"], tier: "legendary" },
  //   ],
  // },
  // Replaced by the clubs/orgs/companies question below (Dec 17). Kept for reference:
  // {
  //   id: "sayings",
  //   question: "Name something Nidhi always says",
  //   hint: "the exact words",
  //   answers: [
  //     { text: "Oh yeah", tier: "common" },
  //     { text: "Lit", tier: "common" },
  //     { text: "Think about it", tier: "uncommon" },
  //     { text: "Coo coo cooked", aliases: ["cuckoo cooked", "coocoo cooked", "cooked"], tier: "rare" },
  //     { text: "Phone time or friend time", aliases: ["phone time or friend time?", "phone time", "friend time"], tier: "legendary" },
  //   ],
  // },
  {
    // From Nidhi's LinkedIn + Azim (Dec 17). Labels show where each one is from.
    // Role names map to their org; a role shared by two orgs goes to the less rare one.
    id: "groups",
    question: "Name a club, org, or company Nidhi has been part of",
    answers: [
      ...labeled("common", [
        ["Northwestern", "University", ["NU", "northwestern university"]],
        ["Run Club", "University", ["run club founder", "founder", "running club"]],
        ["NEMO", "University", [
          "Northwestern Emergency Medical Organization", "NEMO mentor", "mentor", "EMS", "social media chair",
        ]],
        ["Feinberg", "research", [
          "Feinberg School of Medicine", "Northwestern Medicine", "research intern", "research assistant",
          "undergraduate research assistant", "undergraduate researcher", "research", "lab",
        ]],
      ]),
      ...labeled("uncommon", [
        ["Neuqua Valley", "HS", ["neuqua", "NVHS", "neuqua valley high school", "high school"]],
        ["Wildcat Welcome", "University", [
          "wildcat welcome PA", "PA", "peer advisor", "peer adviser", "OSTE",
          "Office of Student Transition Experiences", "orientation",
        ]],
        ["Speech Team", "HS", ["speech team captain", "speech"]],
        ["KD", "University", ["Kappa Delta", "ΚΔ", "kappa delta house", "KD house", "sorority", "greek life"]],
        ["Prindle Lab", "research", ["prindle"]],
        ["Remote Area Medical", "University", ["RAM"]],
        ["Rock Climbing Club", "University", ["climbing club", "rock climbing", "climbing", "climb"]],
        ["Ski Club", "University", ["skiing", "ski"]],
        ["Pre-Med Society", "University", ["undergraduate pre-med society", "premed society", "pre med", "premed"]],
        ["Kripa Montessori", "volunteer", ["kripa", "montessori"]],
        ["McCormick", "work", [
          "McCormick School of Engineering", "Health Systems Engineering", "health systems engineering research group",
          "curriculum development committee", "curriculum development",
        ]],
        ["STEAM Dream", "nonprofit", ["STEAM Dream Team", "co-founder", "cofounder", "STEAM"]],
      ]),
      ...labeled("clever", [["Segal Design Institute", "University", ["segal", "segal design", "design institute"], "fade DTC"]]),
      ...labeled("rare", [
        ["Ascension", "work", ["ascension health", "alexian brothers"]],
        ["NU KDance", "University", [
          "kdance", "k dance", "k-dance", "northwestern kdance", "northwestern k dance", "korean dance",
          "kpop dance", "k-pop dance", "kpop",
        ]],
        ["Field Museum", "internship", ["field", "women in science intern", "digital learning intern"]],
        ["Endeavor Health", "work", ["endeavor", "patient care technician", "PCT", "evanston hospital", "hospital", "CNA"]],
        ["Cross Country", "HS", ["XC", "varsity cross country", "track", "track and field", "track & field", "t&f", "tnf"]],
        ["Peter Lab", "research", ["peter"]],
        ["Piano", "HS", ["piano level 12", "ISMTA"]],
      ]),
      ...labeled("legendary", [
        ["ACCESS Centro Médico", "work", ["access centro medico", "access", "centro medico", "centro medico san rafael", "medical scribe", "scribe"]],
        ["Fresenius Kabi", "internship", ["fresenius", "kabi", "disposables engineering intern", "engineering intern"]],
        ["VEX Robotics", "HS", ["vex", "robotics"]],
        ["National French Honor Society", "HS", ["french honor society", "NFHS", "french", "honor society"]],
        ["Science ARC", "HS", ["science arc mentor", "arc"]],
        ["Buds Ambulance", "work", ["buds", "EMT", "ambulance"]],
      ]),
      ...labeled("nidion", [["DECA", "HS", [], "What the hecka? Join DECA!"]]),
    ],
  },
  {
    id: "nicknames",
    question: "Name a nickname or term derived from \"Nidhi\"",
    answers: [
      // Plankton
      ...tier("common", [
        "Nidion",
        { text: "Nidtard", aliases: ["nidtards"] },
        { text: "Niddler", aliases: ["niddlers", "nidhler", "nidhlers"] },
        { text: "Nidhi", aliases: ["nidhiii", "nidhii"] },
      ]),
      // Schooler
      ...tier("uncommon", [
        { text: "Ni dih", aliases: ["nidih", "ni dihh", "nidihh"] },
        { text: "Nidiot", aliases: ["nidhiot"] },
        { text: "Niddle", aliases: ["niddled"] },
        { text: "Nidhi Gritty", aliases: ["nidhi griddy"] },
        { text: "Niddy", aliases: ["nidy"] },
        { text: "Nitty Gritty", aliases: ["nitty", "nittygritty", "nitty-gritty", "nitty griddy", "nitty gritt"] },
      ]),
      // Too clever
      { text: "Nidhi Blue", tier: "clever", note: "nice" },
      // Rare
      ...tier("rare", [
        { text: "Nidthi", aliases: ["nidthis"] },
        { text: "Nidhism", aliases: ["nidilism"] },
        "Nodhi",
        "Nidslop",
        { text: "Nidger", aliases: ["nidgers"] },
        "Nidda",
        { text: "P Nidhi", aliases: ["pnidhi"] },
      ]),
      // Deep cut
      ...tier("legendary", [
        "Nids", "Nidysseus", "Nidmerican", "Nidmendment", "Nidaura", "Nidhimaxxing", "Nidhions",
        { text: "The Nidhi effect", aliases: ["nidhi effect"] },
      ]),
      // One in a Nidion
      { text: "Midhi", aliases: ["male nidhi", "male nidhis"], tier: "nidion", note: "I'm jealous" },
    ],
  },
  {
    // From the last ~2 weeks of the HR chat (~1,300 of her texts). Counts in comments.
    id: "hrchat",
    question: "Name a word, abbreviation, or phrase Nidhi often texts",
    answers: [
      // Common
      ...tier("common", [
        "bro", "fairs", "fried", { text: "hi", aliases: ["hii", "hiii"] }, { text: "hey", aliases: ["heyy", "heyyy"] }, { text: "hello", aliases: ["helloo", "hellooo"] },
        { text: "ur", aliases: ["your", "you're", "youre"] }, { text: "yea", aliases: ["yeah"] },
        { text: "js", aliases: ["jus", "just"] }, "nah", { text: "tho", aliases: ["though"] }, "r", "w",
        { text: "idk", aliases: ["i dont know", "i don't know"] }, "actually", { text: "rn", aliases: ["right now"] },
        "lol", { text: "cuz", aliases: ["cause", "cus"] }, { text: "imma", aliases: ["ima"] }, "okok",
        { text: "y'all", aliases: ["u guys", "you guys"] }, "need to", "mexican mango",
      ]),
      // Ball
      ...tier("uncommon", [
        "bruh", "it happens", { text: "oh", aliases: ["ohh", "ohhh", "ohhhh"] }, { text: "woa", aliases: ["woah", "whoa", "woaa", "woahh", "whoaa"] }, { text: "pls", aliases: ["please", "plz"] }, { text: "bc", aliases: ["because"] },
        { text: "lowk", aliases: ["lowkey"] }, "alr", { text: "ig", aliases: ["i guess"] }, "huh",
        { text: "thx", aliases: ["thanks"] }, "ew", "evil", "ts", "holy", "crazy", "ahh", "chill", "sum",
        { text: "shii", aliases: ["shi"] }, { text: "nahh", aliases: ["nahhh"] }, "should I",
        { text: "tmrw", aliases: ["tomorrow", "tmr"] },
      ]),
      // Rare
      ...tier("rare", [
        "wtf", { text: "prolly", aliases: ["probably"] }, { text: "fkn", aliases: ["fucking"] }, "twin", "alr bro",
        { text: "fr", aliases: ["for real"] }, "td", "yeaaa", "uh huh", "hell nah", "me too", "lock in", "aww",
        "anyway", { text: "bihh", aliases: ["bih"] }, "I js", { text: "btw", aliases: ["by the way"] }, "loll",
        { text: "yess", aliases: ["yes", "yesss"] }, "I'm dead", "chud", "oh nahh", "brodie", "my mom",
      ]),
      // Deep Cut
      ...tier("legendary", [
        "tuff", "chopped", "cooked", { text: "omg", aliases: ["oh my god"] }, { text: "yuhh", aliases: ["yuh"] },
        "hehehe", "genuinely", { text: "rly", aliases: ["really"] }, "ur a", "ion",
        { text: "fahh", aliases: ["fah"] }, "ur right", "I'm so fucked", "lit", "geek", "plss",
        "come over", "he hates", "cheat sheet", "mommy", "tf", { text: "tn", aliases: ["tonight"] }, "dam", "or sum",
        { text: "brawll", aliases: ["brawl"] }, "monkey", "fade", "survive", "horrible", "know shit",
        "ur gonna", "take it for me", "js write on my hand",
      ]),
      // Too clever
      { text: "im so fucking sorry", aliases: ["so sorry", "im so freaking sorry", "i'm so fucking sorry", "im so sorry", "im so fking sorry", "so fucking sorry"], tier: "clever", note: "Leila’s sister respect" },
      // One in a Nidion
      { text: "blue nut", aliases: ["blueberry nut", "blue nuts"], tier: "nidion", note: "“It’s js for finals week bro”" },
    ],
  },
  {
    // Draft list (Dec 17). Edit freely; people() handles dupes + first names.
    // Last names filled in from her spam account's posts and tags (Dec 17).
    id: "spam",
    question: "Name someone tagged on Nidhi's spam account",
    answers: people("spam", {
      // Common
      common: ["Azim Usmanov", "Tomas Castillo", "Leila Nehra", "Natalie Vanegas", "Harika Nareddy", { name: "Pranav Neupane", aliases: ["Pranav Neuprane"] }],
      uncommon: [
        "Josh Lim",
        { name: "Siddharth Agrawal", aliases: ["Syd", "Sid", "Sidd", "Siddarth", "Sidharth", "Siddharth Agarwal"] },
        "Ali", "Phillip Jenouri",
        { name: "Reid Strickland", aliases: ["Reed", "Read", "Reed Strickland", "Read Strickland"] },
        "Mohammed", "Caitlyn", "Isabella Brady-Peters",
        "Ethan Weingust", "Wanhan Sun", "Arjun Cherukuri", "Jamie Obala",
      ],
      rare: [
        "Shayan Shabani", "Henry Peifer", "Tate Darin", "Avantika Singh", "Cheryl Zeng",
        { name: "Christian Edwards", aliases: ["Christian", "Christian N word", "Edwards", "Neisler", "Christian Neisler"] }, "Mattia", "Simran",
        "Selina", "Brian Li", "Pranith Reddy", "Jaden Hietala", "Nathan Miller", "Charlie Liu",
        "Sean Qin", "Jovana", "Rohit Seshadri", { name: "Nathan R", aliases: ["Brick"] }, "Manash Dugar", "Alberto",
        "Conrad Booker", "Takeshi Chang", "Milo Fernandez", { name: "Maddy Sparks", aliases: ["Maddy Sparksm"] },
        { name: "Jonah Kim", aliases: ["Jonah K"] }, "Faylyn", "Romir", "Karl Barnickol",
        { name: "Moatasem Mohy Aldeen", aliases: ["Momo", "Mohy Aldeen"] },
        { name: "Noah Babel", aliases: ["Babel"] },
        "Tonfai Nokhong", { name: "Sonny Noble", aliases: ["Salvatore Noble"] },
        { name: "Darrel Zhao", aliases: ["Darryl", "Darryl Zhao"] },
      ],
      // Deep Cut
      legendary: [
        "Kevin Huo", { name: "Halley Liu", aliases: ["Haley", "Haley Liu"] }, "Ivy Li", "Santos Rivera", { name: "Atul Vasan", aliases: ["Atu", "Vasan"] }, "Sophie Morie",
        "Alan Zhang", "Elliot", "Christian Manabat", "Matt Xu", "Rayhan", "Lakshya", "Lara Girault",
        "Reyan Datta", "Luke Brooks", "Shriyans Pendli", "Sebastian Hesser",
        { name: "Nikolas Camacho", aliases: ["Niko Camacho", "Niko"] }, "Arre",
        { name: "Auggie", aliases: ["Auggurtt"] }, "Emily Levin", "Nathan", "Chloe Lee",
        { name: "Alex Gonzaga", aliases: ["Alex G"] }, "Varsha", "Clara Wrolstad", "Ari",
        "Mayte Maria", { name: "LucyOnTheLow", aliases: ["Lucy"] }, { name: "Aekam Kaur", aliases: ["Aekum"] }, "Nathan Pistorius",
        "Riley Musi", "Katelyn Rikardsen", "Pat Zheng", "April Zhang", "Sungmin You",
        "Jonathan Ogbomo", "Ella Kanas", "Caden Holcomb", "Zach Cook", "Steven He", "Daniel Li",
        "Yash Dighe", "Ayaan Khan", "Isabel", "Scarlett Yu", "Belle Smith", "Jessica Chen",
        "Joseph Wang", "Ben O'Shaughnessy", "Charlize Collado", "Andrew Joseph", "Tea Bartlett",
        "Bianca Dish", "Ardith Hunger", "Patrick Eleazar", "Jon Mandrell", "Yee Ning", "Samuel Lin",
        "Adam Wiseman", "Seoyon Yoon", { name: "George Sun", aliases: ["Goerge Sun"] }, "Ethan Li",
        "Ovya Diwak", "Stacy Yoon", "Bella Badral", "Winnie", "Bowen Xue", "Jiamu Zhao",
        "Matt Wang", "Aidan Kunimura", "Martha", "Corina", "Joseph Cheng", "ND Nwaneri", "Ellen",
        "Nitya Jakka", "Parnika Shandilya", "Eric Shan", "Robert Glenn", "Ananya Parikh", "Taye Bradford",
        "Katia O", "Andrea Luna", "Marcus Yeung", "Laurie", "Philip Chen", "Abby Ho",
        "Anirudh Madhu", "Alyssa Shroff", "Yashika Singh", "Ellen Huang", "Sieun Lee", "Tadeo",
        "Andrea Kormaz", "Gaby Avila", "Jillian Suarezz", "Ethan Lopez", "Siwon Park", "John Xu",
        "Grace Zeng", "Daniel Kim", "Julia Zhao", "Katia", "Ankita", "Nila Sen",
        { name: "Leanna Brown", aliases: ["Brown"] },
      ],
      // One in a Nidion (secret tier)
      nidion: [{ name: "Raghu Thirthamattur", aliases: ["Ragu"], note: "Family Ties" }],
    }),
  },
];

// ─── extra spellings for the music question ──────────────────
// Nicknames, abbreviations and common misspellings, added on top of the
// generated list. Skipped on purpose: "Ye" (a separate artist "Ye" is on her
// playlists), "Hollis" (also its own artist), bare "Nina" (Nina Simone).
// "Lucy" → Lucy Bedroque (9) over Lucy Dacus (1); "Frank" → Frank Ocean (88)
// over Frank Sinatra (14).
const MUSIC_ALIASES: Record<string, string[]> = {
  "Lana Del Rey": ["LDR", "Lana Del Ray", "Del Rey"],
  "David Bowie": ["Bowie"],
  "Arctic Monkeys": ["AM", "Arctic Monkey", "Arctic"],
  "Tame Impala": ["Tame"],
  "Frank Ocean": ["Frank", "Frank Oceans"],
  "The Weeknd": ["The Weekend", "Abel"],
  "Kanye West": ["Yeezy"],
  Drake: ["Drizzy"],
  Mitski: ["Mitsky"],
  "2hollis": ["two hollis"],
  "Lucy Bedroque": ["Lucy"],
  "Playboi Carti": ["Playboi"],
  Skrillex: ["Skrilex"],
  "John Summit": ["Summit"],
  "Ken Carson": ["Ken"],
  Ninajirachi: ["Jirachi"],
};
{
  const music = PROMPTS.find((p) => p.id === "spotify");
  for (const [name, extra] of Object.entries(MUSIC_ALIASES)) {
    const a = music?.answers.find((x) => x.text === name);
    if (!a) {
      DATA_NOTES.push(`spotify: no answer named "${name}" for the extra spellings`);
      continue;
    }
    a.aliases = [...(a.aliases ?? []), ...extra];
  }
}
