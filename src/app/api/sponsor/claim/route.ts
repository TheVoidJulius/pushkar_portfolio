import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { SponsorClaimSchema } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * "Already paid? Claim your seat." Stores the sponsor as an unpublished row
 * (through claim_sponsor, which only saves drafts). The owner matches it to the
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

  const { website, url, logo_url, plan, ...rest } = parsed.data;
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

  // claim_sponsor() checks the switch and the links again and always saves a hidden draft
  const { error } = await supabase.rpc("claim_sponsor", {
    p_name: rest.name,
    p_url: url || null,
    p_logo_url: logo_url || null,
    p_note: rest.note,
    // Tagged so the payment is easy to look up in the UPI app or on Buy Me a Coffee
    p_contact: plan === "india" ? `UTR ${rest.contact.replace(/\s/g, "")}` : plan === "intl" ? `BMC: ${rest.contact}` : rest.contact,
  });
  if (error?.message.includes("claims_closed")) return Response.json({ error: "Claims are closed right now." }, { status: 403 });
  if (error?.message.includes("too_many")) {
    return Response.json({ error: "Lots of claims right now. Please try again in a little while." }, { status: 429 });
  }
  if (error) {
    console.error("[sponsor-claim] insert failed", error.message);
    return Response.json({ error: "Something went wrong saving your claim. Please try again." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
