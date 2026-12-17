// Per-device play history, kept in localStorage.
// Each person gets 1 dive + MAX_REPLAYS replays. Viewing all answers forfeits any replays left.
// (Clearing site data resets it. Fine for a friends-only game; the backend can enforce it later.)

import { GAME } from "../data/prompts.ts";

export const MAX_REPLAYS = 2;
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
  /** Chose to see all answers, so no more replays. */
  revealed: boolean;
  /** The most recent finished dive, to restore the end screen. */
  last: SavedRound[] | null;
}

export const FRESH: Progress = { started: 0, revealed: false, last: null };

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

export const replaysLeft = (p: Progress) => Math.max(0, MAX_REPLAYS + 1 - p.started);
export const outOfDives = (p: Progress) => p.revealed || p.started > MAX_REPLAYS;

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
