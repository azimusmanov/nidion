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
  devMode: true,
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
    // Thresholds (Dec 17): Common 75+, Ball 6-74, Rare 2-5, Deep Cut 1.
    id: "spotify",
    question: "Name an artist on one of Nidhi's PUBLIC Spotify playlists",
    answers: [
      // Common (75+ times): 12 artists
      ...tier("common", [
        /* 193 */ "David Bowie",
        /* 151 */ { text: "Lana Del Rey", aliases: ["Lana"] },
        /* 134 */ "The Beatles",
        /* 123 */ "Mitski",
        /* 120 */ "Arctic Monkeys",
        /* 116 */ "Radiohead",
        /* 89 */ "Tame Impala",
        /* 88 */ "Frank Ocean", "The Weeknd",
        /* 84 */ { text: "Kanye West", aliases: ["Kanye"] },
        /* 82 */ "Drake",
        /* 75 */ "The Strokes",
      ]),
      // Ball (6-74 times): 290 artists
      ...tier("uncommon", [
        /* 73 */ "John Powell",
        /* 69 */ "Kali Uchis",
        /* 64 */ "Mac DeMarco",
        /* 62 */ "TV Girl",
        /* 61 */ "Kendrick Lamar",
        /* 55 */ "Deftones",
        /* 54 */ "ABBA",
        /* 52 */ "Hans Zimmer",
        /* 51 */ "Malcolm Todd",
        /* 47 */ "Fleetwood Mac", "Jeff Buckley", "Weezer",
        /* 46 */ { text: "Tyler, The Creator", aliases: ["Tyler"] },
        /* 45 */ "Jane Remover",
        /* 43 */ "Doja Cat", { text: "Red Hot Chili Peppers", aliases: ["RHCP", "Chili Peppers"] },
        "The Smiths",
        /* 42 */ "Cigarettes After Sex", "SZA",
        /* 41 */ "The Beach Boys",
        /* 40 */ "Nirvana", "Travis Scott",
        /* 38 */ "The Neighbourhood",
        /* 37 */ { text: "Charli xcx", aliases: ["Charli"] }, "Megan Thee Stallion",
        /* 36 */ "Clairo", "i don't like mirrors",
        /* 35 */ "fun.",
        /* 34 */ "Fetty Wap", "Modern Baseball",
        /* 33 */ "Childish Gambino", "Pink Floyd",
        /* 31 */ "Gorillaz", "Paramore",
        /* 30 */ "Ariana Grande", "Rihanna",
        /* 29 */ "Beyoncé", "Odetari",
        /* 28 */ "C418", "Green Day", "Mac Miller", "Suki Waterhouse",
        /* 27 */ "Amy Winehouse",
        /* 26 */ "Daniel Caesar", "Kesha", "Lady Gaga", "Lorde", "Metro Boomin", "Sublime",
        /* 25 */ "Cicada VHS", "Future",
        /* 24 */ "Foo Fighters",
        /* 23 */ "Pitbull", "The Rolling Stones",
        /* 22 */ "Michael Jackson", "NewJeans", "Phoebe Bridgers", "The Police",
        /* 21 */ "AC/DC", "beabadoobee", "Chappell Roan", "Muse", "sign crushes motorist", "Steve Lacy",
        "Wallows",
        /* 20 */ "Britney Spears", "Don Toliver", "Gan Gou", "Jian Wang", "Lang Lang", "PARTYNEXTDOOR",
        "The Cranberries",
        /* 19 */ "21 Savage", "Cage The Elephant", "Faye Webster", "GloRilla", "Mom Jeans.", "Soundgarden",
        "The Smashing Pumpkins",
        /* 18 */ "Jesse Novak", "nate sib", "Nicki Minaj", "Pyotr Ilyich Tchaikovsky", "The Front Bottoms",
        /* 17 */ "Katy Perry", "The Marías",
        /* 16 */ "Empire Of The Sun", "Guns N' Roses", "KISS", "Queen", "Sade", "Tory Lanez", "Zedd",
        /* 15 */ "Aerosmith", "flipturn", "Katya Lel", "Laufey", "Slow Pulp",
        /* 14 */ "Billy Joel", "Frank Sinatra", "JAŸ-Z", "Joji", "KATSEYE", "Kid Cudi", "Lil Uzi Vert",
        "Tate McRae",
        /* 13 */ "BigXthaPlug", "Blood Orange", "Mazzy Star", "Meryl Streep", "Pierce The Veil", "The Killers",
        /* 12 */ "A$AP Rocky", "Addison Rae", "blink-182", "Coldplay", "Disney", "Flo Milli", "Madonna",
        "Migos", "Nelly Furtado", "PinkPantheress", "Pixies", "The Cardigans", "The Cure", "underscores",
        /* 11 */ "Akon", "Ayesha Erotica", "Bad Bunny", "Billie Eilish", "Bruno Mars", "Calvin Harris",
        "Daryl Hall & John Oates", "Elton John", "Grimes", "KAYTRANADA", "Neon Trees", "Omar Apollo",
        "Penelope Scott", "Wheatus", "Yeat",
        /* 10 */ "Adele", "Bad Omens", "Bassvictim", "BLACKPINK", "Conan Gray", "Creed", "David Guetta",
        "GROUPLOVE", "Gwen Stefani", "MARINA", "Matt Maltese", "Timbaland",
        /* 9 */ "Berlin Philharmonic", "Black Eyed Peas", "Car Seat Headrest", "Cults", "Duo Blanc & Noir",
        "fakemink", "Harry Styles", "LE SSERAFIM", "Lil Wayne", "Martha Argerich", "Mother Mother",
        "Panic! At The Disco", "Pharrell Williams", "Sexyy Red", "Taylor Swift", "Tears For Fears", "The Cars",
        "The Lumineers", "Tiësto", "Ty Dolla $ign", "wave to earth",
        /* 8 */ "Adrianne Lenker", "Amanda Seyfried", "Backflip Studios", "Bee Gees", "BJ Lips", "Bo Burnham",
        "Bob Marley & The Wailers", "Brent Faiyaz", "Bulé", "Cardi B", "Central Cee", "Chief Keef",
        "Christine Baranski", "Danny Brown", "Diplo", "Dream Widow", "Erykah Badu", "girl in red",
        "Imogen Heap", "JID", "Keane", "KPop Demon Hunters Cast", "Lustra", "Macklemore", "MGMT", "Ne-Yo",
        "Nicolas Economou", "Ricky Montgomery", "The Turtles", "Thee Sacred Souls", "Tinashe", "Title Fight",
        "Vildhjarta",
        /* 7 */ "2006WR", "Alice In Chains", "Alluvial", "Bryson Tiller", "bôa", "Cocteau Twins",
        "Current Joys", "Daft Punk", "Declan McKenna", "Dragonette", "Eyedress", "Florence + The Machine",
        "Franz Ferdinand", "GIVĒON", "Julie Walters", "King Von", "Martin Solveig", "Monaleo",
        "My Chemical Romance", "Olivia Rodrigo", "Original Broadway Cast of Hamilton", "Panucci's Pizza",
        "ppcocaine", "Project Pat", "Rico Nasty", "salvia palth", "The Chainsmokers", "The Mamas & The Papas",
        /* 6 */ "5 Seconds of Summer", "Alex Turner", "Ben E. King", "BTS", "Cherub", "Crystal Castles",
        "Culture Club", "Dirty Heads", "DJ Snake", "Dua Lipa", "Dwele", "Eagles", "Earl Sweatshirt",
        "Ella Fitzgerald", "EsDeeKid", "F1 The Album", "Foster The People", "Free Throw", "Frost Children",
        "Frédéric Chopin", "Gary Jules", "Hotel Ugly", "Icona Pop", "ILLIT", "J. Cole", "Janelle Monáe", "JT",
        "Juicy J", "Kings of Leon", "Lovejoy", "M.I.A.", "M83", "Macklemore & Ryan Lewis", "Mariah Carey",
        "Michael Cera Palin", "Monty", "Måneskin", "Nettspend", "Neutral Milk Hotel", "Ratatat",
        "Rings of Saturn", "Roar", "ROZES", "Ryan Lewis", "Sarah R Jay", "Selin Şekeranber", "Shaggy",
        "Shakira", "Skepta", "Slowdive", "Surf Curse", "Twenty One Pilots", "TWICE", "Young Thug",
        "Yudum Çetiner",
      ]),
      // Rare (2-5 times): 739 artists
      ...tier("rare", [
        /* 5 */ "100 gecs", "3OH!3", "AFROJACK", "alex_g_offline", "Baby Keem", "Baby Tate", "Beach Bunny",
        "Beach House", "Beck", "Blondie", "Bon Iver", "Bonnie Tyler", "BØRNS", "Cavetown", "Cece Natalie",
        "Cyndi Lauper", "Dent May", "Don McLean", "EJAE", "Eminem", "Father John Misty", "Galantis", "Her's",
        "Hot Mulligan", "Hozier", "Indila", "J Balvin", "Jet", "Jhené Aiko", "Justin Timberlake", "Kaliii",
        "Kirill Petrenko", "La Femme", "Latto", "Le Tigre", "Leslie Odom Jr.", "Liquid Stranger", "Maroon 5",
        "Moral", "Ms. Lauryn Hill", "Nine Inch Nails", "Pink Butter", "Ravyn Lenae", "Rex Orange County",
        "Rick Ross", "Rico Ace", "Sabrina Carpenter", "Saint Queen", "Slaughter Beach, Dog",
        "Stellan Skarsgård", "Steve Aoki", "Stromae", "Stunna Girl", "Talking Heads", "The Internet",
        "The Velvet Underground", "Tila Tsoli", "Timmy Trumpet", "Vendredi sur Mer", "with the boys",
        "Wiz Khalifa", "Wolfgang Amadeus Mozart", "Worst Party Ever", "Yuno Miles",
        /* 4 */ "aespa", "Alex G", "Alix Reid", "American Football", "Andrew Choi", "Archspire", "AUDREY NUNA",
        "BANNERS", "Barrett Wilbert Weed", "Big Thief", "Blur", "CAKE", "Chris Brown", "Clams Casino",
        "d00mscrvll", "DaBaby", "Dazey and the Scouts", "Doechii", "Dr. Dog", "Dream Theater",
        "Earth, Wind & Fire", "Easy Honey", "Edward Maya", "Elvis Presley", "Erik Loo", "Ethel Cain",
        "Fall Out Boy", "Flight Patterns", "Flyleaf", "Frat Mouse", "Fujii Kaze", "Gracie Abrams",
        "Gym Class Heroes", "Halsey", "Harry Belafonte", "Hospital Bracelet", "HUNTR/X", "it's murph",
        "Jason Richardson", "JB3", "JENNIE", "Jeremih", "Jim Croce", "Julia Wolf", "Kacy Hill",
        "Katherine Lynn-Rose", "Kellin Quinn", "Kim Petras", "Kyle Landry", "Labrinth", "les", "Lil Tecca",
        "Lil Yachty", "Lin-Manuel Miranda", "London Philharmonic Orchestra", "Lucky Daye", "Lynyrd Skynyrd",
        "Major Lazer", "Marcy Playground", "Marvin Gaye", "McCafferty", "Melanie Martinez", "MF DOOM",
        "Miley Cyrus", "Nayer", "Nobu Woods", "Pond", "REI AMI", "Rick Springfield", "Robin Schulz",
        "Rupert Holmes", "Ryan McCartan", "RÜFÜS DU SOL", "Shouse", "Sixpence None The Richer", "Snoop Dogg",
        "Sorority Noise", "Strawberry Guy", "Summer Walker", "Swae Lee", "Swedish House Mafia", "t.A.T.u.",
        "The Dare", "The Fray", "The Harvard Krokodiloes", "The Kinks", "The Sharps", "The White Stripes",
        "Thurston Harris", "Tiffany", "TOTO", "Tove Lo", "USHER", "Vacations", "Vance Joy", "verana",
        "Vika Jigulina", "Wizkid", "xaviersobased", "Yebba", "Zak Conner", "Zara Larsson",
        /* 3 */ "2 Chainz", "4 Non Blondes", "a-ha", "Al Green", "Andrew Lloyd Webber", "Angèle", "AronChupa",
        "Artemas", "Autoheart", "BABYMONSTER", "Basement", "Ben Platt", "BENNETT", "Bibi Rum", "Björn Skifs",
        "Black Box Recorder", "Black Dresses", "Blue Swede", "Bobby Darin", "Bon Jovi", "Boss Eisley",
        "Camping In Alaska", "Cannons", "Carolina Liar", "Ceechynaa", "Chris Martin", "City Girls", "CJ",
        "Claude Debussy", "CORTIS", "Coyote Theory", "Crosby, Stills, Nash & Young", "cupcakKe", "Danny Chung",
        "De La Soul", "Dead Calm", "DECO*27", "Destroy Boys", "DEV", "Disturbed", "DJ SARKE", "Djo", "DVBBS",
        "El Alfa", "Emmy Rossum", "Etta James", "Far East Movement", "Fergie", "Fiona Apple", "Flo Rida",
        "Floyd Whitaker", "Fountains Of Wayne", "Foxes", "Francis Cabrel", "Freedom Fry", "Full Tac",
        "George Gershwin", "Gloria Gaynor", "Gotye", "Gunna", "Gunter Kallmann Choir", "H.E.R.", "H3adband",
        "Harold Budd", "Hatsune Miku", "Hayley Williams", "Herbert von Karajan", "HOLYCHILD",
        "i smile u smile", "I'm Glad It's You", "Ice Spice", "Imagine Dragons", "ivri", "Jay Rock",
        "Jennifer Lopez", "JHAYCO", "John Lennon", "KAROL G", "KARRAHBOOO", "KEVIN WOO", "Khalid", "Kiki Dee",
        "Kimbra", "King Harvest", "kmoe", "KOKAYNA", "Korn", "Laura Les", "Lay Bankz", "Led Zeppelin",
        "Lil Baby", "Lil Godd", "lil hero", "Lil Mariko", "Lily-Rose Depp", "Limp Bizkit", "Lincoln", "Lit",
        "Little Dragon", "Little Sis Nora", "Lizzy McAlpine", "Lola Young", "London Symphony Orchestra",
        "Luiz Bonfá", "Luke Holland", "Macseal", "Manu Chao", "Mari Kodama", "Marietta",
        "Marina and The Diamonds", "Matisyahu", "Matthew Koma", "Maude Latour", "Merchant Ships", "Mereba",
        "Miguel", "Milky Chance", "MK", "Moe Shop", "Momo Kodama", "Musical Youth", "MØ", "Nancy Sinatra",
        "Neckwav", "Neil Diamond", "New Beat Fund", "Night Tales", "Nightcrawlers", "No Doubt", "Noah Kahan",
        "OneRepublic", "Oolong Black", "Paradis", "Patrick Carney", "Paul Anka", "Peter, Paul and Mary",
        "Philip Michael", "Phillipa Soo", "Pierce Brosnan", "Polo & Pan", "Rauw Alejandro", "Rik Rok",
        "Ritchie Valens", "RM", "rommulas", "ROSALÍA", "Roses Gabor", "ROSÉ", "Ruki Vverh!",
        "Saint Avangeline", "Saja Boys", "samUIL Lee", "saraunh0ly", "ScHoolboy Q", "Selena Gomez",
        "Sergei Rachmaninoff", "Shaun Ryder", "Sidney Gish", "Sir Chloe", "sombr", "sonicreations!",
        "Sonny & Cher", "Stereosity", "Steve Miller Band", "Stunna Sandy", "T-Pain", "Taye Diggs",
        "ten leaves", "The American Dawn", "The Cataracs", "The Everly Brothers", "The Hellp", "The Kid LAROI",
        "The La's", "The Last Shadow Puppets", "The Living Tombstone", "The Magnetic Fields",
        "Theory of a Deadman", "Thoom", "Tigers Jaw", "Tikkle Me", "Tina Turner", "Tokischa", "Tony Junior",
        "TRSH", "Violent Femmes", "Wale", "Wham!", "WHOKILLEDXIX", "WILLIS", "Woodkid", "Wyclef Jean", "XEOE",
        "Ye", "Young the Giant", "YUNGBLUD", "落日飛車 Sunset Rollercoaster",
        /* 2 */ "10cc", "24hrs", "50 Cent", "6arelyhuman", "6LACK", "9lives", "A Place for Owls", "A$AP Ferg",
        "adore", "Air", "Akano", "Alice et Moi", "Alla Pugacheva", "Alphaville", "alt-J", "AlunaGeorge",
        "Amaarae", "Anderson .Paak", "Andrea Bejar", "André 3000", "Angèle Dubeau", "Annie Lennox",
        "Antonio Vivaldi", "Antonín Dvořák", "Anycia", "Aqua", "Arvo Pärt", "Ashley Lilley", "Axzured",
        "BABYMETAL", "BadKidsGoodPeople", "Bakermat", "Basement Jaxx", "Bastille", "Beach Weather",
        "Big Freedia", "Bigflo & Oli", "Bill Withers", "Bits of Alan", "Black M", "Black Sabbath", "Bladee",
        "Blind Monkey", "Bob Dylan", "Boney M.", "Bootie Brown", "Bootsy Collins", "Brenda Lee", "Brond",
        "Brothel in Belize", "Buckshot", "cade clair", "CAMELPHAT", "capella", "Capital Cities",
        "Caroline Polachek", "Cast of Mamma Mia! The Movie", "Caswell", "Catherine Zeta-Jones",
        "Charles Aznavour", "Charmer", "Chase Atlantic", "Chase Icon", "Chef Boy", "Chet Baker", "CHIC",
        "Chris Isaak", "Christina Aguilera", "Clea Vincent", "Clean Bandit", "Coco & Clair Clair",
        "Columbia Symphony Orchestra", "Concrete Boys", "Consequence", "Coupe", "Creepy Nuts",
        "Crystal Waters", "Cynthia Erivo", "Céline Dion", "Cœur De Pirate", "D.O.D", "Daddy Yankee",
        "dandelion hands", "Dave", "Dave Stewart", "Deidre Goodwin", "Del The Funky Homosapien", "Delli Boe",
        "Denise Faye", "Denzel Curry", "Deorro", "Dexys Midnight Runners", "Diana Gurtskaya", "Disclosure",
        "Disco Lines", "DJ BEATCOIN", "dodie", "Dominic Fike", "Duke Ellington", "Dylan Brady", "Ecco2k",
        "Ekaterina Chtchelkanova", "El Cherry Scom", "Elvis Depressedly", "Elyanna", "ericdoa", "Estelle",
        "Eurythmics", "Eve", "Fazıl Say", "Feng", "FISHER", "Fitz and The Tantrums", "Flavien Berger", "Flume",
        "Fontaines D.C.", "fortaliax", "foxtails", "Franz Schubert", "Frou Frou", "Fugees", "Gangsta Boo",
        "George Harrison", "Gerard Butler", "Giuseppe Verdi", "Glass Animals", "GLC", "GMY Ville",
        "Grant Steller", "Gregory Alan Isakov", "Grey", "Gucci Mane", "Gustav Holst", "Guy Sigsworth",
        "Hairpin", "HAYLA", "Hitta J3", "Hole", "Hollywood Undead", "Horace Andy", "HR", "HUGEL",
        "Ian McFarland", "IDK", "iLOVEFRiDAY", "ITZY", "j-hope", "jackzebra", "Jean-Jacques Goldman",
        "Jeff Germita", "Jem Cooke", "Jess Glynne", "Jessie J", "Jill Barber", "JISOO",
        "Joan Jett & the Blackhearts", "Joey Valence & Brae", "Johannes Brahms", "John + Jane Q. Public",
        "Johnny Vulture", "Jordana", "Jorja Smith", "Journey", "Jowell & Randy", "Joy Again", "Joyce Manor",
        "Juan José Chuquisengo", "Jung Kook", "Just Brittany", "Justin Bieber", "JUVENILE", "K.Flay",
        "Katrina & The Waves", "Kelly Rowland", "kensuke ushio", "Keri Hilson", "Kevin Murphy", "Kombinaciya",
        "Konshens", "Kordhell", "Kygo", "Kyla", "Kylie Minogue", "La Pietà", "La Roux", "Laurence O'Keefe",
        "LCN!", "Lefty Gunplay", "Leith Ross", "Leon Thomas", "Leonard Bernstein", "Lesley Gore", "Ley Soul",
        "Lil Darkie", "Lil Mama", "Lil Texas", "Lilac", "Lilianne Coeverden", "Linkin Park", "Lithe",
        "Little Richard", "Lizzo", "Louis Armstrong", "LOVELI LORI", "Loving Caliber", "Ludacris",
        "Lupe Fiasco", "Lykke Li", "Majid Jordan", "Mandy Moore", "Mannie Fresh", "Maren Morris",
        "Mariah the Scientist", "Mark Ronson", "Masego", "Massive Attack", "Matt Maeson", "Mattel",
        "MC Solaar", "Men I Trust", "MEOVV", "Michael Andrews", "Michelle Williams", "Miho Hatori",
        "Mikky Ekko", "MOLIY", "Monster High", "Mr.Kitty", "Mud Whale", "Mya Harrison", "Naked Eyes", "Natali",
        "Neil Young", "Nelly", "Neneh Cherry", "New York Philharmonic", "Nia Monét",
        "Nick Cave & The Bad Seeds", "Nimstarr", "no.way.out", "Noah Nolastname", "Oasis", "ODESZA", "Offset",
        "Olivia Newton-John", "Origami Angel", "Original Broadway Cast of Dear Evan Hansen", "Oso Oso",
        "Outkast", "Passion Pit", "Patrick Watson", "Pearl Jam", "Pet Symmetry", "Phil Collins", "PHOPHO8IGHT",
        "Pinegrove", "Pink Guy", "Pizza Academy", "Plain White T's", "Polyphia", "Pomme", "Poolside",
        "Post Malone", "Prince", "princess paparazzi", "project alpha", "Pusha T", "R.E.M.", "Rachel McDowall",
        "Rage Against The Machine", "Rahill", "Rainbow Kitten Surprise", "Rainer Maria", "Ralph Carney",
        "Rayne Blakeman", "Real Resilient", "Red Velvet", "Redbone", "Rema", "renewwed",
        "Renée Elise Goldsberry", "Richy Mitch & The Coal Miners", "RL Grime", "Robo Pumpkin", "Rockwell",
        "Roscoe Dash", "Rosecrans HopOut", "Rush", "Rusted Root", "Sad Soundcloud", "Salaam Remi",
        "Sam Austins", "Sam Cooke", "Sam Smith", "Sardos97", "saturdays at your place", "Segan", "SEREBRO",
        "Sevek", "Shawn Mendes", "Sia", "SIDEPIECE", "SiR", "Sir Mix-A-Lot", "Sisyfuss", "skyemane", "SNAP!",
        "Somewhere Special", "Sonny Fodera", "Sophia Anne Caruso", "Sparky Deathcap", "Spice Girls",
        "Spin Doctors", "sports.", "Stephanie Mabey", "Sting", "Susan Misner", "Sushi Soucy", "Suzane",
        "Sveta", "Sybyr", "Syleena Johnson", "SYML", "T.I.", "Tally Hall", "Tatiana Bulanova", "Tazzy", "Tems",
        "The Basement Boys", "The Cast of RuPaul's Drag Race", "The Clash", "The Daughters Of Eve",
        "The Dixie Cups", "The Flat Stanleys", "The Foundations", "The Little Dippers", "The Monkees",
        "The Obsessives", "The Offspring", "The Rah Band", "The Ronettes", "The Story So Far", "The Sundays",
        "The Temptations", "The Verve", "The Walters", "Three Days Grace", "Tina Weymouth", "Tommy Genesis",
        "Trippie Redd", "two legged sheep", "UMBRELLA", "umru", "Videoclub", "Vienna Mozart Orchestra",
        "Vintage", "VIOLENT VIRA", "Vs Self", "Vundabar", "vyrval", "Waka Flocka Flame", "Wanz",
        "Weather Report", "Weyes Blood", "What So Not", "Whitney Houston", "Will Roland", "Wisp", "Young Miko",
        "Young Nudy", "YS", "Yung Lean", "Zach Templar", "ZAYN", "Zaz", "Öwnboss",
      ]),
      // Deep Cut (once): 1397 artists
      ...tier("legendary", [
        "070 Shake", "24kGoldn", "311", "42 Dugg", "49th & Main", "50jittsteppa", "66samus", "6rxmeyy", "702",
        "79.5", "_BY.ALEXANDER", "A Boogie Wit da Hoodie", "A Flock Of Seagulls", "A Great Big Pile of Leaves",
        "A-Trak", "A. G. Cook", "A7S", "Aatig", "abandoned dog", "Abdul Cisse", "Abiotic",
        "Academy of Ancient Music", "Adjust the Sails", "Adrian Chafer", "Adrian Chandler", "Adrian Delgado",
        "Adèle Castillon", "AHEE", "Ahmed Spins", "Akula", "Alan Menken", "Alec Benjamin", "Alesso",
        "Alex Brightman", "Alex Isley", "Alex Schor", "Alex Warren", "Alexander Rybak", "Alexandra Stan",
        "Alexis Roberts", "Alexis Weissenberg", "Alice Deejay", "Alice Lee", "Alice Phoebe Lou", "Alicia Keys",
        "Aliyah's Interlude", "All Time Low", "AllStar Lee", "Alok", "Alxander Timchenko", "Aly & AJ",
        "Amadou & Mariam", "Amar", "Amarii", "Amber Coffman", "Ambrxse", "America", "Amin Payne", "Aminé",
        "Amplitunez", "Anarbor", "Anders Ulrich", "Andre Kostelanetz", "Andrew Garfield", "Andrew Spencer",
        "angel vox", "Ani Klang", "Anitta", "Anna Bessi", "anna luna", "Anna Wise", "Anne-Marie", "Anri",
        "Anson Long-Seabra", "Anson Seabra", "Antoine Karacostas", "Antonin Herbeck", "Antonio Greco",
        "Antônio Carlos Jobim", "AP The Plan", "Arcade Fire", "Arcadian", "Ariel Martin", "Arm's Length",
        "Army Of Lovers", "ARTBAT", "Ash", "ash tuesday", "Asha Bhosle", "asteria", "Audiotree",
        "Auli'i Cravalho", "AURORA", "Avenoir", "Avi Snow", "Avicii", "Avril Lavigne", "Axwell", "Ayah Marar",
        "Ayo & Teo", "AYO SK3TCH", "AZ Chike", "Azealia Banks", "B. Swanson Quartet", "B.o.B", "babyjupe",
        "Bad Brains", "Bad Gyal", "Bad Nerves", "BADBADNOTGOOD", "Baird", "Bananarama", "Bankroll Freddie",
        "Barbara Mason", "Barry Manilow", "Bay Faction", "bbno$", "BC Willz", "BEAM", "Bear Ghost", "Beatgees",
        "Bebe Rexha", "bees & honey", "Beetlejuice Original Broadway Cast Recording Ensemble",
        "Belinda Carlisle", "Bell Biv DeVoe", "Benson Boone", "Bernadette Carroll", "best dad ever", "Betsy",
        "Bettye LaVette", "Between The Buried And Me", "BIA", "biblemami", "BICEP", "Big Grip", "Big K.R.I.T.",
        "Big L", "Big Mountain", "Big Sean", "Bilal", "Bill Lee", "Billie Holiday", "Billy Craven",
        "Billy Idol", "Bipolar Sunshine", "Bishop Briggs", "Biz Markie", "Bizarrap", "BJ Lips HDD", "Björk",
        "Black Coffee", "Black Country, New Road", "Blair Muir", "Blanks", "Blasterjaxx", "Bleachers",
        "bloom effect", "Blossom Dearie", "Blue Foster", "Blue Nature", "Bob Sinclar", "Bobby Day",
        "Bobby McFerrin", "Bon Entendeur", "Bone Thugs-N-Harmony", "Booboo Stewart", "Born Without Bones",
        "boygenius", "Branchez", "Breakbot", "Brie Larson", "Bring Me The Horizon", "Brittany Bindrim",
        "Bronski Beat", "Brray", "Bruce Reitherman", "Buckets", "Bud Powell", "Buddah Bless",
        "Buddy Rich And His Sextet", "Budman.", "BURNOUT SYNDROMES", "BURNS", "Busta Rhymes",
        "Béatrice Dupont", "bülow", "Cafe Music BGM channel", "Cages", "Cam'ron", "Cameron Boyce",
        "Camille Saint-Saëns", "Camo!", "Cap'n Jazz", "Carl Czerny", "Carl Douglas", "Carlo Colombara",
        "Carly Simon", "Carmen Giannattasio", "Carpenters", "Carrick Moore Gerety", "Casa Di", "Casa Noir",
        "Cascada", "Cass Elliot", "Cassie", "cassö", "Caving", "Cedric Gervais", "CeeLo Green", "Celeste",
        "Chael Produciendo", "Chance the Rapper", "Chandler Kinney", "Channel Tres", "Chantal Andranian",
        "Charles Bradley", "Charles Mingus", "Charlie Parker", "Charlie Puth", "Charlotte Day Wilson",
        "Charmian Carr", "Che Ecru", "Chencho Corleone", "Cher", "Cheryl", "Cheryl Freeman", "Chico Rose",
        "China Anne McClain", "Chino Grande", "Chloe Elise", "Chloe x Halle",
        "Choir and Orchestra Charlie Steinmann", "Choir of King's College, Cambridge", "Chorus - Mulan",
        "Chris Lake", "Christoph Eschenbach", "Christopher Jackson", "Chrystal", "Chubby Checker", "Chxrry",
        "Chyna Doll", "ciaffa", "Ciara", "City Spud", "Claire Laffut", "Clara Luciani", "Claude François",
        "Claudia Leitte", "Claudio Abbado", "Cleve Asbury", "Cobrah", "Coffee Stain", "COIN", "Colby O'Donis",
        "Cole Hokua", "Cole Wild", "Colin Firth", "Colman Domingo", "Com Truise", "Conrad Sewell",
        "Constance Power", "Coolio", "Coralie Clement", "Cordae", "Coro Costanzo Porta", "CORPSE", "corruptme",
        "COSKO", "Count Basie", "Courtney Love", "Creedence Clearwater Revival", "Cris MJ", "Cristoph",
        "Crowded House", "Crywank", "Cumbiafrica", "Cutting Crew", "D-Block Europe", "D.O.E.", "d4vd", "Dads",
        "Dakota", "Damo10Kk", "Dan E.T.", "Dana Williams", "Daniel Balavoine", "Daniele Gaither", "Danjalé",
        "Danny End the Dictators", "Danny L Harle", "Danny Ocean", "Darude", "Daughter", "Dave Matthews Band",
        "Daveed Diggs", "David Arnold", "David Bowie & The Spiders From Mars", "Day Lee", "Daya", "DC THE DON",
        "Dc2trill", "Death", "Death Cab for Cutie", "Delta Sleep", "Delusional Days", "Demi Lovato", "Demo",
        "Denise Julia", "Dennis Brown", "Dennis Kruissen", "Dennis Quin", "dentist", "Depeche Mode",
        "Derek & The Dominos", "Descemer Bueno", "Dess Dior", "Destiny's Child", "Diana Gordon", "Diana Ross",
        "Diddy", "Dido", "Diego Maccagnola", "DigBar", "Dikembe", "Dimitri Vegas & Like Mike", "Dion",
        "Dion & The Belmonts", "Disciples", "Discobitch", "ditto", "Dizzy Gillespie", "DJ Fresh", "DJ Gotta",
        "Dj Katya Guseva", "DJ Khaled", "DJ Khalil", "DJ Premier", "DJ Shaan", "DJ Vybeout", "DJ ZUP RAlii",
        "Dmitri Shostakovich", "Dmitry Yablonsky", "DMX", "DNCE", "Doc Backer", "Dody6", "Dom Dolla",
        "Dominic Cooper", "Don Omar", "Donna Summer", "Donny Osmond", "Dove Cameron", "DPACHECO", "DPR IAN",
        "Dr Packer", "Draft Day", "Drax Project", "Dream, Ivory", "Dreamer Isioma", "DREAMERS", "Dreamshade",
        "Drew Love", "Duke Dumont", "Duo Crommelynck", "Duo d'Accord", "DuoKeira Piano Duo", "Durand Jones",
        "DyCy", "Dyer", "Dylan Playfair", "Dyro", "Dzeko", "E-40", "Eartha Kitt", "Echoes",
        "Edison Lighthouse", "Egg", "Ekali", "El Guincho", "Eladio Carrion", "Elderbrook", "Elias",
        "Eliza Rose", "Elle McLemore", "Ellen May", "Else", "elude", "Emerson, Lake & Palmer",
        "Emile Pandolfi", "Emma Stone", "EMPIRICAL", "Empress Of", "empty parking lot", "Endor",
        "ENEMY AC130 ABOVE", "Engelbert Humperdinck", "Enrique Iglesias", "ENU (AU)", "Enur", "Eric Bellinger",
        "Erick the Architect", "ero808", "Essosa", "Ethan Fields", "Eugy Official", "Eurobeat Brony",
        "Eurotripp", "Evalyn", "Evanescence", "Everybody's Worried About Owen", "Everything But The Girl",
        "Evgeny Kissin", "EVVAN", "Excision", "Eye Candy", "Fake Tides", "Falco", "fallen angel", "Fana Hues",
        "Farruko", "fawn burke", "fedo DJ", "Feenixpawl", "Feid", "felix jaehn", "Felix Mendelssohn",
        "femdot.", "Fetch Tiger", "FIFTY FIFTY", "findnothing", "Fish Go Deep", "Flawed Mangoes",
        "Flipmode Squad", "Florent Mothe", "Florina", "Floter!", "Flyboy Jetty", "Football, Etc.", "forlorn",
        "Forrest Hill ", "Four Tops", "Foxy Brown", "Fractalize", "Francesco Pasqualotto", "Francesco Yates",
        "Frankie Cosmos", "Frankie Valli", "Franz Liszt", "Françoise Hardy", "Freddy Loeb", "French Montana",
        "friendly to crows", "Frisky Risk", "Gabbo", "gabby start", "Gabriella Flores", "Gael Garcia Bernal",
        "GAMPER & DADONI", "Gang of Youths", "Ganja White Night", "Gary Lucas", "General Shrubs", "Genia",
        "Gente De Zona", "George Martin", "Georgi Kay", "Gerry Rafferty", "Gesaffelstein", "Ghost",
        "Giampaolo Pasquile", "Gigi Perez", "Gillian Hills", "Ginuwine", "Girl Ray", "Girlfriends",
        "Gisèle Andranian", "Godsmack", "Good Sleepy", "GoodBooks", "GoonRock", "Goose house", "Gordon Tracks",
        "Great Gable", "Gregory Isaacs", "Grindol", "GRLwood", "Guthrie Govan", "Guy Lukowski", "Guz",
        "h3artcrush", "Haddaway", "Hailee Steinfeld", "Haken", "Hal Walker", "Hannah Williams", "Hanumankind",
        "Happy Case Scenario", "Hardtekk", "Hayley Kiyoko", "Heems", "Helen's Bay", "hey, nothing",
        "Hi-Fi Set", "High School Musical Cast", "Hikaru Shirosu", "Hiko", "Hildir Svensson", "Hinds",
        "Hippie Sabotage", "Hive", "Hollis", "homesick", "Honeyblood", "Hope Levy", "Hoshi", "Hot Chocolate",
        "Hot Girl Meg", "Howard Ashman", "Hpsb", "HRXSTAL", "Hugh Jackman", "Hurricane Wisdom", "Hurts",
        "Hypnolove", "I DONT KNOW HOW BUT THEY FOUND ME", "I Monster", "Igor Sklyar", "Igorek",
        "Ikimonogakari", "iKON", "ILLENIUM", "Inkay2x", "Inner Circle", "Interplanetary Criminal",
        "INTERWORLD", "Into Surf", "Irfane", "Iron Butterfly", "IShowSpeed", "It Looks Sad.", "Ivan Gough",
        "IVE", "Ivy Queen", "J Hus", "J.A.C. Redford", "Jack August", "Jack Black", "Jack Dine", "Jack Harlow",
        "Jack White", "Jade.", "JaidynAlexis", "Jake Pearce", "Jalen Ngonda", "James Brown",
        "James Brown & The Famous Flames", "James Levine", "Jamie Foxx", "Jane Krakowski", "Jank",
        "Janna Friske", "January Thompson", "Jared Dines", "Jasmine Cephas-Jones", "Jason Derulo",
        "Jasper Tygner", "Jauz", "javicanx", "JAWNY", "Jazzy", "JEL: The Digital Dream Girl", "Jeremy Brown",
        "Jeremy Ng", "Jeremy Zucker", "Jerry Lee Lewis", "Jesediah", "Jessica Keenan Wynn", "Jessie Mueller",
        "Jill Bogard", "Jim Beanz", "Jimi Hendrix", "Jinu", "Jiwon", "Jodi Benson", "Joe Hisaishi",
        "Joey Bada$$", "Johann Sebastian Bach", "John Cale", "John Coltrane", "John Martin", "John Mayer",
        "John Parricelli", "John Ryan", "John Travolta", "Jon Batiste", "Jon Bellion", "Jonas Blue",
        "Jonathan Groff", "Jordan Ward", "Jordan Whitlock", "JORDAZ", "Joriah Kwamé", "Josh Manuel",
        "Joy Division", "Joyce Jonathan", "Juan Tizol", "Jungle", "Juniore", "Justend",
        "Justice", "Justus Frantz", "Jónsi", "K Shiday", "Kaeshani", "Kal Banx", "Kalmi", "kamen!", "Kamo2700",
        "Kassia", "Kate Bush", "Kathryn Stott", "Kayla Nicole", "KAYTRAMINÉ", "Keala Settle", "Kehlani",
        "Kelly Clarkson", "Kelsey Feral", "Kenny G", "Kenshi Yonezu", "Kero Kero Bonito", "Kerri Chandler",
        "Kerry Butler", "Kevin Klein", "Khatia Buniatishvili", "KHEA", "Kid Ink", "Kidd Kenn", "Kiiara",
        "Kimiko Glenn", "kimj", "Kindt", "Kingo Hamada", "Kishi Bashi", "Kishore Kumar", "Kita Alexander",
        "KK", "Klingande", "Knxwledge", "Kodak Black", "Kool & The Gang", "KOPPY", "Korea Girl", "Kranium",
        "KrashOut", "Kreayshawn", "Kristen Bell", "Kristolyn Lloyd", "Kronan", "KSHMR", "Ku$h Drifter",
        "Kumi Koda", "Kurt Cobain", "KYLE", "Kyle Richh", "L'Impératrice", "L.E.J", "L.V.", "La Bouche",
        "La Dispute", "LA Priest", "La Serenissima", "Labi Siffre", "LaChanze", "Ladytron", "LaLion",
        "Lane Gang Wells", "Lastfragment", "late night drive home", "Laura Dreyfuss", "Lauren Bennett",
        "Lavern", "Lazy Jay", "Lea Salonga", "Leah Greenhaus", "Leanna Firestone", "Ledbyher", "Lei Swan",
        "Lenny Kravitz", "Les Chauds Lapins", "LES ESCROCS", "Les Frangines", "Lewis OfMan", "LF SYSTEM",
        "Libertad García Fonzi", "lil aaron", "Lil Jon", "Lil M.U.", "Lil Nas X", "Lil Reese", "Lillias White",
        "Lilo Key", "Lily Allen", "Limitlezz", "Linda XO", "Lindsey Stamey", "Linked Horizon", "Lipps Inc.",
        "Living Colour", "LIZ", "llanzellot", "LMFAO", "Loane Coste", "Local Singles", "Logic", "Lonely God",
        "Lookas", "Lord Huron", "Louis Lortie", "Louis Prima", "Lous and The Yakuza", "Loy Mendonsa", "LSD",
        "Lucas Dekker", "Lucenzo", "Lucy Dacus", "luvdosi", "Luísa Sobral", "LXNGVX", "Lyanno", "Léa Paci",
        "MAB", "Mach-Hommy", "Machine Girl", "Madelyn Grant", "Magdalena Bay", "MAGIC!", "Magoo",
        "Makayla Lynn", "Manfred Mann", "maniia", "Manta", "Manus", "Marco Sollini", "Maretu", "Mareux",
        "Marie Madeleine", "Marissa O'Donnell", "Mark Morrison", "MaRLo", "Marlon Magnée", "Marluxiam",
        "MARTIAL!", "Martin Jones", "Martina Topley-Bird", "Mary J. Blige", "Mary Lambert", "Matt Sassari",
        "Matt Skelton", "Matt Squire", "Matthew Wilder", "Mattyeux", "Maurice Ravel", "Maurizio Pollini",
        "MAX DIAZ", "Max Roach", "Maxine Nightingale", "Mazy", "Maëlle", "Mc Staff", "Mechatok", "Mediavolo",
        "mei ehara", "MeloMance", "Memento Mori", "mercury", "Mesa & Boss", "METRI", "Metric", "Metro Voices",
        "Metro Voices London", "mgk", "Michael Bublé", "Michael Cera", "Michael Drislane", "Michael Finnissy",
        "Michael Francis", "Michael Jones", "Michael Sembello", "Michelle Branch", "Mick Jagger",
        "Mickey & Sylvia", "Midwest December", "Miel De Montagne", "miercoles", "MIKA", "Mika Montag", "MIKE",
        "Mike Faist", "Mike Posner", "mikeeysmind", "Miki Matsubara", "Mila J", "Mila Josef", "Mild High Club",
        "Mindless Self Indulgence", "Mintd", "Miracle Musical", "Missy Elliott", "MMY Ash", "MNEK", "Mo Beats",
        "Modest Mouse", "Modjo", "Moisés Nieto", "Mojave 3", "Molchat Doma", "Moneybagg Yo", "Monica Barbaro",
        "Moonshine", "Moose Blood", "MOTi", "Mougleta", "Mouloudji", "Mountain", "Mousse T.", "Movements",
        "Mozart Opera Rock", "Mr Eazi", "Mr. Oizo", "Mr. Probz", "Ms Krazie", "Muddy Monk", "Muhnday",
        "Mungo Jerry", "Murat Nasyrov", "Murray Perahia", "Mustafa", "Myaap", "Mystikal", "NAAR (US)",
        "Naeleck", "Naila", "Nakama", "Namika", "Nas", "Nash Rly", "Nassi", "Natasja", "NAYEON",
        "NEIL FRANCES", "Nevada", "Nevin", "Nevve", "New Husband", "New Order", "NewDad", "NextYoungin",
        "Ngahere Wafer", "Nicky Romero", "Nico", "Nicxletina", "NIGHTMARE", "NIKI", "Nikki Natural",
        "Niko Sitaras", "Nile Rodgers", "nilöwh.", "nimphia", "Nina Simone", "Niyah DeNae", "NO STATIC",
        "NO1-NOAH", "Noise Star", "Noizu", "Normani", "NOTION", "nvrrest", "NX!ZE", "NxWorries", "Nyaruach",
        "NYNE", "Nyv", "Oakwood", "Oatmilkandcodeine", "Oberhofer", "Obey Me!", "Obey Me! Boys", "Obskür",
        "Oceano", "Oceans Ate Alaska", "Odd Future", "Of Mice & Men", "ok", "ok cuddle", "Okieriete Onaodowan",
        "Okthxbb", "Ol' Dirty Bastard", "Ola Englund", "Olga Bordas", "Oliver Tree", "Olivia", "OMI",
        "One Direction", "Oracle Sisters", "Orchestral Manoeuvres In The Dark", "ORION", "Os Quatro e Meia",
        "oskar med k", "Ouroboros", "Oyatan", "Ozuna", "Ozzy Osbourne", "P!nk", "P-Lo", "Pale Jay", "Panama",
        "Paris Combo", "Park National", "Parkway Drive", "Parson James", "Passion Parade", "Pastel Ghost",
        "Pat Metheny Group", "Patrick Wilson", "Paul Elstak", "Paul Wall", "Pavement", "Peach Pit",
        "Peach Tree Rascals", "Peaches & Herb", "Pearce Joza", "Peen", "Peggy Gou", "pennines",
        "Perspective, a Lovely Hand to Hold", "Peso Pluma", "Peter Baker", "Petrov, the Hero", "Phantogram",
        "Phil Harris", "Philharmonia Orchestra", "Phillip Phillips", "Pictures of Vernon", "Pigeon Pit",
        "Pillow Fite", "Pisse", "Placebo", "PlayaPhonk", "Playuncle Farti", "PLUTO", "POLTERGST",
        "Pomplamoose", "Poppy", "Poppy Baskcomb", "Porter Robinson", "Portishead", "Portugal. The Man",
        "POWERS", "Pras", "Preme", "Princess Chelsea", "Princess Nokia", "Punkinloveee",
        "Purple Disco Machine", "Pépite", "QKReign", "Quadeca", "r0pss", "Radu Lupu", "Rae Sremmurd",
        "Raer One", "Raffaele Giordani", "Rajé Shwari", "Rakim", "Randy Diggs", "Ray Charles", "Ray Dalton",
        "RAYE", "Rayvon", "Real Friends", "Rebecca Black", "Relient K", "Remo Drive", "removeface",
        "Remy Boyz", "Remzcore", "Renaud", "Requin Chagrin", "Retirement Party", "Reykon", "Riccardo Dernini",
        "Rich The Kid", "Richard Gere", "RichMook", "Rick Astley", "Rick James", "Rick Negron", "Ricoe",
        "Riff Raff", "Rina Sawayama", "Rina Whorgan", "Rio Da Yung Og", "Rio Romeo", "RIOPY", "River Tiber",
        "Rixh Prez", "RMR", "Rob McClure", "Rob Zombie", "Robin Thicke", "Robosonic", "Robyn", "Rocket Rese",
        "Rockin Moroccin", "Rocklife Zho", "Roisee", "Roméo Elvis", "Ron E", "Rooler", "Roots Manuva",
        "Route 94", "Roy Orbison", "Royal Blood", "Royal Philharmonic Orchestra", "RSCL", "rudo made it",
        "Ruel", "Rumi", "Russian State Symphony Orchestra", "Ruth B.", "Ryan Gosling", "S3RL", "Saba",
        "Sage The Gemini", "Salvador Sobral", "Salvatore Barbatano", "Sam Feldt", "Sam WOLFE", "Samar Foe",
        "Sampha", "Samuel T. Herring", "Santigold", "Santino Fontana", "sarahlevy", "Saska", "Saucy Santana",
        "Savage", "Savage Ga$p", "Saweetie", "Saxa Goth", "SBTRKT", "Scissor Sisters", "Scruffpuppie",
        "Sean Garrett", "Sean Kingston", "Sean Ono Lennon", "Sean Paul", "SEATBELTS", "Sebastian", "Sebxstian",
        "see through person", "See You Next Year", "Seeb", "Selecta Ghost", "Serge Blazhko", "Sergei Babayan",
        "Sergei Prokofiev", "serpentwithfeet", "Set It Off", "SG Lewis", "Sgt Slick", "Shaan",
        "Shanghai Roxi Musical Studio Choirs", "Shankar-Ehsaan-Loy", "Shankz", "Shaun Amyot", "Shay Lia",
        "Shayfer James", "She & Him", "SHEE", "Shelest Piano Duo", "Shelly", "Shudder To Think", "Shura",
        "Sickmode", "Silvia Frigato", "Simon Bernier", "Sincere Engineer", "Sirima", "SIX", "Six Dior",
        "Skee-Lo", "Skylar Grey", "Sleepy Gonzales", "Slipknot", "SLVSHY", "Smash Mouth", "Smino",
        "Smokey Robinson & The Miracles", "Snow Patrol", "Sns", "SOB X RBE", "Sofia Carson", "Soft Cell",
        "Sohodolls", "Solange", "Sonder", "Sonique", "Sophie Powers", "Sorry Mom", "Soto The Activist",
        "Soulja Boy", "Souly Had", "Spire of Lazarus", "SQL2VD", "SRI", "St. Panther",
        "St. Petersburg Philharmonic Orchestra", "St. Vincent", "Stacey Kent", "StarBoi3", "Stas Kostyushkin",
        "StaySolidRocky", "Steady Holiday", "Stephen Cleobury", "Steve Baltes", "Steve Terrell",
        "Steven Darnell", "Stevie Appleton", "Stevie Wonder", "Stevo Atambire", "StickGonBang",
        "Strawberry Switchblade", "Stunna 4 Vegas", "Sub Urban", "Sub Zero Project", "Sufjan Stevens",
        "Sukuward", "Sully", "Sunny Day Real Estate", "Sup, Muscles?", "Super Whatevr", "Superheaven",
        "Supertramp", "SUPXR", "Survivor", "Susan Egan", "Sutton Foster", "svdst",
        "Svetlana Gorokhovich & Liliya Khobotkova", "SwampStation", "SWAVAY", "Sweet Boy", "Sweet Pill",
        "Swizz Beatz", "Swordfish", "sxhinophonk", "Syd", "Sydney James Harcourt", "Sydney Rose", "T-Jones",
        "Taco", "Taeko Onuki", "Tainy", "Take Care", "Tal & Groethuysen", "Tammi Terrell", "Tangerine Kitty",
        "Tanin Jazz", "Tarah Jade", "Tayc", "Taylor Girlz", "Taylor Louderman", "Technotronic", "Teddy Hyde",
        "Teen Suicide", "Teena Marie", "Teenage Cool Kids", "Teezo Touchdown", "Tego Calderón", "TEKKCAT",
        "Tempoe", "Ten Minute Detour", "Tenacious D", "Tevin Campbell", "Texas Is The Reason",
        "Tha Alkaholiks", "That Chick Angel", "The Adventures Of Stevie V", "The Affirmations",
        "The Alan Parsons Project", "The All-American Rejects", "The Animals", "The Aquadolls", "The Archies",
        "The Army, The Navy", "The Backseat Lovers", "The Brobecks", "The Budos Band", "The Buggles",
        "The Champs", "The Chordettes", "The Commission", "The Dialectic", "The Dillinger Escape Plan",
        "The Dresden Dolls", "The Drums", "The Emotions", "The Five Stairsteps", "The Flamingos",
        "The Four Seasons", "The Frights", "The Goo Goo Dolls", "The Handsome Family",
        "The Hundred Acre Woods", "The Ink Spots", "The Isley Brothers", "The Knocks", "The Lonely Tree",
        "The Lovin' Spoonful", "The Magician", "The Main Ingredient", "The Merrier", "The Moldy Peaches",
        "The Notations", "The Notorious B.I.G.", "THE ORAL CIGARETTES", "The Orion Experience",
        "The Pirouettes", "The Roots", "The Script", "The Seattle Grace Choir", "The Shirelles",
        "The Sonder Bombs", "The Struts", "The Stygian Complex", "The Tony Visconti Trio", "The Veronicas",
        "The Water Cycle", "The Who", "The Wild Conductor", "The Wombats", "Thee Sinseers", "TheManjaKing",
        "They Owe Us", "Thomas Doherty", "Thoughts on Bowling", "Three 6 Mafia", "Tiago Francis",
        "Tiffany Day", "TIMAA", "Timothée Chalamet", "Tiny Moving Parts", "TK from Ling tosite sigure",
        "Tkay Maidza", "TMackk", "Toby Gad", "Todd Terry", "Together Pangea", "TOKYO’S REVENGE", "Tom Jones",
        "Tom Odell", "Tom Santa", "Tommy Fleece", "Tommy Ragen", "Tomo", "Tomoko Aran", "TOMÓRROW", "TONI",
        "TOOL", "Topic", "Toploader", "Toro y Moi", "Tracey K", "Train", "Train Breaks Down", "Traveler",
        "Trevor Rich", "Trey Songz", "Trivium", "Troy Denari", "Truth Hurts", "Twelve Foot Ninja",
        "TWENTY SIX", "Twin Diplomacy", "Twista", "TXKUMOON", "Tyga", "Type O Negative", "U96", "UGK",
        "Underoath", "Upon Your Dead Body", "UPSAHL", "V.I.C.", "Valentina Lisitsa", "Valentina Soto",
        "Valerie Broussard", "Valeriya", "Valter Lobo", "Van Cliburn", "Van Morrison", "Vaneese Thomas",
        "Vanessa Hudgens", "Vanilla Ice", "VaporGod", "VASSY", "Vasundhara Das", "VENDETTA", "Vengaboys",
        "Vera Lynn", "Veronica Simeoni", "Vestron Vulture", "Victony", "Village People", "Vince Staples",
        "Vinny Radio", "Vitamin String Quartet", "Vittal Flex", "VIZE", "Vladimir Feltsman", "Voyou",
        "Vylence!", "Wabie", "Waitress Original Broadway Cast Ensemble", "Wallie the Sensei", "Washed Out",
        "When In Rome", "widowdusk", "Wiener Singverein", "Wifisfuneral", "Wilbur Soot", "will.i.am", "Willa",
        "Willix", "WILLOW", "Willy William", "Wilson Pickett", "Windell Lewis", "wings for myself", "WizTheMc",
        "Wooli", "Wreckno", "Write Out Loud", "WYDROB", "X Ambassadors", "XIRA", "Yann Tiersen",
        "Yasmin Pigeon", "Yasuha", "Yawning", "Yeah Yeah Yeahs", "YKNIECE", "YNG BNZO", "YNG Martyr",
        "Yo-Yo Ma", "YOASOBI", "yobryy", "Yoko Gold", "Yolka", "You Blew It!", "Youngn MH", "Your Old Droog",
        "Yugen Blakrok", "Yung Frendi", "Yung Gravy", "yung kai", "Yung Ralph", "yunomarr", "Yuri Temirkanov",
        "Zachary Levi", "ZAPRAVKA", "Zay Hilfigerrr", "Zayion McCall", "Zeki Müren", "Ziv Zaifman",
        "ZOMBIES – Cast", "ZZ Top", "Édith Piaf", "Ñengo Flow", "Øneheart", "Блестящие", "Глюк'oZa", "Планка",
        "фрози", "ジミー", "加島優", "明美圭一", "田村唯", "百合絢斗", "矢口恭介", "糸目幸士郎", "遠野高志", "高橋　洋子", "鹿谷樹",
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
    id: "places",
    question: "Name a place Nidhi has lived",
    answers: [
      // Areas are easier; specific buildings are rarer.
      { text: "Naperville", aliases: ["naperville il", "naperville illinois"], tier: "common" },
      { text: "Evanston", aliases: ["evanston il", "evanston illinois"], tier: "common" },
      { text: "California", aliases: ["cali", "ca"], tier: "uncommon" },
      { text: "Arkansas", aliases: ["ar"], tier: "uncommon" },
      { text: "Bentonville", aliases: ["bentonville ar", "bentonville arkansas"], tier: "uncommon" },
      { text: "India", tier: "uncommon" },
      { text: "Illinois", aliases: ["il"], tier: "uncommon" },
      { text: "Elder", aliases: ["Elder Hall", "Elder dorm"], tier: "rare" },
      { text: "KD house", aliases: ["KD", "Kappa Delta", "Kappa Delta house"], tier: "rare" },
      { text: "West Fairchild", aliases: ["Fairchild"], tier: "rare" },
      { text: "2038 Sherman", aliases: ["2038 Sherman Ave", "Sherman"], tier: "legendary" },
    ],
  },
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
        ["Cross Country", "HS", ["XC", "varsity cross country"]],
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
      ]),
      // Schooler
      ...tier("uncommon", [
        { text: "Nidhi", aliases: ["nidhiii", "nidhii"] },
        { text: "Ni dih", aliases: ["nidih", "ni dihh", "nidihh"] },
        { text: "Nidiot", aliases: ["nidhiot"] },
        { text: "Niddle", aliases: ["niddled"] },
        { text: "Nidhi Gritty", aliases: ["nidhi griddy"] },
        { text: "Niddy", aliases: ["nidy"] },
      ]),
      // Too clever
      { text: "Nidhi Blue", tier: "clever", note: "nice" },
      // Rare
      ...tier("rare", [
        { text: "Nidthi", aliases: ["nidthis"] },
        { text: "Nidhism", aliases: ["nidilism"] },
        "Nodhi",
        "Nidslop",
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
    question: "Name a word, abbreviation, or phrase Nidhi texts",
    hint: "said 3+ times",
    answers: [
      // Common
      ...tier("common", [
        "bro", { text: "ur", aliases: ["your", "you're", "youre"] }, { text: "yea", aliases: ["yeah"] },
        { text: "js", aliases: ["jus", "just"] }, "nah", { text: "tho", aliases: ["though"] }, "r", "w",
        { text: "idk", aliases: ["i dont know", "i don't know"] }, "actually", { text: "rn", aliases: ["right now"] },
        "lol", { text: "cuz", aliases: ["cause", "cus"] }, { text: "imma", aliases: ["ima"] }, "okok",
        { text: "y'all", aliases: ["u guys", "you guys"] }, "need to", "mexican mango",
        { text: "im so fucking sorry", aliases: ["so sorry", "im so freaking sorry", "i'm so fucking sorry", "im so sorry"] },
      ]),
      // Ball
      ...tier("uncommon", [
        "bruh", { text: "pls", aliases: ["please", "plz"] }, { text: "bc", aliases: ["because"] },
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
        "Josh Lim", "Shayan Shabani",
        { name: "Siddharth Agrawal", aliases: ["Syd", "Sid", "Sidd", "Siddarth", "Sidharth", "Siddharth Agarwal"] },
        "Ali", "Phillip Jenouri",
        { name: "Reid Strickland", aliases: ["Reed", "Read", "Reed Strickland", "Read Strickland"] },
        "Mohammed", "Caitlyn", "Isabella Brady-Peters",
        "Ethan Weingust", "Wanhan Sun", "Arjun Cherukuri", "Jamie Obala",
      ],
      rare: [
        "Henry Peifer", "Tate Darin", "Avantika Singh", "Cheryl Zeng",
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
