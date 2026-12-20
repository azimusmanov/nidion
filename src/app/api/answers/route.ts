// POST /api/answers  — the game logs a finished dive's answers here (fire-and-forget).
// GET  /api/answers  — Azim only: needs header x-admin-token = ADMIN_TOKEN.
// DELETE /api/answers?player=<id> — Azim only: drop one test player's records.
import { logAnswers, readAnswers, removeAnswersFor, type AnswerRound } from "@/lib/server/answers";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : 0;
const authed = (req: Request) => !!process.env.ADMIN_TOKEN && req.headers.get("x-admin-token") === process.env.ADMIN_TOKEN;

export async function POST(req: Request) {
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const player = str(b.player, 64);
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(player)) return Response.json({ error: "bad player" }, { status: 400 });
    const rounds: AnswerRound[] = (Array.isArray(b.rounds) ? b.rounds : []).slice(0, 20).map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      return {
        id: str(o.id, 40),
        question: str(o.question, 200),
        input: str(o.input, 120),
        guesses: (Array.isArray(o.guesses) ? o.guesses : []).slice(0, 40).map((g) => str(g, 120)),
        answer: o.answer == null ? null : str(o.answer, 200),
        tier: o.tier == null ? null : str(o.tier, 20),
        points: num(o.points, 0, 1000),
        misses: num(o.misses, 0, 999),
      };
    });
    await logAnswers({
      player,
      name: str(b.name, 24),
      tryNo: num(b.tryNo, 0, 9999),
      depth: num(b.depth, 0, 10000),
      at: Date.now(),
      rounds,
    });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false }, { status: 503 });
  }
}

export async function GET(req: Request) {
  if (!authed(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  return Response.json({ answers: await readAnswers() }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(req: Request) {
  if (!authed(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  const player = new URL(req.url).searchParams.get("player") ?? "";
  if (!player) return Response.json({ error: "player required" }, { status: 400 });
  return Response.json({ removed: await removeAnswersFor(player) });
}
