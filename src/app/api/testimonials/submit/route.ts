import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { sourceLabel, TestimonialSubmitSchema } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * "Worked with me? Write a testimonial." Stores it as a hidden draft marked
 * submitted (RLS lets visitors insert nothing else). The owner reviews it in
 * /admin/testimonials and publishes it.
 */
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "testimonial"), 3, 30 * 60_000);
  if (!limit.ok) {
    return Response.json({ error: "Too many from here. Please try again a bit later." }, { status: 429 });
  }

  const parsed = TestimonialSubmitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Please check the form.", fields: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { website, source_url, ...rest } = parsed.data;
  if (website) return Response.json({ ok: true }); // bot: pretend success

  if (!isSupabaseConfigured) {
    return Response.json({ error: "This isn't connected yet. Please send it through the contact form instead." }, { status: 503 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("testimonials").insert({
    ...rest,
    source_url: source_url || null,
    source: source_url ? sourceLabel(source_url) : "",
    avatar_url: null,
    featured: false,
    published: false,
    submitted: true,
    sort_order: 1000,
  });
  if (error) {
    console.error("[testimonial-submit] insert failed", error.message);
    return Response.json({ error: "Something went wrong saving it. Please try again." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
