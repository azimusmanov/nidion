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

/** Common tier: 🪨, drawn as a frosted lavender faceted squishy ball. */
export const SQUISHY: Sprite = {
  rows: [
    ".....oooooo.....",
    "...ooLLLeMMMoo..",
    "..oLLhLLeMMMMMo.",
    ".oLhhLLeMeMMMMMo",
    ".oLhLLeMMMeeMMDo",
    "oLLLLeMMMMMMeDDo",
    "oeeeeMMMMMMMMeDo",
    "oMMMeLLLLLMMMeDo",
    "oMMeLLLhLLLMMeDo",
    "oMMeLLLLLLLeeDDo",
    "oDMMeLLLLLeMMDDo",
    ".oDMMeeeeeMMDDo.",
    ".oDDMMMMeMMMDDo.",
    "..oDDDMMeMDDDo..",
    "...ooDDDeDDDoo..",
    ".....oooooo.....",
  ],
  colors: {
    o: "rgba(112,104,160,0.95)",
    L: "rgba(200,194,234,0.93)",
    M: "rgba(164,156,208,0.92)",
    D: "rgba(128,120,180,0.93)",
    e: "rgba(222,217,248,0.95)",
    h: "#f6f4ff",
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

/** Mando mid-paddle: the second frame of the doggy paddle in the water (legs kicked out). */
export const DOG_PADDLE: Sprite = {
  rows: [
    ...DOG.rows.slice(0, 9),
    "..B..B.....B...B..",
    ".B....B...B.....B.",
    "k......k.k.......k",
  ],
  colors: DOG.colors,
};

/** The player: Nidhi in a deep-dive suit, maroon hair floating inside a bubble helmet. Faces right. */
export const DIVER: Sprite = {
  rows: [
    "......gggggg......",
    "....ggGGGGGGgg....",
    "...gGGHHHHHGGwg...",
    "..gGHHHHhhHHGGwg..",
    "..gHHHhHSSSSHGGg..",
    ".gGHHHHSSSkSSkGGg.",
    ".gGHHHHSSSSSSSGGg.",
    ".gGHHHHSSSSSmSGGg.",
    ".gGHHHHHSSSSSGGGg.",
    "..gGHHHH.ssGGGGg..",
    "..gGGHHHGssGGGGg..",
    "...gggggggggggg...",
    "..YYYYYYYYYYYYYY..",
    "..YyyyyyyyyyyyyY..",
    ".TTUUUUUUUUUUUU...",
    ".TTUuuUUULUUUUUAA.",
    ".TTUuUUUUUUUUUUUAa",
    ".TTUUUUUUUUUUUU.aa",
    ".TTRRRRRRRRRRRR...",
    "..TUUUUUUUUUUUU...",
    "...UUUUU..UUUUU...",
    "...UUUUU..UUUUU...",
    "...UUuU....UUuU...",
    "...KKKKK...KKKKK..",
    "..KKKKKK...KKKKKK.",
  ],
  colors: {
    g: "#d8f3ff", // helmet rim
    G: "rgba(150,210,255,0.28)", // glass
    w: "#ffffff", // glare
    H: "#7d1f35", // maroon hair
    h: "#a8324c", // hair highlight
    S: "#8b5a3c", // skin
    s: "#6e4329", // neck shadow
    k: "#1b1010", // eyes
    m: "#5a2a1e", // smile
    Y: "#e0a94a", // brass collar
    y: "#a5722a",
    U: "#26557f", // suit
    u: "#3f7bb0", // suit highlight
    A: "#26557f", // arm
    a: "#1f2b38", // glove
    L: "#ffe27a", // chest light
    T: "#b8c2cc", // air tank
    R: "#5a3522", // belt
    K: "#1a2230", // boots
  },
};

/** Rare tier: 🫀. */
export const HEART: Sprite = {
  // anatomical heart (🫀), drawn in the same style as the other tier icons:
  // one dark outline, a main fill, one accent shade, 14px wide
  rows: [
    "....ob..bo....",
    "....ob..bo....",
    "..oooRRRRooo..",
    ".oRRhRRRRRRRo.",
    "oRRhRRRRRRdRRo",
    "oRRRRRRRRdRRRo",
    "oRRRRRRRdRRRRo",
    ".oRRRRRdRRRRo.",
    "..oRRRRRdRRo..",
    "...oRRRRRRo...",
    ".....oRRo.....",
    "......oo......",
  ],
  colors: { o: "#8e1a24", R: "#ff5a64", d: "#c22f3a", h: "#ffb3b8", b: "#6a7fd8" },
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

/** 🧠 Too Clever (legend only for now). */
export const BRAIN: Sprite = {
  rows: [
    "....oooooo....",
    "..ooPPpPPPoo..",
    ".oPPPpPPpPPPo.",
    "oPPpPPPpPPPpPo",
    "oPpPPpPPpPPPpo",
    "oPPPpPPpPPpPPo",
    "oPpPPPpPPPPpPo",
    ".oPPpPPpPpPPo.",
    "..oooPPPPooo..",
    ".....oPPo.....",
    "......oo......",
  ],
  colors: { o: "#b8467e", P: "#ffa3c8", p: "#e0679f" },
};

/** Ran out of time: 😭. */
export const CRY: Sprite = {
  rows: [
    "....oooooo....",
    "..ooYYYYYYoo..",
    ".oYYYYYYYYYYo.",
    ".oYkkYYYYkkYo.",
    "oYYYYYYYYYYYYo",
    "oYTYYYYYYYYTYo",
    "oYTYYkkkkYYTYo",
    "oYTYkMMMMkYTYo",
    "oYTYkMMMMkYTYo",
    ".oTYYkkkkYYTo.",
    ".oTYYYYYYYYTo.",
    "..TTooooooTT..",
    ".TTT......TTT.",
  ],
  colors: { o: "#c98a1a", Y: "#ffd24a", k: "#5a3a10", M: "#8a2a2a", T: "#5fb8ff" },
};

/** (Unused now, kept for the lakebed or later.) */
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
