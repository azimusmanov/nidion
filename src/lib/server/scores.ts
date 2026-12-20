// Server-side leaderboard store.
//
// Production: Upstash Redis (what Vercel's "KV" storage is now), reached over its
// REST API with plain fetch(), so there's no extra package. Vercel sets
// KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL/_TOKEN) when the
// database is connected to the project.
//
// Local / no store configured: a JSON file in .data/ (dev), or memory as a last resort.
//
// Data model (Redis):
//   nidion:board       sorted set   member = player id, score = best depth (m)
//   nidion:entries     hash         player id -> JSON { id, name, depth, at, plays, sample? }
//   nidion:sample-ids  set          ids of the made-up sample players (so they can be cleared)

import { promises as fs } from "node:fs";
import path from "node:path";
import { SAMPLE_PLAYERS } from "./sample.ts";

export interface Entry {
  id: string;
  name: string;
  depth: number;
  /** ms since epoch of the best dive */
  at: number;
  /** Times this device posted (one per reveal). */
  plays: number;
  /** Finished dives the player took, as their device counted them (display only). Old rows: 1. */
  tries?: number;
  sample?: boolean;
}

const K = { board: "nidion:board", entries: "nidion:entries", sample: "nidion:sample-ids" };

const REST_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const REST_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
export const storeKind: "redis" | "file" | "memory" = REST_URL && REST_TOKEN ? "redis" : process.env.VERCEL ? "memory" : "file";

// ─── Redis over REST ───────────────────────────────────────

type Cmd = (string | number)[];
export async function redis<T = unknown>(cmds: Cmd[]): Promise<T[]> {
  const res = await fetch(`${REST_URL}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REST_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`redis ${res.status}: ${await res.text()}`);
  const out = (await res.json()) as { result?: T; error?: string }[];
  const err = out.find((r) => r.error);
  if (err) throw new Error(`redis: ${err.error}`);
  return out.map((r) => r.result as T);
}

// ─── local fallback (file in dev, memory otherwise) ───────

const FILE = path.join(process.cwd(), ".data", "leaderboard.json");
let memory: Record<string, Entry> | null = null;
async function readLocal(): Promise<Record<string, Entry>> {
  if (storeKind === "memory") return (memory ??= {});
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}
async function writeLocal(all: Record<string, Entry>) {
  if (storeKind === "memory") {
    memory = all;
    return;
  }
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(all, null, 2));
}

// ─── API used by the routes and the CLI ───────────────────

export async function topEntries(limit = 50): Promise<Entry[]> {
  if (storeKind !== "redis") {
    return Object.values(await readLocal())
      .sort((a, b) => b.depth - a.depth || a.at - b.at)
      .slice(0, limit);
  }
  const [ids] = await redis<string[]>([["ZRANGE", K.board, 0, limit - 1, "REV"]]);
  if (!ids?.length) return [];
  const [raw] = await redis<(string | null)[]>([["HMGET", K.entries, ...ids]]);
  return raw.filter((r): r is string => !!r).map((r) => JSON.parse(r) as Entry);
}

/** Save a finished dive. Keeps each player's best depth; always updates their name. */
export async function submit(input: { id: string; name: string; depth: number; tries: number }): Promise<Entry> {
  const now = Date.now();
  if (storeKind !== "redis") {
    const all = await readLocal();
    const prev = all[input.id];
    const better = !prev || input.depth > prev.depth;
    const e: Entry = {
      id: input.id,
      name: input.name,
      depth: better ? input.depth : prev.depth,
      at: better ? now : prev.at,
      plays: (prev?.plays ?? 0) + 1,
      tries: Math.max(prev?.tries ?? 1, input.tries),
    };
    all[input.id] = e;
    await writeLocal(all);
    return e;
  }
  const [prevRaw] = await redis<string | null>([["HGET", K.entries, input.id]]);
  const prev = prevRaw ? (JSON.parse(prevRaw) as Entry) : null;
  const better = !prev || input.depth > prev.depth;
  const e: Entry = {
    id: input.id,
    name: input.name,
    depth: better ? input.depth : prev!.depth,
    at: better ? now : prev!.at,
    plays: (prev?.plays ?? 0) + 1,
    tries: Math.max(prev?.tries ?? 1, input.tries),
  };
  await redis([
    ["HSET", K.entries, e.id, JSON.stringify(e)],
    ["ZADD", K.board, e.depth, e.id],
  ]);
  return e;
}

/** Add the made-up sample players (safe to run twice). */
export async function seedSample(): Promise<number> {
  const at = Date.now() - 86_400_000;
  const entries: Entry[] = SAMPLE_PLAYERS.map((s, i) => ({ id: `sample:${i + 1}`, name: s.name, depth: s.depth, at: at + i, plays: 1, tries: s.tries, sample: true }));
  if (storeKind !== "redis") {
    const all = await readLocal();
    for (const e of entries) all[e.id] = e;
    await writeLocal(all);
    return entries.length;
  }
  await redis([
    ...entries.map((e): Cmd => ["HSET", K.entries, e.id, JSON.stringify(e)]),
    ...entries.map((e): Cmd => ["ZADD", K.board, e.depth, e.id]),
    ["SADD", K.sample, ...entries.map((e) => e.id)],
  ]);
  return entries.length;
}

/** Remove only the sample players. Real scores are untouched. */
export async function clearSample(): Promise<number> {
  if (storeKind !== "redis") {
    const all = await readLocal();
    const ids = Object.keys(all).filter((id) => all[id].sample);
    for (const id of ids) delete all[id];
    await writeLocal(all);
    return ids.length;
  }
  const [ids] = await redis<string[]>([["SMEMBERS", K.sample]]);
  if (!ids?.length) return 0;
  await redis([["ZREM", K.board, ...ids], ["HDEL", K.entries, ...ids], ["DEL", K.sample]]);
  return ids.length;
}

/** Wipe everything (sample and real). Only for resets before launch. */
export async function clearAll(): Promise<void> {
  if (storeKind !== "redis") return writeLocal({});
  await redis([["DEL", K.board], ["DEL", K.entries], ["DEL", K.sample]]);
}
