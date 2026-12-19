// Leaderboard admin from the terminal.
//   npm run board -- list | seed | clear-sample | clear-all
// Uses the same store as the site: Upstash Redis when KV_REST_API_URL/TOKEN are set
// (run `npx vercel env pull .env.local` first to use production's), else .data/leaderboard.json.
import { clearAll, clearSample, seedSample, storeKind, topEntries } from "../src/lib/server/scores.ts";

const cmd = process.argv[2] ?? "list";
console.log(`store: ${storeKind}`);
if (cmd === "seed") console.log(`seeded ${await seedSample()} sample players`);
else if (cmd === "clear-sample") console.log(`removed ${await clearSample()} sample players`);
else if (cmd === "clear-all") {
  await clearAll();
  console.log("removed every score");
} else if (cmd !== "list") {
  console.log("usage: npm run board -- list | seed | clear-sample | clear-all");
  process.exit(1);
}
for (const [i, e] of (await topEntries(100)).entries())
  console.log(`${String(i + 1).padStart(3)}. ${e.name.padEnd(24)} ${String(e.depth).padStart(4)}m${e.sample ? "  (sample)" : ""}`);
