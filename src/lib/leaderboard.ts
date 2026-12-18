// Leaderboard / current standings.
//
// For now this is SAMPLE DATA ONLY, so the end screen has something to show.
// To go live, replace getStandings() (and fill in submitScore()) with calls to a
// real backend; nothing else in the UI needs to change.

const NAME_KEY = "nidion.name";

export interface Standing {
  name: string;
  /** Total depth in meters (the game's score). */
  depth: number;
}

export interface StandingRow extends Standing {
  /** 1-based; ties share a rank. */
  rank: number;
  /** The person playing on this device. */
  you: boolean;
}

/** Placeholder scores (made up) until the shared leaderboard exists. */
const SAMPLE_STANDINGS: Standing[] = [
  { name: "Harika", depth: 455 },
  { name: "Tomas", depth: 410 },
  { name: "Leila", depth: 365 },
  { name: "Pranav", depth: 300 },
  { name: "Natalie", depth: 255 },
  { name: "Josh", depth: 190 },
  { name: "Shayan", depth: 120 },
];

/** True while the board is showing sample data rather than real scores. */
export const STANDINGS_ARE_SAMPLE = true;

/** Everyone else's best dives. Swap the body for a fetch() when there's a backend. */
export async function getStandings(): Promise<Standing[]> {
  return SAMPLE_STANDINGS;
}

/** Record this player's finished dive. No-op until there's a backend. */
export async function submitScore(_entry: Standing): Promise<void> {
  // e.g. await fetch("/api/scores", { method: "POST", body: JSON.stringify(_entry) });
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
