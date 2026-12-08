import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  kind: z.number().int().min(0).max(3),
  color: z.number().int().min(0).max(5),
  inc: z.number().finite().min(-1).max(1),
  node: z.number().finite().min(0).max(1),
  alt: z.number().finite().min(0).max(1),
  phase: z.number().finite().min(0).max(1),
});

const COLS = "id, created_at, kind, color, inc, node, alt, phase";

// Stateless anon client. Reads are public; launches go through launch_satellite(),
// which allows 4 per visitor and 60 an hour overall.
const db = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/** The visitor, as a one-way hash of their IP: the IP itself is never stored. */
function visitor(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const salt = process.env.SATELLITE_SALT || "mikuro-satellites";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured) return Response.json({ configured: false, count: 0, items: [] });
  try {
    const s = db();
    const [{ count, error: e1 }, { data, error: e2 }, left] = await Promise.all([
      s.from("satellites").select("id", { count: "exact", head: true }),
      s.from("satellites").select(COLS).order("created_at", { ascending: false }).limit(160),
      s.rpc("satellites_left", { p_client: visitor(req) }),
    ]);
    if (e1 || e2) throw e1 ?? e2;
    return Response.json(
      { configured: true, count: count ?? data?.length ?? 0, items: data ?? [], left: left.error ? null : left.data },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[satellites] read failed", err instanceof Error ? err.message : err);
    return Response.json({ configured: false, count: 0, items: [] });
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured) return Response.json({ error: "not_configured" }, { status: 503 });
  const rl = rateLimit(clientKey(req, "satellites"), 3, 10 * 60_000);
  if (!rl.ok) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const b = parsed.data;
  const { data, error } = await db()
    .rpc("launch_satellite", {
      p_client: visitor(req),
      p_kind: b.kind,
      p_color: b.color,
      p_inc: b.inc,
      p_node: b.node,
      p_alt: b.alt,
      p_phase: b.phase,
    })
    .single();
  // Out of launches for good, or the whole sky is full for this hour
  if (error?.message.includes("satellite_limit")) return Response.json({ error: "limit", left: 0 }, { status: 429 });
  if (error?.message.includes("satellite_busy")) return Response.json({ error: "busy" }, { status: 429, headers: { "Retry-After": "900" } });
  if (error || !data) {
    console.error("[satellites] insert failed", error?.message);
    return Response.json({ error: "failed" }, { status: 502 });
  }
  return Response.json(data, { status: 201 });
}
