// POST /api/admin/sample   header  x-admin-token: <ADMIN_TOKEN env var>
//   body { "action": "seed" | "clear" | "clear-all" }
// Seeds or removes the made-up sample players. Disabled unless ADMIN_TOKEN is set.
import { clearAll, clearSample, seedSample } from "@/lib/server/scores";

export async function POST(req: Request) {
  const token = process.env.ADMIN_TOKEN;
  if (!token || req.headers.get("x-admin-token") !== token) return Response.json({ error: "forbidden" }, { status: 403 });
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  if (action === "seed") return Response.json({ seeded: await seedSample() });
  if (action === "clear") return Response.json({ cleared: await clearSample() });
  if (action === "clear-all") {
    await clearAll();
    return Response.json({ cleared: "all" });
  }
  return Response.json({ error: "action must be seed, clear or clear-all" }, { status: 400 });
}
