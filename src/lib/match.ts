import type { Answer } from "../data/prompts.ts";

/**
 * Canonical form for comparison: lowercase, no accents, no leading "the",
 * and only letters/digits (spaces and punctuation removed entirely, so
 * "coo-coo cooked", "coo coo cooked" and "coocoo cooked" are all the same).
 */
export function normalize(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .trim()
    .replace(/^the\s+/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Damerau-Levenshtein (optimal string alignment): typos, missing/extra letters, swapped letters. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Array<number>(n + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/** How many typos a target of this length tolerates. Short words must be exact. */
export function allowedTypos(length: number): number {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}

export interface MatchResult {
  answer: Answer;
  distance: number;
}

/** Best matching answer for a guess, or null. Exact matches win, then fewest typos. */
export function matchAnswer(guess: string, answers: Answer[]): MatchResult | null {
  const g = normalize(guess);
  if (!g) return null;

  let best: MatchResult | null = null;
  for (const answer of answers) {
    for (const form of [answer.text, ...(answer.aliases ?? [])]) {
      const target = normalize(form);
      if (!target) continue;
      if (target === g) return { answer, distance: 0 };
      if (Math.abs(target.length - g.length) > 2) continue;
      const dist = editDistance(g, target);
      if (dist <= allowedTypos(Math.min(target.length, g.length)) && (!best || dist < best.distance)) {
        best = { answer, distance: dist };
      }
    }
  }
  return best;
}
