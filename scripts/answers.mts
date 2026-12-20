// Read the private answer log.
//   npm run answers              (local dev store: .data/answers.jsonl)
//   npm run answers -- --live    (the live site; needs ADMIN_TOKEN + NIDION_URL in .env.local)
//   add a name to filter, e.g.  npm run answers -- --live nidhi
import { readAnswers, type AnswerLog } from "../src/lib/server/answers.ts";

const args = process.argv.slice(2);
const live = args.includes("--live");
const filter = args.find((a) => !a.startsWith("--"))?.toLowerCase();

let logs: AnswerLog[];
if (live) {
  const url = process.env.NIDION_URL, token = process.env.ADMIN_TOKEN;
  if (!url || !token) throw new Error("set NIDION_URL and ADMIN_TOKEN in .env.local");
  const res = await fetch(`${url}/api/answers`, { headers: { "x-admin-token": token } });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  logs = ((await res.json()) as { answers: AnswerLog[] }).answers;
} else logs = await readAnswers();

if (filter) logs = logs.filter((l) => l.name.toLowerCase().includes(filter));
logs.sort((a, b) => a.name.localeCompare(b.name) || a.at - b.at);
console.log(`${logs.length} dive(s)\n`);
let last = "";
for (const l of logs) {
  const who = `${l.name || "(no name)"}  [${l.player.slice(0, 8)}]`;
  if (who !== last) console.log(`━━ ${who}`);
  last = who;
  console.log(`  try ${l.tryNo} · ${l.depth}m · ${new Date(l.at).toLocaleString("en-US", { timeZone: "America/New_York" })}`);
  for (const r of l.rounds) {
    const got = r.answer ? `${r.answer} (${r.tier}, +${r.points})` : "miss";
    const tried = [...new Set((r.guesses ?? []).filter((g) => g && g !== r.input))];
    console.log(`    ${r.id.padEnd(10)} "${r.input}" → ${got}${tried.length ? `   also tried: ${tried.map((g) => `"${g}"`).join(", ")}` : ""}`);
  }
}
