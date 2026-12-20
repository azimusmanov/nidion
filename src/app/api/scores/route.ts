// GET  /api/scores          -> { entries: [{ id, name, depth }], sample: boolean, store }
// POST /api/scores          { id, name, depth } -> { entry }
import { PROMPTS, TIERS } from "@/data/prompts";
import { storeKind, submit, topEntries } from "@/lib/server/scores";

const MAX_DEPTH = PROMPTS.reduce((sum, p) => sum + Math.max(...p.answers.map((a) => TIERS[a.tier].points)), 0);
const ID = /^[A-Za-z0-9_-]{8,64}$/;

export async function GET() {
  try {
    const entries = await topEntries(50);
    return Response.json(
      {
        entries: entries.map(({ id, name, depth, tries }) => ({ id, name, depth, tries: tries ?? 1 })),
        sample: entries.some((e) => e.sample),
        store: storeKind,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error(e);
    return Response.json({ error: "leaderboard unavailable" }, { status: 503 });
  }
}

export async function POST(req: Request) {
  let body: { id?: unknown; name?: unknown; depth?: unknown; tries?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ").slice(0, 24) : "";
  const depth = typeof body.depth === "number" ? Math.round(body.depth) : NaN;
  if (!ID.test(id) || id.startsWith("sample:")) return Response.json({ error: "bad id" }, { status: 400 });
  if (!name) return Response.json({ error: "name required" }, { status: 400 });
  if (!Number.isFinite(depth) || depth < 0 || depth > MAX_DEPTH) return Response.json({ error: "bad depth" }, { status: 400 });
  const tries = typeof body.tries === "number" && Number.isFinite(body.tries) ? Math.min(999, Math.max(1, Math.round(body.tries))) : 1;
  try {
    const entry = await submit({ id, name, depth, tries });
    return Response.json({ entry: { id: entry.id, name: entry.name, depth: entry.depth, tries: entry.tries ?? 1 } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "leaderboard unavailable" }, { status: 503 });
  }
}
