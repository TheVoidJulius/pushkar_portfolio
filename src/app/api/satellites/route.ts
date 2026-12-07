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

// Stateless anon client: RLS is the only gate (select + range-checked insert).
const db = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

export async function GET() {
  if (!isSupabaseConfigured) return Response.json({ configured: false, count: 0, items: [] });
  try {
    const s = db();
    const [{ count, error: e1 }, { data, error: e2 }] = await Promise.all([
      s.from("satellites").select("id", { count: "exact", head: true }),
      s.from("satellites").select(COLS).order("created_at", { ascending: false }).limit(160),
    ]);
    if (e1 || e2) throw e1 ?? e2;
    return Response.json({ configured: true, count: count ?? data?.length ?? 0, items: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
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
  const { data, error } = await db().from("satellites").insert(parsed.data).select(COLS).single();
  if (error || !data) {
    console.error("[satellites] insert failed", error?.message);
    return Response.json({ error: "failed" }, { status: 502 });
  }
  return Response.json(data, { status: 201 });
}
