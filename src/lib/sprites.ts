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

/** Legendary tier. */
export const GOLDEN_GOOSE: Sprite = {
  rows: GOOSE_ROWS,
  colors: { k: "#a86b12", w: "#fff6c9", n: "#7a4a0a", d: "#8a5a10", b: "#e0a52a", B: "#ffd45c", c: "#fff0a8" },
};

/** Common tier. */
export const PERCH: Sprite = {
  rows: [
    "......d.d.d......",
    ".....ddddddd.....",
    "t..ddYYdYYdYYdd..",
    "tt.dYYYdYYdYYYekd",
    "tttdyyydyydyyyyyy",
    "tt.dyyyyyyyyyyyd.",
    "t...ddyyyyyyydd..",
    "......o....o.....",
  ],
  colors: { d: "#4b5e2a", Y: "#c8b842", y: "#eadf96", t: "#d9773a", o: "#e8743a", e: "#111111", k: "#c8b842" },
};

/** Uncommon tier. */
export const CRAYFISH: Sprite = {
  rows: [
    "...............a.a",
    "............a.a...",
    "t............RRCCC",
    "tt.SsSsRRRRRRRR.CC",
    "ttSSSSSRRRRRRRe.CC",
    "tt.SsSsRRRRRRRRCCC",
    "t......l.l.l.l....",
  ],
  colors: { t: "#d9744a", S: "#c4553a", s: "#8e3324", R: "#b8452f", C: "#e2643f", l: "#7a2c1f", a: "#d98b6a", e: "#111111" },
};

/** Rare tier. */
export const STURGEON: Sprite = {
  rows: [
    "T......d.d.d.d.d.d........",
    "TT...gggggggggggggggggg...",
    ".TTggGGGGGGGGGGGGGGGGGGgg.",
    "TTTgGGGGGGGGGGGGGGGGGGGeGss",
    ".TTgllllllllllllllllllllgs.",
    "T....gglllllllllllllgg.b.b.",
  ],
  colors: { T: "#5c5578", d: "#2e2a40", g: "#4a4560", G: "#8a84a8", l: "#c8c3db", e: "#111111", s: "#6f6890", b: "#3a3550" },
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
