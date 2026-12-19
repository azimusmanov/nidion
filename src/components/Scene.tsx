"use client";

// The whole world is one low-res canvas (3 CSS px per pixel, 4 on huge screens) scaled up
// with hard edges. From top to bottom: a blue/green afternoon sky with a big yellow sun,
// Kellogg Global Hub on the Lakefill, the lagoon, then
// a long dive down to the lakebed. The camera follows the goose as depth increases.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BLUEBERRY, CAKE, DIVER, DOG, DOG_PADDLE, HEART, SMALL_FISH, SQUISHY, spriteSize, type Sprite } from "@/lib/sprites";

/** How many rows of the diver sit under the waterline while she floats at the surface (chest-deep). */
const FLOAT_DEPTH = 13;

export type ScenePhase = "intro" | "playing" | "reveal" | "done";

interface Props {
  phase: ScenePhase;
  /** Current total depth in meters (the goose sinks toward this). */
  depth: number;
  maxDepth: number;
  /** Changes id to fire a ring burst around the goose. */
  pulse: { id: number; color: string } | null;
  /** The sun is the secret key: clickable only once someone has finished a dive. */
  sunActive?: boolean;
  onSun?: () => void;
}

/** World pixels per meter of depth. */
const PX_PER_M = 2.4;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// ─── color helpers ──────────────────────────────────────────

type RGB = [number, number, number];
const hexRgb = (c: string): RGB => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const pack = ([r, g, b]: RGB) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** Sample a gradient into n flat color bands (dithered between at draw time). */
function bands(stops: [number, string][], n: number): Uint32Array {
  const out = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k];
    const [t1, c1] = stops[k + 1];
    const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)));
    const a = hexRgb(c0);
    const b = hexRgb(c1);
    out[i] = pack([0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * f)) as RGB);
  }
  return out;
}

// Nidhi's colors: blue up top, sliding through aqua and mint into a warm sunny horizon.
const SKY = bands(
  [
    [0, "#173f7a"],
    [0.28, "#2f74b8"],
    [0.52, "#56aed6"],
    [0.72, "#8fd6d6"],
    [0.88, "#c6edcc"],
    [1, "#f2f4bc"],
  ],
  22,
);
const WATER = bands(
  [
    [0, "#8fd0d0"],
    [0.003, "#4f7f9f"],
    [0.012, "#2f5a88"],
    [0.07, "#1f4672"],
    [0.25, "#163659"],
    [0.5, "#0e2444"],
    [0.75, "#09172f"],
    [1, "#050b1a"],
  ],
  56,
);
const SAND = bands(
  [
    [0, "#4a4232"],
    [1, "#1c1914"],
  ],
  6,
);

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ─── sprite → canvas cache ──────────────────────────────────

const spriteCache = new WeakMap<Sprite, Map<string, HTMLCanvasElement>>();
function spriteCanvas(s: Sprite, flip = false, tint?: string): HTMLCanvasElement {
  let m = spriteCache.get(s);
  if (!m) spriteCache.set(s, (m = new Map()));
  const key = `${flip}|${tint ?? ""}`;
  let c = m.get(key);
  if (c) return c;
  const { w, h } = spriteSize(s);
  c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  s.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = s.colors[row[x]];
      if (row[x] === "." || !col) continue;
      g.fillStyle = tint ?? col;
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  m.set(key, c);
  return c;
}

// ─── Kellogg Global Hub (pre-rendered once per resize) ──────

function renderBuilding(bw: number, bh: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = bw;
  c.height = bh;
  const g = c.getContext("2d")!;
  const set = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  };
  const R = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const GLASS = ["#164660", "#21698a", "#3592ad", "#5fbcc8", "#9fe0da", "#e0f7ee"];
  const WARM = "#ffd27a";
  const WARM2 = "#f0a95a";
  const SLAB = "#e6ecf3";

  const podH = Math.max(7, Math.round(bh * 0.15));
  const podTop = bh - podH;

  // Left wing: long, flat, gridded glass box with lit offices.
  const wingW = Math.round(bw * 0.42);
  const wingTop = Math.round(bh * 0.4);
  R(0, wingTop - 1, wingW, 1, "#dfe5ee");
  R(wingW * 0.12, wingTop - 3, 6, 2, "#a7b1c3");
  R(wingW * 0.5, wingTop - 4, 4, 3, "#97a2b6");
  for (let y = wingTop; y < bh; y++) {
    const k = (y - wingTop) % 3;
    const fy = (y - wingTop) / (bh - wingTop);
    for (let x = 0; x < wingW; x++) {
      let col: string;
      if (y >= bh - 3) col = hash(x, 3) < 0.6 ? WARM : "#1d4658";
      else if (k === 0) col = (Math.floor((y - wingTop) / 3) % 3 === 0) ? "#d3e6ea" : "#153a4c";
      else if (x % 3 === 0) col = "#1a4256";
      else if (hash(Math.floor(x / 3), Math.floor((y - wingTop) / 3)) < 0.16) col = k === 2 ? WARM2 : WARM;
      else {
        // sky reflection on the glass, dithered from pale aqua (top) to deep blue
        const v = (1 - fy) * 3 + ((x + y * 2) % 37 < 3 ? 1 : 0);
        const idx = clamp(Math.floor(v + BAYER[(y & 3) * 4 + (x & 3)] - 0.5), 0, 3);
        col = ["#1f4e6c", "#2b7193", "#4a9fb8", "#94d8d4"][idx];
      }
      set(x, y, col);
    }
  }

  // Hub: glass podium + three stacked, rounded glass pods with white floor bands.
  const x0 = wingW - 3;
  const hubW = bw - x0;
  for (let y = podTop; y < bh; y++) {
    for (let x = x0; x < bw; x++) {
      let col: string;
      if (y === podTop) col = SLAB;
      else if (y === podTop + 1) col = "#7f8ba2";
      else if (y === bh - 1) col = "#101a2c";
      else if ((x - x0) % 3 === 0) col = "#123446";
      else col = hash(x, 1) < 0.55 ? (y % 2 ? WARM : WARM2) : "#1a4256";
      set(x, y, col);
    }
  }

  const span = podTop - 10;
  const pods = [
    { x: x0 + 1, w: Math.round(hubW * 0.4), top: 10 + Math.round(span * 0.32) },
    { x: x0 + Math.round(hubW * 0.58), w: hubW - Math.round(hubW * 0.58) - 1, top: 10 + Math.round(span * 0.22) },
    { x: x0 + Math.round(hubW * 0.26), w: Math.round(hubW * 0.42), top: 10 + Math.round(span * 0.02) },
  ];
  for (const { x, w, top } of pods) {
    const h = podTop - top;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if ((yy === 0 && (xx < 2 || xx >= w - 2)) || (yy === 1 && (xx < 1 || xx >= w - 1))) continue;
        const px = x + xx;
        const py = top + yy;
        if (yy % 6 === 5) {
          set(px, py, SLAB);
          continue;
        }
        const fx = xx / (w - 1);
        const fy = yy / h;
        let v = (1 - fy) * 4.4 + 0.4;
        if (fx < 0.1) v -= 1.5;
        else if (fx < 0.2) v -= 0.6;
        else if (fx > 0.92) v += 0.8;
        if (xx % 3 === 2) v -= 0.8;
        if ((px + py * 2) % 31 < 2) v += 1.3;
        const idx = clamp(Math.floor(v + BAYER[(py & 3) * 4 + (px & 3)] - 0.5), 0, GLASS.length - 1);
        let col = GLASS[idx];
        if (fy > 0.45 && yy % 6 !== 4 && hash(px, py) < 0.08) col = WARM;
        set(px, py, col);
      }
    }
    for (let yy = 5; yy < h; yy += 6) {
      set(x - 1, top + yy, SLAB);
      set(x + w, top + yy, SLAB);
    }
    // overhanging roof canopy
    R(x - 2, top - 2, w + 4, 1, "#f4f6fa");
    R(x - 2, top - 1, w + 4, 1, "#a6b1c4");
  }
  const front = pods[2];
  R(front.x + front.w * 0.2, front.top - 6, front.w * 0.5, 4, "#d5dbe5");
  R(front.x + front.w * 0.2, front.top - 3, front.w * 0.5, 1, "#a9b3c4");
  R(front.x + front.w * 0.74, front.top - 10, 1, 8, "#cfd6e0");
  R(front.x + front.w * 0.74 + 2, front.top - 9, 1, 7, "#bfc7d3");
  const p1 = pods[1];
  for (let i = 0; i < 3; i++) R(p1.x + 3 + i * 4, p1.top - 4, 2, 2, "#b8c1cf");
  return c;
}

// ─── component ──────────────────────────────────────────────

interface Cloud {
  c: HTMLCanvasElement;
  w: number;
  x: number;
  y: number;
  speed: number;
}
interface Mover {
  sprite: Sprite;
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  alpha: number;
}

/** UI that sits on top of the scene; the sun isn't clickable through these. */
const COVERS = ".panel, .done-head, .done-actions, .hud, .dock, .title-block, .reveal, .secret, .dev-btn, .btn";

export default function Scene(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const sunBtnRef = useRef<HTMLButtonElement>(null);
  // The sun button lives inside the UI layer (.stage) so panels paint over its glow ring.
  const [uiLayer, setUiLayer] = useState<Element | null>(null);
  useEffect(() => setUiLayer(document.querySelector(".stage")), []);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const ruler = rulerRef.current!;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0,
      H = 0,
      PX = 3,
      SURF = 0,
      BED = 0;
    let img!: ImageData;
    let buf!: Uint32Array;
    let building!: HTMLCanvasElement;
    let bx = 0,
      bw = 0,
      bh = 0;
    let trees = new Int16Array(0);
    let hills = new Int16Array(0);
    let glint!: HTMLCanvasElement;
    const sunPos = { x: 0, y: 0 };
    let sunR = 12;
    let sunBtnStyle = "";
    let coverTimer = 0;
    let lastSunBtn: HTMLButtonElement | null = null;
    let lamps: number[] = [];
    let clouds: Cloud[] = [];
    let snow: { x: number; y: number; s: number; ph: number }[] = [];
    let fish: Mover[] = [];
    let creatures: Mover[] = [];
    let grass: { x: number; h: number; ph: number }[] = [];
    let rocks: { x: number; w: number; h: number }[] = [];
    const bubbles: { x: number; y: number; vy: number; ph: number; big: boolean }[] = [];
    const drops: { x: number; y: number; vx: number; vy: number }[] = [];
    const rings: { r: number; life: number; color: string }[] = [];

    const gs = spriteSize(DIVER);
    const wy = (m: number) => SURF + 16 + m * PX_PER_M;
    let camY = 0;
    let gooseY = 0;
    let initialized = false;

    function makeCloud(r: () => number): Cloud {
      const w = 22 + Math.floor(r() * 36);
      const h = 8 + Math.floor(r() * 6);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d")!;
      const blobs = Array.from({ length: 3 + Math.floor(r() * 3) }, () => {
        const rad = 2 + r() * (h - 3);
        return { cx: 3 + r() * (w - 6), cy: h - rad * 0.7, rad };
      });
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!blobs.some((b) => (x - b.cx) ** 2 + ((y - b.cy) * 1.5) ** 2 <= b.rad * b.rad)) continue;
          const fy = y / h;
          g.fillStyle = fy > 0.8 ? "#9fcfe0" : fy > 0.55 ? "#dff3f4" : "#ffffff";
          g.fillRect(x, y, 1, 1);
        }
      return { c, w, x: r() * W, y: Math.round(SURF * (0.08 + r() * 0.42)), speed: 0.6 + r() * 1.4 };
    }

    function layout() {
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      PX = cw > 2200 ? 4 : 3;
      W = Math.ceil(cw / PX);
      H = Math.ceil(ch / PX);
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * PX}px`;
      canvas.style.height = `${H * PX}px`;
      img = ctx.createImageData(W, H);
      buf = new Uint32Array(img.data.buffer);

      SURF = Math.round(H * 0.6);
      const maxDepth = propsRef.current.maxDepth;
      BED = Math.round(wy(maxDepth) + 36);
      bw = clamp(Math.round(W * 0.9), 110, 390);
      bh = clamp(Math.round(bw * 0.36), 46, Math.min(112, Math.round(H * 0.3)));
      bx = Math.round((W - bw) / 2 + W * 0.03);
      building = renderBuilding(bw, bh);
      sunPos.x = Math.round(bx + bw * 0.84);
      sunPos.y = Math.round(SURF - 4 - bh * 0.98);
      sunR = clamp(Math.round(bh * 0.34), 12, 30);
      // lets the end screen leave room for the sun on narrow screens
      // where the water starts on screen (camera at the surface), for the floating heart key
      document.documentElement.style.setProperty("--water-top", `${Math.round(SURF * PX)}px`);
      document.documentElement.style.setProperty("--sun-bottom", `${Math.round((sunPos.y + sunR * 1.4) * PX)}px`);
      glint = document.createElement("canvas");
      glint.width = bw;
      glint.height = bh;

      const r = mulberry32(7);
      const n1 = r() * 10;
      hills = new Int16Array(W);
      for (let x = 0; x < W; x++)
        hills[x] = Math.round(12 + 6 * Math.sin(x * 0.035 + n1) + 4 * Math.sin(x * 0.09 + n1 * 3));
      trees = new Int16Array(W);
      for (let x = 0; x < W; x++)
        trees[x] = Math.round(5 + 3 * Math.sin(x * 0.21 + n1) + 2 * Math.sin(x * 0.57 + n1 * 2) + r() * 1.5);
      lamps = [];
      for (let x = 5; x < W; x += 13 + Math.floor(r() * 7)) lamps.push(x);
      clouds = Array.from({ length: Math.ceil(W / 70) + 2 }, () => makeCloud(r));

      const depthSpan = BED - SURF;
      snow = Array.from({ length: Math.round((W * depthSpan) / 650) }, () => ({
        x: r() * W,
        y: SURF + 6 + r() * depthSpan,
        s: 0.5 + r() * 1.5,
        ph: r() * 6,
      }));
      fish = Array.from({ length: 5 }, () => ({
        sprite: SMALL_FISH,
        x: r() * W,
        y: SURF + 10 + r() * (depthSpan - 30),
        dir: r() < 0.5 ? 1 : -1,
        speed: 4 + r() * 8,
        alpha: 0.5,
      }));
      const mv = (sprite: Sprite, m: number, speed: number, alpha: number): Mover => ({
        sprite,
        x: r() * W,
        y: wy(m),
        dir: r() < 0.5 ? 1 : -1,
        speed,
        alpha,
      });
      // the tier emojis drift around at roughly the depth their tier takes you
      const swarm: [Sprite, number, number][] = [
        [SQUISHY, 8, 0.85], [SQUISHY, 22, 0.8], [SQUISHY, 45, 0.75], [SQUISHY, 120, 0.65],
        [DOG, 30, 0.85], [DOG, 75, 0.75], [DOG, 190, 0.65],
        [HEART, 95, 0.75], [HEART, 160, 0.7], [HEART, 260, 0.65], [HEART, 330, 0.6],
        [BLUEBERRY, 230, 0.7], [BLUEBERRY, 300, 0.7], [BLUEBERRY, 400, 0.6], [BLUEBERRY, 470, 0.6],
        [CAKE, 360, 0.55], [CAKE, 520, 0.6],
      ];
      creatures = swarm
        .filter(([, m]) => m < maxDepth)
        .map(([sp, m, a]) => mv(sp, m, sp === DOG ? 5 + r() * 3 : 1.5 + r() * 3, a));
      creatures.push({ sprite: SQUISHY, x: W * 0.72, y: BED - spriteSize(SQUISHY).h / 2 + 1, dir: -1, speed: 0, alpha: 0.9 });
      grass = Array.from({ length: Math.round(W / 6) }, () => ({ x: Math.floor(r() * W), h: 6 + Math.floor(r() * 18), ph: r() * 6 }));
      rocks = Array.from({ length: Math.round(W / 14) }, () => ({ x: Math.floor(r() * W), w: 4 + Math.floor(r() * 9), h: 2 + Math.floor(r() * 4) }));

      const step = 100;
      let html = `<span style="top:${wy(0) * PX}px">0m</span>`;
      for (let m = step; m <= maxDepth; m += step) html += `<span style="top:${wy(m) * PX}px">${m}m</span>`;
      ruler.innerHTML = html;
      ruler.style.right = `${6 * PX}px`;

      if (!initialized) {
        gooseY = SURF - gs.h + FLOAT_DEPTH;
        initialized = true;
      }
    }

    function splash(x: number) {
      for (let i = 0; i < 16; i++) drops.push({ x, y: SURF - 1, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 40 });
    }

    function disc(cx: number, cy: number, rad: number, style: string) {
      ctx.fillStyle = style;
      for (let dy = -rad; dy <= rad; dy++) {
        const half = Math.round(Math.sqrt(rad * rad - dy * dy));
        ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
      }
    }

    window.addEventListener("resize", layout);
    layout();

    let lastPhase = propsRef.current.phase;
    let lastPulse = -1;
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let bubbleTimer = 0;

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += reduceMotion ? dt * 0.25 : dt;
      const p = propsRef.current;
      const gx = Math.max(4, Math.round(W * 0.16));

      if (p.phase !== lastPhase) {
        if (lastPhase === "intro") splash(gx + gs.w / 2);
        lastPhase = p.phase;
      }
      if (p.pulse && p.pulse.id !== lastPulse) {
        lastPulse = p.pulse.id;
        rings.push({ r: 2, life: 1, color: p.pulse.color });
      }

      // ── motion
      // "done" = surfacing: swim back up to the opening view of Kellogg
      const surfacing = p.phase === "done";
      const restY = SURF - gs.h + FLOAT_DEPTH;
      const targetGY = p.phase === "intro" || surfacing ? restY : wy(p.depth);
      const wasUnder = gooseY > SURF - 2;
      if (surfacing) {
        const diff = targetGY - gooseY;
        const v = clamp(Math.abs(diff) * 2.2, 60, 650) * dt;
        gooseY += Math.sign(diff) * Math.min(Math.abs(diff), v);
      } else gooseY += (targetGY - gooseY) * (1 - Math.exp(-dt * (p.phase === "intro" ? 4 : 1.6)));
      if (surfacing && wasUnder && gooseY <= SURF - 2) splash(gx + gs.w / 2);
      const floating = gooseY <= restY + 1;
      const camTarget = floating ? 0 : clamp(gooseY - H * 0.7, 0, BED + 26 - H);
      camY += (camTarget - camY) * (1 - Math.exp(-dt * 2.2));
      const cy = Math.max(0, Math.round(camY));
      const sy = (y: number) => Math.round(y - cy);
      const visible = (y: number, pad = 40) => y - cy > -pad && y - cy < H + pad;

      // ── background gradient (dithered, per pixel)
      for (let row = 0; row < H; row++) {
        const y = cy + row;
        let pal: Uint32Array, tt: number;
        if (y < SURF) (pal = SKY), (tt = y / SURF);
        else if (y < BED) (pal = WATER), (tt = (y - SURF) / (BED - SURF));
        else (pal = SAND), (tt = Math.min(1, (y - BED) / 24));
        const n = pal.length - 1;
        const base = tt * n;
        const bo = (y & 3) * 4;
        const off = row * W;
        for (let x = 0; x < W; x++) {
          const idx = Math.floor(base + BAYER[bo + (x & 3)]);
          buf[off + x] = pal[idx < 0 ? 0 : idx > n ? n : idx];
        }
      }
      ctx.putImageData(img, 0, 0);

      // ── above water
      if (cy < SURF + 4) {
        // big yellow sun in the back, peeking over the hub, with slowly turning pixel rays
        const sunX = sunPos.x;
        const sunY = sunPos.y;
        const breathe = Math.sin(t * 0.9) * 1.2;
        disc(sunX, sy(sunY), Math.round(sunR * 2.4 + breathe * 2), "rgba(255,244,170,0.10)");
        disc(sunX, sy(sunY), Math.round(sunR * 1.8 + breathe), "rgba(255,238,150,0.14)");
        disc(sunX, sy(sunY), Math.round(sunR * 1.35), "rgba(255,232,130,0.22)");
        const rays = 14;
        for (let k = 0; k < rays; k++) {
          const a = (k / rays) * Math.PI * 2 + t * 0.06;
          const len = sunR * (k % 2 ? 0.55 : 0.85) + Math.sin(t * 1.3 + k) * 1.5;
          ctx.fillStyle = k % 2 ? "rgba(255,236,140,0.35)" : "rgba(255,240,160,0.5)";
          for (let d = sunR + 3; d < sunR + 3 + len; d++)
            ctx.fillRect(Math.round(sunX + Math.cos(a) * d), sy(Math.round(sunY + Math.sin(a) * d)), 1, 1);
        }
        disc(sunX, sy(sunY), sunR, "#ffc93c");
        disc(sunX, sy(sunY) - 1, sunR - 2, "#ffdc4a");
        disc(sunX - Math.round(sunR * 0.25), sy(sunY) - Math.round(sunR * 0.3), Math.round(sunR * 0.55), "#ffec7a");
        disc(sunX - Math.round(sunR * 0.4), sy(sunY) - Math.round(sunR * 0.45), Math.max(1, Math.round(sunR * 0.18)), "#fff8c8");
        // once unlocked, hovering/focusing the sun makes it blaze with a pixel outline
        const btn = sunBtnRef.current;
        if (p.sunActive && btn && btn.matches(":hover, :focus-visible")) {
          disc(sunX, sy(sunY), sunR + 6, "rgba(255,250,210,0.35)");
          disc(sunX, sy(sunY) - 1, sunR - 1, "rgba(255,248,190,0.45)");
          ctx.fillStyle = "#fffbe0";
          const steps = Math.ceil((sunR + 2) * 6.5);
          for (let k = 0; k < steps; k++) {
            const a = (k / steps) * Math.PI * 2;
            ctx.fillRect(Math.round(sunX + Math.cos(a) * (sunR + 2)), sy(Math.round(sunY + Math.sin(a) * (sunR + 2))), 1, 1);
          }
        }
        for (const c of clouds) {
          const span = W + c.w * 2;
          const x = (((c.x + t * c.speed) % span) + span) % span - c.w;
          ctx.drawImage(c.c, Math.round(x), sy(c.y));
        }
        // a couple of birds
        ctx.fillStyle = "#1d3f5a";
        for (let i = 0; i < 2; i++) {
          const span = W + 20;
          const x = Math.round((((t * (5 + i * 2) + i * 70) % span) + span) % span) - 10;
          const y = sy(SURF * (0.25 + i * 0.08) + Math.sin(t * 0.8 + i) * 3);
          const up = Math.floor(t * 4 + i) % 2 === 0;
          ctx.fillRect(x, y + (up ? 0 : 1), 1, 1);
          ctx.fillRect(x + 1, y + 1, 1, 1);
          ctx.fillRect(x + 2, y + (up ? 0 : 1), 1, 1);
        }
        // university tower peeking out on wide screens
        if (bx > 14) {
          const tx = bx - 10;
          const base = SURF - 4;
          ctx.fillStyle = "#2c6a7e";
          ctx.fillRect(tx, sy(base - 18), 6, 18);
          ctx.fillRect(tx + 1, sy(base - 21), 4, 3);
          ctx.fillRect(tx + 2, sy(base - 24), 2, 3);
          ctx.fillRect(tx - 1, sy(base - 20), 1, 3);
          ctx.fillRect(tx + 6, sy(base - 20), 1, 3);
          ctx.fillStyle = "#ffd27a";
          ctx.fillRect(tx + 2, sy(base - 13), 2, 2);
        }
        // far hazy hills, then the tree line
        for (let x = 0; x < W; x++) {
          const h = hills[x];
          ctx.fillStyle = "#7cc4bb";
          ctx.fillRect(x, sy(SURF - 4 - h), 1, h);
          ctx.fillStyle = "#9ad6c6";
          ctx.fillRect(x, sy(SURF - 4 - h), 1, 1);
        }
        for (let x = 0; x < W; x++) {
          const h = trees[x];
          ctx.fillStyle = "#24624f";
          ctx.fillRect(x, sy(SURF - 4 - h), 1, h);
          ctx.fillStyle = "#3a8a66";
          ctx.fillRect(x, sy(SURF - 4 - h), 1, 1);
        }
        ctx.drawImage(building, bx, sy(SURF - 4 - bh));
        // sunlight glinting across the glass every few seconds
        if (!reduceMotion) {
          const cycle = (t % 9) / 9;
          if (cycle < 0.4) {
            const g = glint.getContext("2d")!;
            g.globalCompositeOperation = "source-over";
            g.clearRect(0, 0, bw, bh);
            g.drawImage(building, 0, 0);
            g.globalCompositeOperation = "source-atop";
            const gx0 = Math.round(-bh + (cycle / 0.4) * (bw + bh * 2));
            g.fillStyle = "rgba(255,255,235,0.28)";
            for (let yy = 0; yy < bh; yy++) g.fillRect(gx0 + Math.round(yy * 0.6), yy, 6, 1);
            g.fillStyle = "rgba(255,255,235,0.16)";
            for (let yy = 0; yy < bh; yy++) g.fillRect(gx0 + 9 + Math.round(yy * 0.6), yy, 2, 1);
            ctx.drawImage(glint, bx, sy(SURF - 4 - bh));
          }
        }
        // shore: grass, lakefill path, bank
        const shore: [number, string][] = [
          [4, "#5d7c40"],
          [3, "#b3a894"],
          [2, "#4e6c36"],
          [1, "#2f4a2a"],
        ];
        for (const [o, col] of shore) {
          ctx.fillStyle = col;
          ctx.fillRect(0, sy(SURF - o), W, 1);
        }
        for (const lx of lamps) {
          ctx.fillStyle = "#2a2638";
          ctx.fillRect(lx, sy(SURF - 9), 1, 5);
          ctx.fillStyle = "rgba(255,220,150,0.3)";
          ctx.fillRect(lx - 1, sy(SURF - 11), 3, 3);
          ctx.fillStyle = "#ffe3a1";
          ctx.fillRect(lx, sy(SURF - 10), 1, 1);
        }
      }

      // ── water surface: reflections, shimmer, light rays
      if (visible(SURF, 200)) {
        const reflH = Math.round(bh * 0.75);
        for (let r = 0; r < reflH; r++) {
          if ((r + Math.floor(t * 4)) % 5 === 4) continue;
          const src = bh - 1 - Math.round(r * 1.15);
          if (src < 0) break;
          const off = Math.round(Math.sin(r * 0.55 + t * 2) * (0.5 + r * 0.04));
          ctx.globalAlpha = 0.26 * (1 - r / reflH);
          ctx.drawImage(building, 0, src, bw, 1, bx + off, sy(SURF + r), bw, 1);
        }
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = "#123a4a";
        for (let x = 0; x < W; x++) {
          const off = Math.round(Math.sin(x * 0.3 + t) * 0.5);
          ctx.fillRect(x + off, sy(SURF), 1, Math.round(trees[x] * 0.7));
        }
        ctx.globalAlpha = 1;
        for (const lx of lamps) {
          for (let k = 0; k < 9; k++) {
            if (hash(lx, k + Math.floor(t * 4)) < 0.45) continue;
            ctx.fillStyle = `rgba(255,217,138,${0.7 - k * 0.07})`;
            ctx.fillRect(lx + Math.round(Math.sin(t * 3 + k)), sy(SURF + 2 + k * 2), 1, 1);
          }
        }
        ctx.fillStyle = "rgba(230,240,255,0.75)";
        for (let x = 0; x < W; x++) {
          if ((Math.floor(x + t * 6) % 13) < 8 && hash(x, 5) > 0.2) ctx.fillRect(x, sy(SURF), 1, 1);
        }
        for (let i = 0; i < 14; i++) {
          const x = Math.floor(hash(i, Math.floor(t * 1.5)) * W);
          const y = SURF + 2 + Math.floor(hash(i, 9) * 14);
          ctx.fillStyle = "rgba(225,250,245,0.6)";
          ctx.fillRect(x, sy(y), 2 + (i % 3), 1);
        }
        // the sun's glitter path on the water
        for (let k = 0; k < 26; k++) {
          const d = Math.floor(hash(k, 3) * 26);
          const spread = 2 + d * 0.9;
          const x = Math.round(sunPos.x + (hash(k, Math.floor(t * 2.5 + k)) - 0.5) * spread * 2);
          ctx.fillStyle = `rgba(255,236,140,${0.75 - d * 0.025})`;
          ctx.fillRect(x, sy(SURF + 1 + d), 1 + (k % 3 === 0 ? 1 : 0), 1);
        }
        // light shafts
        for (let k = 0; k < 5; k++) {
          const L = 140;
          const x0 = (W / 5) * k + Math.sin(t * 0.25 + k * 1.7) * 6;
          for (let d = 0; d < L; d += 1) {
            const y = SURF + 4 + d;
            if (!visible(y, 0)) continue;
            ctx.fillStyle = `rgba(200,225,255,${0.07 * (1 - d / L)})`;
            ctx.fillRect(Math.round(x0 + d * 0.35), sy(y), 3 + Math.floor(d / 30), 1);
          }
        }
      }

      // ── marine snow + background fish + creatures
      for (const s of snow) {
        s.y += s.s * dt * 2;
        if (s.y > BED) s.y = SURF + 6;
        if (!visible(s.y, 0)) continue;
        const x = (s.x + Math.sin(t * 0.6 + s.ph) * 2 + W) % W;
        ctx.fillStyle = `rgba(185,210,235,${0.25 + 0.3 * ((s.ph * 10) % 1)})`;
        ctx.fillRect(Math.round(x), sy(s.y), 1, 1);
      }
      for (const f of [...fish, ...creatures]) {
        const { w, h } = spriteSize(f.sprite);
        f.x += f.dir * f.speed * dt;
        if (f.x > W + w) f.x = -w;
        if (f.x < -w) f.x = W + w;
        if (!visible(f.y)) continue;
        const isSilhouette = f.sprite === SMALL_FISH;
        // creatures sprites face right; the silhouette faces left
        const flip = isSilhouette ? f.dir === 1 : f.dir === -1;
        // Mando doggy-paddles: swap between two leg poses a few times a second
        const paddling = f.sprite === DOG && Math.floor(t * 5 + f.x * 0.01) % 2 === 1;
        const c = spriteCanvas(paddling ? DOG_PADDLE : f.sprite, flip, isSilhouette ? "#040a18" : undefined);
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(c, Math.round(f.x), sy(f.y + Math.sin(t + f.x * 0.05) * 1.5 - h / 2));
      }
      ctx.globalAlpha = 1;

      // ── lakebed
      if (visible(BED, 60)) {
        for (const g of grass) {
          for (let i = 0; i < g.h; i++) {
            const sway = Math.round(Math.sin(t * 1.2 + g.ph + i * 0.15) * (i / g.h) * 3);
            ctx.fillStyle = i > g.h * 0.6 ? "#2f6a4f" : "#1f4a3a";
            ctx.fillRect(g.x + sway, sy(BED - i), 1, 1);
          }
        }
        // shipwreck
        const sx = Math.round(W * 0.52);
        for (let i = 0; i < 8; i++) {
          const w = 36 - i * 3;
          ctx.fillStyle = i % 2 ? "#2a2230" : "#3a2f3c";
          ctx.fillRect(sx + Math.round(i * 1.5), sy(BED - 7 + i), w, 1);
        }
        ctx.fillStyle = "#2a2230";
        ctx.fillRect(sx + 18, sy(BED - 11), 8, 4);
        for (let k = 0; k < 15; k++) ctx.fillRect(sx + 10 + Math.round(k * 0.45), sy(BED - 8 - k), 1, 1);
        ctx.fillStyle = "#4b6a7a";
        for (let k = 0; k < 4; k++) ctx.fillRect(sx + 6 + k * 6, sy(BED - 5), 1, 1);
        // the birthday cake glowing on the bottom
        const gg = spriteSize(CAKE);
        const ggx = Math.round(W * 0.24);
        disc(ggx + gg.w / 2, sy(BED - gg.h / 2), 14 + Math.round(Math.sin(t * 2) * 2), "rgba(255,122,217,0.10)");
        disc(ggx + gg.w / 2, sy(BED - gg.h / 2), 9, "rgba(255,122,217,0.12)");
        ctx.drawImage(spriteCanvas(CAKE), ggx, sy(BED - gg.h + 1));
        ctx.fillStyle = "#15171f";
        for (const rk of rocks) disc(rk.x, sy(BED + 1), Math.max(2, Math.round(rk.w / 3)), "#171922");
      }

      // ── goose
      const under = gooseY > SURF;
      const bob = floating ? Math.round(Math.sin(t * 2.2)) : Math.round(Math.sin(t * 1.5) * 1.5);
      const gyTop = Math.round(gooseY) + bob;
      const gxDraw = gx + (floating ? 0 : Math.round(Math.sin(t * 0.7) * 2));
      if (under) {
        const depthGlow = Math.min(1, (gooseY - SURF) / 300);
        disc(gxDraw + gs.w / 2, sy(gyTop + gs.h / 2), 16, `rgba(255,220,160,${0.03 + 0.06 * depthGlow})`);
        disc(gxDraw + gs.w / 2, sy(gyTop + gs.h / 2), 11, `rgba(255,220,160,${0.04 + 0.07 * depthGlow})`);
        bubbleTimer += dt;
        if (bubbleTimer > (surfacing ? 0.08 : 0.45)) {
          bubbleTimer = 0;
          bubbles.push({ x: gxDraw + gs.w - 3, y: gyTop + 1, vy: -10 - Math.random() * 10, ph: Math.random() * 6, big: Math.random() < 0.3 });
        }
      }
      ctx.drawImage(spriteCanvas(DIVER), gxDraw, sy(gyTop));
      // floating: tint whatever is below the waterline so she looks chest-deep in the lagoon
      if (gyTop < SURF && gyTop + gs.h > SURF) {
        ctx.fillStyle = "rgba(38,104,160,0.55)";
        ctx.fillRect(gxDraw - 1, sy(SURF), gs.w + 2, gyTop + gs.h - SURF);
        ctx.fillStyle = "rgba(200,235,255,0.7)";
        for (let x = -1; x < gs.w + 1; x += 2) ctx.fillRect(gxDraw + x + (Math.floor(t * 3) % 2), sy(SURF), 1, 1);
      }

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.y += b.vy * dt;
        if (b.y < SURF + 1 || b.y < cy - 10) {
          bubbles.splice(i, 1);
          continue;
        }
        const x = Math.round(b.x + Math.sin(t * 3 + b.ph) * 1.5);
        ctx.fillStyle = "rgba(210,235,255,0.75)";
        if (b.big) {
          ctx.fillRect(x, sy(b.y) - 1, 1, 1);
          ctx.fillRect(x - 1, sy(b.y), 1, 1);
          ctx.fillRect(x + 1, sy(b.y), 1, 1);
          ctx.fillRect(x, sy(b.y) + 1, 1, 1);
        } else ctx.fillRect(x, sy(b.y), 1, 1);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.vy += 140 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.vy > 0 && d.y > SURF) {
          drops.splice(i, 1);
          continue;
        }
        ctx.fillStyle = "#eaf4ff";
        ctx.fillRect(Math.round(d.x), sy(d.y), 1, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += dt * 34;
        rg.life -= dt * 0.9;
        if (rg.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = rg.life;
        ctx.fillStyle = rg.color;
        const cxr = gxDraw + gs.w / 2;
        const cyr = sy(gyTop + gs.h / 2);
        const steps = Math.ceil(rg.r * 6);
        for (let k = 0; k < steps; k++) {
          const a = (k / steps) * Math.PI * 2;
          ctx.fillRect(Math.round(cxr + Math.cos(a) * rg.r), Math.round(cyr + Math.sin(a) * rg.r), 1, 1);
        }
        ctx.globalAlpha = 1;
      }

      // ── depth ruler ticks + goose marker
      ctx.fillStyle = "rgba(220,230,255,0.4)";
      for (let m = 0; m <= p.maxDepth; m += 50) {
        const y = wy(m);
        if (!visible(y, 2)) continue;
        const major = m % 100 === 0;
        ctx.fillRect(W - (major ? 5 : 3), sy(y), major ? 5 : 3, 1);
      }
      if (under) {
        const my = sy(gyTop + gs.h / 2);
        ctx.fillStyle = "#ffd27a";
        ctx.fillRect(W - 8, my - 1, 1, 3);
        ctx.fillRect(W - 7, my, 1, 1);
        ctx.fillRect(W - 6, my, 6, 1);
      }
      ruler.style.transform = `translateY(${-cy * PX}px)`;

      // keep the sun's hit area on the sun; switch it off while panels cover it
      const btn = sunBtnRef.current;
      if (btn && p.sunActive) {
        // a freshly mounted button (dev jump, closing the note, reload) needs its position set again
        if (btn !== lastSunBtn) {
          lastSunBtn = btn;
          sunBtnStyle = "";
          coverTimer = 0;
        }
        const R = (sunR + 4) * PX;
        const bxS = Math.round(sunPos.x * PX - R);
        const byS = Math.round((sunPos.y - cy) * PX - R);
        const style = `${bxS},${byS},${R}`;
        if (style !== sunBtnStyle) {
          sunBtnStyle = style;
          btn.style.transform = `translate(${bxS}px, ${byS}px)`;
          btn.style.width = btn.style.height = `${R * 2}px`;
        }
        coverTimer -= dt;
        if (coverTimer <= 0) {
          coverTimer = 0.25;
          const cxS = sunPos.x * PX;
          const cyS = (sunPos.y - cy) * PX;
          const offscreen = cyS < 0 || cyS > window.innerHeight;
          const covered =
            offscreen ||
            document
              .elementsFromPoint(cxS, cyS)
              .some((el) => el !== btn && !!el.closest(COVERS));
          btn.dataset.covered = covered ? "1" : "0";
        }
      }

      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", layout);
    };
  }, []);

  return (
    <>
      <div className="scene" aria-hidden>
        <canvas ref={canvasRef} className="scene-canvas" />
        <div className="ruler-wrap">
          <div ref={rulerRef} className="ruler" />
        </div>
        <div className="crt" />
      </div>
      {props.sunActive &&
        uiLayer &&
        createPortal(
          <button
            ref={sunBtnRef}
            className="sun-key"
            data-covered="1"
            onClick={props.onSun}
            aria-label="The sun. Something is hidden here."
          />,
          uiLayer,
        )}
    </>
  );
}
