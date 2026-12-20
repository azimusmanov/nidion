// Per-device play history, kept in localStorage.
// Replays are unlimited; this just remembers dive count, whether answers are unlocked, and the last run.

import { GAME } from "../data/prompts.ts";

const KEY = "nidion.progress.v1";
const DEV_KEY = "nidion.dev";

export interface SavedRound {
  id: string;
  input: string;
  answer: string | null;
  misses: number;
}

export interface Progress {
  /** Dives started (a refresh mid-dive still uses one up). */
  started: number;
  /** Has opened the full answer lists (they stay unlocked). */
  revealed: boolean;
  /** The most recent finished dive, to restore the end screen. */
  last: SavedRound[] | null;
  /** Best depth over every finished dive on this device (posted when answers are revealed). */
  best: number;
  /** Finished dives on this device ("tries", shown on the leaderboard). */
  tries: number;
}

export const FRESH: Progress = { started: 0, revealed: false, last: null, best: 0, tries: 0 };

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...FRESH, ...JSON.parse(raw) } : FRESH;
  } catch {
    return FRESH;
  }
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode etc. */
  }
}

// ─── the dive in progress, so a reload picks up where you left off ───

const RUN_KEY = "nidion.run.v1";

export interface SavedRun {
  phase: "playing" | "reveal" | "done";
  index: number;
  rounds: SavedRound[];
  /** When the current question's air runs out (ms timestamp), so reloading doesn't reset the timer. */
  deadline: number | null;
}

export function loadRun(): SavedRun | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    return raw ? (JSON.parse(raw) as SavedRun) : null;
  } catch {
    return null;
  }
}

export function saveRun(run: SavedRun | null) {
  try {
    if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run));
    else localStorage.removeItem(RUN_KEY);
  } catch {
    /* private mode etc. */
  }
}

/**
 * Dev button shows when GAME.devMode is on, in `next dev`, or once you've opened the site with
 * ?dev=1 (so you can still use it on the live site after turning devMode off).
 */
export function devEnabled(): boolean {
  if (GAME.devMode || process.env.NODE_ENV !== "production") return true;
  try {
    const q = new URLSearchParams(window.location.search).get("dev");
    if (q === "1") localStorage.setItem(DEV_KEY, "1");
    if (q === "0") localStorage.removeItem(DEV_KEY);
    return localStorage.getItem(DEV_KEY) === "1";
  } catch {
    return false;
  }
}
