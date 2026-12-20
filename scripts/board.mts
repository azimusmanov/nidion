// Leaderboard admin from the terminal.
//
//   npm run board -- list | seed | clear-sample | clear-all            (local store)
//   npm run board -- list | seed | clear-sample | clear-all --live     (the deployed site)
//
// Local: .data/leaderboard.json (or Upstash if KV_REST_API_URL/TOKEN are set).
// --live: calls NIDION_URL's /api/admin/sample with ADMIN_TOKEN, both read from
// .env.local (ADMIN_TOKEN must match the one set in Vercel's env vars).
import { clearAll, clearSample, seedSample, storeKind, topEntries } from "../src/lib/server/scores.ts";

const args = process.argv.slice(2);
const live = args.includes("--live");
const cmd = args.find((a) => !a.startsWith("--")) ?? "list";
const ACTIONS: Record<string, string> = { seed: "seed", "clear-sample": "clear", "clear-all": "clear-all" };
if (cmd !== "list" && !ACTIONS[cmd]) {
  console.log("usage: npm run board -- list | seed | clear-sample | clear-all [--live]");
  process.exit(1);
}

if (live) {
  const url = process.env.NIDION_URL;
  const token = process.env.ADMIN_TOKEN;
  if (!url || !token) throw new Error("set NIDION_URL and ADMIN_TOKEN in .env.local");
  console.log(`site: ${url}`);
  if (cmd !== "list") {
    const res = await fetch(`${url}/api/admin/sample`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-token": token },
      body: JSON.stringify({ action: ACTIONS[cmd] }),
    });
    console.log(res.status, await res.text());
  }
  const board = (await (await fetch(`${url}/api/scores`)).json()) as {
    entries: { id: string; name: string; depth: number; tries?: number }[];
    store: string;
  };
  console.log(`store: ${board.store}`);
  for (const [i, e] of board.entries.entries())
    console.log(`${String(i + 1).padStart(3)}. ${e.name.padEnd(24)} ${String(e.depth).padStart(4)}m  ${(e.tries ?? 1) === 1 ? "1 try" : `${e.tries} tries`}${e.id.startsWith("sample:") ? "  (sample)" : ""}`);
} else {
  console.log(`store: ${storeKind}`);
  if (cmd === "seed") console.log(`seeded ${await seedSample()} sample players`);
  else if (cmd === "clear-sample") console.log(`removed ${await clearSample()} sample players`);
  else if (cmd === "clear-all") {
    await clearAll();
    console.log("removed every score");
  }
  for (const [i, e] of (await topEntries(100)).entries())
    console.log(`${String(i + 1).padStart(3)}. ${e.name.padEnd(24)} ${String(e.depth).padStart(4)}m  ${(e.tries ?? 1) === 1 ? "1 try" : `${e.tries} tries`}${e.sample ? "  (sample)" : ""}`);
}
