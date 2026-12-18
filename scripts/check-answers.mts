// Sanity checks for src/data/prompts.ts. Run with: npm run test:match
import { DATA_NOTES, NOTE_TIERS, PROMPTS } from "../src/data/prompts.ts";
import { matchAnswer, normalize } from "../src/lib/match.ts";

let problems = 0;
const warn = (msg: string) => {
  problems++;
  console.log("  ⚠ " + msg);
};

for (const p of PROMPTS) {
  console.log(`\n${p.id}: ${p.question}`);
  const seen = new Map<string, string>();
  for (const a of p.answers) {
    if (a.note && !NOTE_TIERS.includes(a.tier)) warn(`"${a.text}" has a note but only ${NOTE_TIERS.join("/")} answers show notes`);
    for (const form of [a.text, ...(a.aliases ?? [])]) {
      const key = normalize(form);
      const owner = seen.get(key);
      if (owner && owner !== a.text) warn(`"${form}" is listed under both "${owner}" and "${a.text}"`);
      seen.set(key, a.text);
      // Every form should match back to its own answer, not a neighbor via typo tolerance.
      const m = matchAnswer(form, p.answers);
      if (m?.answer.text !== a.text) warn(`"${form}" matches "${m?.answer.text}" instead of "${a.text}"`);
    }
  }
}

// Quick spot checks of the fuzzy matcher.
const spot: [string, string, string | null][] = [
  // concerts prompt is commented out in prompts.ts for now
  // ["concerts", "lolapalooza", "Lollapalooza"],
  // ["concerts", "  THE Lollapalooza!! ", "Lollapalooza"],
  // ["concerts", "North Coast 2026", "North Coast 2026"],
  // ["concerts", "skrilex", "Skrillex (the 9/11 Chicago show)"],
  ["spotify", "david bowie", "David Bowie"],
  ["spotify", "beatles", "The Beatles"],
  ["spotify", "kanye", "Kanye West"],
  ["spotify", "tyler the creator", "Tyler, The Creator"],
  ["spotify", "azaz", "AzAz"],
  ["spotify", "carti", "Playboi Carti"],
  ["spotify", "osama son", "Osamason"],
  ["spotify", "brutalismus", "Brutalismus 3000"],
  ["spotify", "madeon", "Madeon"],
  ["spotify", "slayer", "Slayer"],
  ["spotify", "bedroque", "Lucy Bedroque"],
  ["spotify", "skrillex", "Skrillex"],
  ["spotify", "snow stripper", "Snow Strippers"],
  ["spotify", "AZAZ", "AzAz"],
  ["spotify", "az", "AzAz"],
  ["spotify", "azim", "AzAz"],
  ["spotify", "azim usmanov", "AzAz"],
  ["places", "evanston", "Evanston"],
  ["places", "il", "Illinois"],
  ["places", "kappa delta", "KD house"],
  ["places", "elder hall", "Elder"],
  ["places", "fairchild", "West Fairchild"],
  ["places", "2038 sherman ave", "2038 Sherman"],
  ["places", "bentonvile", "Bentonville"],
  // sayings prompt is commented out in prompts.ts
  // ["sayings", "coo-coo cooked", "Coo coo cooked"],
  ["groups", "run club", "Run Club (University)"],
  ["spam", "wanhan", "Wanhan Sun"],
  ["groups", "RAM", "Remote Area Medical (University)"],
  ["groups", "northwestern emergency medical organization", "NEMO (University)"],
  ["groups", "nemo", "NEMO (University)"],
  ["groups", "PCT", "Endeavor Health (work)"],
  ["groups", "patient care technician", "Endeavor Health (work)"],
  ["groups", "ascension", "Ascension (work)"],
  ["groups", "research assistant", "Feinberg (research)"],
  ["groups", "kdance", "NU KDance (University)"],
  ["groups", "k-pop dance", "NU KDance (University)"],
  ["groups", "kappa delta", "KD (University)"],
  ["groups", "founder", "Run Club (University)"],
  ["groups", "co-founder", "STEAM Dream (nonprofit)"],
  ["groups", "mentor", "NEMO (University)"],
  ["groups", "science arc mentor", "Science ARC (HS)"],
  ["groups", "EMT", "Buds Ambulance (work)"],
  ["groups", "EMS", "NEMO (University)"],
  ["groups", "segal", "Segal Design Institute (University)"],
  ["groups", "deca", "DECA (HS)"],
  ["groups", "acess centro medico", "ACCESS Centro Médico (work)"],
  ["groups", "neuqua", "Neuqua Valley (HS)"],
  ["groups", "fresenius", "Fresenius Kabi (internship)"],
  ["spotify", "juice", "Juice WRLD"],
  ["classes", "ea", "EA 1 · GEN_ENG 205-1"],
  ["classes", "EA2", "EA 2 · GEN_ENG 205-2"],
  ["classes", "engineering analysis 2", "EA 2 · GEN_ENG 205-2"],
  ["classes", "205-2", "EA 2 · GEN_ENG 205-2"],
  ["classes", "ea 4", "EA 4 · GEN_ENG 205-4"],
  ["classes", "dtc", "DTC 1 · DSGN 106-1"],
  ["classes", "dtc 2", "DTC 2 · DSGN 106-2"],
  ["classes", "orgo", "Orgo 1 · CHEM 215-1"],
  ["classes", "ochem", "Orgo 1 · CHEM 215-1"],
  ["classes", "organic chem", "Orgo 1 · CHEM 215-1"],
  ["classes", "orgo lab", "Orgo Lab 1 · CHEM 235-1"],
  ["classes", "ochem lab", "Orgo Lab 1 · CHEM 235-1"],
  ["classes", "gen chem", "Gen Chem 1 · CHEM 151"],
  ["classes", "gen chem 2", "Gen Chem 2 · CHEM 152"],
  ["classes", "gen chem lab", "Gen Chem Lab 1 · CHEM 161"],
  ["classes", "gen chem lab 2", "Gen Chem Lab 2 · CHEM 162"],
  ["classes", "calc", "Calc 1 (AP) · MATH 220-1"],
  ["classes", "calc 3", "Multivariable Calc · MATH 228-2"],
  ["classes", "calc bc", "Calc BC / Sequences & Series (AP) · MATH 226"],
  ["classes", "ap calc bc", "Calc BC / Sequences & Series (AP) · MATH 226"],
  ["classes", "ap cs", "Intro Programming (AP) · COMP_SCI 150"],
  ["classes", "java", "Intro Programming (AP) · COMP_SCI 150"],
  ["classes", "path", "PATH · PRDV 200"],
  ["classes", "studiolab", "PATH · PRDV 200"],
  ["classes", "bio lab", "Cell & Molecular Lab · BIOL_SCI 232"],
  ["classes", "bio lab 2", "Genetics & Molecular Lab · BIOL_SCI 233"],
  ["classes", "comp", "Intermediate Comp · ENGLISH 205"],
  ["classes", "lit", "AP Lit"],
  ["classes", "lang", "AP Lang"],
  ["classes", "stats", "Prob & Stats · GEN_ENG 231"],
  ["classes", "biostats", "Biostats · BMD_ENG 220"],
  ["classes", "ap bio", "AP Bio"],
  ["classes", "ap chem", "AP Chem"],
  ["classes", "mfye", "McCormick First-Year Experience 1 · PRDV 101-1"],
  ["classes", "dtc writing", "DTC Writing 1 · ENGLISH 106-1"],
  ["classes", "gen eng 205-1", "EA 1 · GEN_ENG 205-1"],
  ["classes", "GEN_ENG 205-3", "EA 3 · GEN_ENG 205-3"],
  ["classes", "psych", "Intro Psych (AP) · PSYCH 110"],
  ["classes", "sociology", "Intro to Sociology · SOCIOL 110"],
  ["classes", "medical sociology", "Health, Biomedicine, Culture & Society · SOCIOL 220"],
  ["spotify", "lana", "Lana Del Rey"],
  ["spotify", "LDR", "Lana Del Rey"],
  ["spotify", "lana del ray", "Lana Del Rey"],
  ["spotify", "bowie", "David Bowie"],
  ["spotify", "beatles", "The Beatles"],
  ["spotify", "the beatles", "The Beatles"],
  ["spotify", "AM", "Arctic Monkeys"],
  ["spotify", "arctic monkey", "Arctic Monkeys"],
  ["spotify", "tame", "Tame Impala"],
  ["spotify", "frank", "Frank Ocean"],
  ["spotify", "frank oceans", "Frank Ocean"],
  ["spotify", "weeknd", "The Weeknd"],
  ["spotify", "the weekend", "The Weeknd"],
  ["spotify", "abel", "The Weeknd"],
  ["spotify", "kanye", "Kanye West"],
  ["spotify", "ye", "Ye"],
  ["spotify", "drizzy", "Drake"],
  ["spotify", "strokes", "The Strokes"],
  ["spotify", "radio head", "Radiohead"],
  ["spotify", "mitsky", "Mitski"],
  ["spotify", "two hollis", "2hollis"],
  ["spotify", "hollis", "Hollis"],
  ["spotify", "snowstrippers", "Snow Strippers"],
  ["spotify", "lucy", "Lucy Bedroque"],
  ["spotify", "bedroque", "Lucy Bedroque"],
  ["spotify", "playboi", "Playboi Carti"],
  ["spotify", "playboy carti", "Playboi Carti"],
  ["spotify", "skrilex", "Skrillex"],
  ["spotify", "summit", "John Summit"],
  ["spotify", "ken", "Ken Carson"],
  ["spotify", "nina jirachi", "Ninajirachi"],
  ["spotify", "jirachi", "Ninajirachi"],
  ["spotify", "frank sinatra", "Frank Sinatra"],
  ["spotify", "lucy dacus", "Lucy Dacus"],
  ["spotify", "juice world", "Juice WRLD"],
  ["nicknames", "nidda", "Nidda"],
  ["nicknames", "nidh", "Nidhi"],
  ["nicknames", "bob", null],
  ["spam", "nathan", "Nathan Miller"],
  ["spam", "henry", "Henry Peifer"],
  ["spam", "brick", "Nathan R"],
  ["spam", "christian", "Christian Edwards"],
  ["spam", "ethan", "Ethan Weingust"],
  ["spam", "jonah k", "Jonah Kim"],
  ["spam", "ragu", "Raghu Thirthamattur"],
  ["spam", "raghu", "Raghu Thirthamattur"],
  ["spam", "syd", "Siddharth Agrawal"],
  ["spam", "sid", "Siddharth Agrawal"],
  ["spam", "siddhart", "Siddharth Agrawal"],
  ["spam", "haley", "Halley Liu"],
  ["spam", "ivy", "Ivy Li"],
  ["spam", "Ben OShaughnessy", "Ben O'Shaughnessy"],
  ["spam", "phillip", "Phillip Jenouri"],
  ["spam", "christian n word", "Christian Edwards"],
  ["spam", "christian neisler", "Christian Edwards"],
  ["spam", "neisler", "Christian Edwards"],
  ["spam", "edwards", "Christian Edwards"],
  ["spam", "pranav neuprane", "Pranav Neupane"],
  ["spam", "pranav", "Pranav Neupane"],
  ["spam", "momo", "Moatasem Mohy Aldeen"],
  ["spam", "moatasem", "Moatasem Mohy Aldeen"],
  ["spam", "mohy aldeen", "Moatasem Mohy Aldeen"],
  ["spam", "noah", "Noah Babel"],
  ["spam", "babel", "Noah Babel"],
  ["spam", "leanna", "Leanna Brown"],
  ["spam", "brown", "Leanna Brown"],
  ["spam", "brian", "Brian Li"],
  ["spam", "reid", "Reid Strickland"],
  ["spam", "reed", "Reid Strickland"],
  ["spam", "read", "Reid Strickland"],
  ["spam", "reed strickland", "Reid Strickland"],
  ["hrchat", "nahh", "nahh"],
  ["hrchat", "nah", "nah"],
  ["hrchat", "yall", "y'all"],
  ["hrchat", "blueberry nut", "blueberry nut"],
  ["hrchat", "blue nut", "blue nut"],
  ["hrchat", "im so fucking sorry", "im so fucking sorry"],
  ["hrchat", "so sorry", "im so fucking sorry"],
  ["hrchat", "im so fucked", "I'm so fucked"],
  ["hrchat", "lowkey", "lowk"],
  ["hrchat", "nahhh", "nahh"],
  ["hrchat", "jus", "js"],
  ["hrchat", "yesss", "yess"],
  ["hrchat", "yea", "yea"],
  ["hrchat", "yeaaa", "yeaaa"],
  ["hrchat", "ur", "ur"],
  ["hrchat", "hello", null],
];
console.log("\nspot checks");
for (const [id, guess, expected] of spot) {
  const p = PROMPTS.find((x) => x.id === id)!;
  const got = matchAnswer(guess, p.answers)?.answer.text ?? null;
  if (got !== expected) warn(`"${guess}" → ${got} (expected ${expected})`);
}

if (DATA_NOTES.length) {
  console.log("\nnotes (not errors)");
  for (const n of DATA_NOTES) console.log("  · " + n);
}

console.log(problems ? `\n${problems} problem(s)` : "\nall good ✓");
process.exit(problems ? 1 : 0);
