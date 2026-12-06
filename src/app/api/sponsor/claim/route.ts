import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { SponsorClaimSchema } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * "Already paid? Claim your seat." Stores the sponsor as an unpublished row
 * (RLS only lets visitors insert drafts). The owner matches it to the
 * payment in /admin/sponsors and publishes it.
 */
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "sponsor-claim"), 3, 30 * 60_000);
  if (!limit.ok) {
    return Response.json({ error: "Too many claims from here. Please try again a bit later." }, { status: 429 });
  }

  const parsed = SponsorClaimSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Please check the form.", fields: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { website, url, logo_url, ...rest } = parsed.data;
  if (website) return Response.json({ ok: true }); // bot: pretend success

  if (!isSupabaseConfigured) {
    return Response.json({ error: "Claims aren't connected yet. Please DM me instead." }, { status: 503 });
  }

  const supabase = await createSupabaseServerClient();
  // Respect the owner's switch: no claims when the page or claims are off
  const { data: settings } = await supabase.from("support_settings").select("enabled, claim_enabled").eq("id", 1).maybeSingle();
  if (!settings?.enabled || !settings.claim_enabled) {
    return Response.json({ error: "Claims are closed right now." }, { status: 403 });
  }

  const { error } = await supabase.from("sponsors").insert({
    ...rest,
    url: url || null,
    logo_url: logo_url || null,
    published: false,
  });
  if (error) {
    console.error("[sponsor-claim] insert failed", error.message);
    return Response.json({ error: "Something went wrong saving your claim. Please try again." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
