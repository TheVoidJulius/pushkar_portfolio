import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * Who to pay for a UPI seat. The UPI ID is never in the page itself; it's handed
 * out here, rate-limited, only when someone presses "Pay with UPI".
 */
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "sponsor-upi"), 10, 10 * 60_000);
  if (!limit.ok) {
    return Response.json({ error: "Too many tries from here. Please wait a few minutes." }, { status: 429 });
  }
  if (!isSupabaseConfigured) {
    return Response.json({ error: "UPI isn't set up yet." }, { status: 503 });
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("sponsor_upi");
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row?.upi_id) {
    if (error) console.error("[sponsor-upi]", error.message);
    return Response.json({ error: "UPI payments are closed right now." }, { status: 404 });
  }
  return Response.json(
    { id: row.upi_id as string, name: (row.upi_name as string) || "", amount: Number(row.inr_amount) || 299 },
    { headers: { "Cache-Control": "no-store" } },
  );
}
