// Leaderboard / current standings (client side).
//
// Scores live on the server (src/app/api/scores, stored in Upstash Redis on Vercel,
// a local JSON file in dev). Each device gets a random player id, so a player keeps
// one row (their best dive) even if they change their name.

const NAME_KEY = "nidion.name";
const ID_KEY = "nidion.player";

export interface Standing {
  name: string;
  /** Total depth in meters (the game's score). */
  depth: number;
  id?: string;
  /** Finished dives it took (display only; ranking is by depth). */
  tries?: number;
}

export interface StandingRow extends Standing {
  /** 1-based; ties share a rank. */
  rank: number;
  /** The person playing on this device. */
  you: boolean;
}

export interface Board {
  entries: Standing[];
  /** True while any made-up sample players are on the board. */
  sample: boolean;
}

/** This device's player id (created once, kept in localStorage). */
export function playerId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/[^A-Za-z0-9_-]/g, "");
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return "anonymous-device";
  }
}

/** Everyone's best dives (top 50), without this device's own row (the end screen adds it live). */
export async function getStandings(): Promise<Board> {
  try {
    const res = await fetch("/api/scores", { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as Board;
    const me = playerId();
    return { entries: data.entries.filter((e) => e.id !== me), sample: data.sample };
  } catch {
    return { entries: [], sample: false };
  }
}

/** Private answer log for Azim: fire-and-forget, never throws, never blocks the game. */
export function logDive(payload: Record<string, unknown>): void {
  try {
    void fetch("/api/answers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, player: playerId() }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

/** Record this player's finished dive (the server keeps their best). */
export async function submitScore(entry: Standing): Promise<void> {
  try {
    await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: playerId(), name: entry.name, depth: entry.depth, tries: entry.tries ?? 1 }),
      keepalive: true,
    });
  } catch {
    /* offline: the end screen still shows their score locally */
  }
}

/** Slot the player into the board by depth (highest first) and number the rows. */
export function placePlayer(board: Standing[], me: Standing | null): StandingRow[] {
  const rows = board.map((s) => ({ ...s, you: false }));
  if (me) rows.push({ ...me, you: true });
  // on a tie the player sits below whoever got there first
  rows.sort((a, b) => b.depth - a.depth || Number(a.you) - Number(b.you));
  let rank = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.depth !== rows[i - 1].depth) rank = i + 1;
    return { ...r, rank };
  });
}

// ─── the player's name (kept on this device) ───────────────

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* private mode etc. */
  }
}
