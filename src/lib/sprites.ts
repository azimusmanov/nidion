// Pixel-art sprites as text grids. '.' = transparent, every other char maps to a color.
// All sprites face right. Edit freely, rows don't need to be the same length.

export interface Sprite {
  rows: string[];
  colors: Record<string, string>;
}

export function spriteSize(s: Sprite) {
  return { w: Math.max(...s.rows.map((r) => r.length)), h: s.rows.length };
}

const GOOSE_ROWS = [
  "..........kkk...",
  ".........kkkkk..",
  ".........kwwkknn",
  ".........kwwkk..",
  "..........kk....",
  "..........kk....",
  "..........kk....",
  "..dd......kkc...",
  ".dddbbbbbbbbcc..",
  "ddbbbBBBBBbbccc.",
  ".dbbbbBBBBbbccc.",
  "..bbbbbbbbbccc..",
  "...cccccccccc...",
];

/** The player: a Lakefill goose. */
export const GOOSE: Sprite = {
  rows: GOOSE_ROWS,
  colors: { k: "#1c1a24", w: "#f3efe6", n: "#3b3744", d: "#26222e", b: "#6f6155", B: "#9a8a76", c: "#e4d9c6" },
};

/** Common tier: 🧀, drawn as a clear jelly cheese squishy with dimpled holes. */
export const CHEESE: Sprite = {
  rows: [
    "...oooooooooo...",
    "..oTTThhTTTTTo..",
    ".oTThhTTTTdTTTo.",
    "oTTTTTTTTTTTTTTo",
    "oFFFFFFFFFFFFFSo",
    "ohFFdDFFFFFFFSSo",
    "ohFFddFFFFdDFSSo",
    "oFFFFFFFFFddFSSo",
    "oFFFFFFdDFFFFSSo",
    "oFdDFFFddFFFFSSo",
    "oFddFFFFFFFdDSSo",
    "oFFFFFFFFFFddSSo",
    ".oSSSSSSSSSSSSo.",
    "..oooooooooooo..",
  ],
  colors: {
    o: "rgba(214,190,112,0.95)",
    T: "rgba(255,246,196,0.95)",
    F: "rgba(255,230,140,0.9)",
    S: "rgba(236,196,96,0.92)",
    d: "rgba(196,150,52,0.85)",
    D: "rgba(255,252,228,0.95)",
    h: "#ffffff",
  },
};

/** Uncommon tier: 🐕 Mando. */
export const DOG: Sprite = {
  rows: [
    "...........ee.....",
    "..........eBBe....",
    "..........BBkBB...",
    "..........BBBmmmn.",
    "t.........cBBmm...",
    ".t..BBBBBBcBBb....",
    "..tBBBBBBBBBBb....",
    "...BBBBBBBBBBb....",
    "...bBbbbbbbbBb....",
    "...B.B.....B.B....",
    "...B.B.....B.B....",
    "...k.k.....k.k....",
  ],
  colors: { B: "#a5683a", b: "#7a4a26", e: "#5e3519", k: "#2a1a10", n: "#1a1110", m: "#d6a36f", t: "#8a5530", c: "#d94b4b" },
};

/** Rare tier: 🫀. */
export const HEART: Sprite = {
  rows: [
    "...aa.vv.aa...",
    "...aa.vv.aa...",
    "...aaAvvAaa...",
    "..rRRRRRRRRr..",
    ".rRRhRRRRRRRr.",
    ".rRhRRRRRdRRr.",
    "rRRRRRRRdRRRRr",
    "rRRRRRRdRRRRRr",
    ".rRRRRRdRRRRr.",
    ".rRRRRRRdRRr..",
    "..rRRRRRRRr...",
    "...rRRRRRr....",
    "....rRRRr.....",
    ".....rRr......",
  ],
  colors: { a: "#e86a6a", A: "#c94a4a", v: "#6a7fd8", R: "#d9363e", r: "#8e1a24", h: "#ff9a9a", d: "#a82430" },
};

/** Deep Cut tier: 🫐, the blue nut. */
export const BLUEBERRY: Sprite = {
  rows: [
    "......gg......",
    ".....gGGg.....",
    "......gg......",
    ".ppppp..ppppp.",
    "pPhPPPppPhPPPp",
    "pPPPPPppPPPPPp",
    "pPPcPPppPPcPPp",
    "pPPPPPppPPPPPp",
    "pPPPpppppPPPPp",
    ".pppPhPPPpppp.",
    "...pPPPPPp....",
    "...pPPcPPp....",
    "...pPPPPPp....",
    "...pPPPPPp....",
    "....ppppp.....",
  ],
  colors: { p: "#2b2a6b", P: "#4f56b8", h: "#a6b4ff", c: "#1c1a45", g: "#4f9a4a", G: "#7fd06a" },
};

/** "One in a Nidion" secret tier. */
export const CAKE: Sprite = {
  rows: [
    "......f.......",
    ".....fFf......",
    "......F.......",
    "......c.......",
    "......c.......",
    "..pppppppppp..",
    ".pPPsPPPPsPPp.",
    ".pWWWWWWWWWWp.",
    ".pPPPPsPPPPPp.",
    ".pWWWWWWWWWWp.",
    ".pPPPPPPPPPPp.",
    "bbbbbbbbbbbbbb",
  ],
  colors: { f: "#ffe27a", F: "#ff9f43", c: "#9fd8ff", p: "#b83d7a", P: "#ff8fc4", s: "#fff3a8", W: "#fff1e0", b: "#c9c3db" },
};

/** Miss / timeout. */
export const BOOT: Sprite = {
  rows: [
    "....kkkkk.",
    "....kBBBk.",
    "....kBlBk.",
    "....kBBBk.",
    "....kBlBk.",
    "kkkkkBBBBk",
    "kBBBBBBBBk",
    "kBBBBBBBBk",
    "kkkkkkkkkk",
  ],
  colors: { k: "#231b17", B: "#6b4a35", l: "#c9b38f" },
};

/** Background fish silhouette (faces left). */
export const SMALL_FISH: Sprite = {
  rows: [".xx..x", "xxxxxx", ".xx..x"],
  colors: { x: "#000000" },
};
