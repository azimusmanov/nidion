// Private answer log: every finished dive's typed answers, for Azim only.
// Stored ONLY in its own key (nidion:answers, a Redis list, newest first);
// never touches the leaderboard keys. Local dev: .data/answers.jsonl.
import { promises as fs } from "node:fs";
import path from "node:path";
import { redis, storeKind } from "./scores.ts";

const KEY = "nidion:answers";
const KEEP = 20000;
const FILE = path.join(process.cwd(), ".data", "answers.jsonl");
let memory: string[] = [];

export interface AnswerRound {
  id: string;
  question: string;
  input: string;
  guesses?: string[];
  answer: string | null;
  tier: string | null;
  points: number;
  misses: number;
}
export interface AnswerLog {
  player: string;
  name: string;
  tryNo: number;
  depth: number;
  at: number;
  rounds: AnswerRound[];
}

export async function logAnswers(log: AnswerLog): Promise<void> {
  const line = JSON.stringify(log);
  if (storeKind === "redis") {
    await redis([["LPUSH", KEY, line], ["LTRIM", KEY, 0, KEEP - 1]]);
    return;
  }
  if (storeKind === "memory") {
    memory = [line, ...memory].slice(0, KEEP);
    return;
  }
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.appendFile(FILE, line + "\n");
}

export async function readAnswers(limit = 2000): Promise<AnswerLog[]> {
  let lines: string[];
  if (storeKind === "redis") [lines] = await redis<string[]>([["LRANGE", KEY, 0, limit - 1]]);
  else if (storeKind === "memory") lines = memory.slice(0, limit);
  else {
    try {
      lines = (await fs.readFile(FILE, "utf8")).trim().split("\n").filter(Boolean).reverse().slice(0, limit);
    } catch {
      lines = [];
    }
  }
  return (lines ?? []).map((l) => JSON.parse(l) as AnswerLog);
}

/** Remove only log entries whose player id is exactly this (used to clean up test records). */
export async function removeAnswersFor(player: string): Promise<number> {
  const all = await readAnswers(KEEP);
  const drop = all.filter((a) => a.player === player);
  if (storeKind === "redis") {
    for (const a of drop) await redis([["LREM", KEY, 1, JSON.stringify(a)]]);
    return drop.length;
  }
  return 0;
}
