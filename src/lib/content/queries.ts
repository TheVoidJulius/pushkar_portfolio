import "server-only";
import { cache } from "react";
import demo from "../../../supabase/seed-content.json";
import { isSupabaseConfigured } from "../supabase/config";
import { createSupabaseServerClient } from "../supabase/server";
import type {
  ContentSource,
  Experience,
  PortfolioContent,
  Project,
  ShelfItem,
  Skill,
  SkillCategory,
  Sponsor,
  SupportSettings,
  Testimonial,
} from "../types";

const renamed = (s: string) => (s ?? "").replace(/\bMomo\b/g, "Mikuro");

/** Normalises numeric columns (Postgres numeric arrives as string). */
function normaliseAssistant(a: PortfolioContent["assistant"]): PortfolioContent["assistant"] {
  return {
    ...a,
    // The character was renamed; saved content may still use the old name
    name: renamed(a.name),
    greeting: renamed(a.greeting),
    personality: renamed(a.personality),
    voice_stability: Number(a.voice_stability),
    voice_style: Number(a.voice_style),
    voice_speed: Number(a.voice_speed),
    browser_pitch: Number(a.browser_pitch),
    browser_rate: Number(a.browser_rate),
  };
}

const rawDemo = demo as unknown as PortfolioContent;
const demoContent: PortfolioContent = {
  ...rawDemo,
  site: { ...rawDemo.site, meta_description: renamed(rawDemo.site.meta_description) },
  assistant: normaliseAssistant(rawDemo.assistant),
};

/**
 * Loads all portfolio content from Supabase — the single source of truth
 * for the public site AND the AI assistant.
 *
 * Visitors get only published rows (enforced by RLS). When an admin is
 * signed in and `includeDrafts` is set (preview mode), RLS also returns
 * unpublished rows and we keep them.
 *
 * If Supabase isn't configured yet, the bundled placeholder content is used
 * so the site still renders during setup. Once Supabase IS configured, a
 * database error is thrown (and shown as an error page) rather than silently
 * replacing the owner's real content with placeholders.
 */
/**
 * One round of database reads per request. `generateMetadata` and the page
 * both need the content; React's request-scoped cache makes the second call
 * reuse the first one's queries instead of running all nine again.
 * The rows already reflect what RLS lets this visitor see.
 */
const loadRows = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const [site, profile, about, contact, assistant, projects, categories, skills, experiences] = await Promise.all([
    supabase.from("site_settings").select("*").eq("id", 1).single(),
    supabase.from("profiles").select("*").eq("id", 1).single(),
    supabase.from("about_content").select("*").eq("id", 1).single(),
    supabase.from("contact_details").select("*").eq("id", 1).single(),
    supabase.from("assistant_settings").select("*").eq("id", 1).single(),
    supabase.from("projects").select("*").order("sort_order").order("created_at"),
    supabase.from("skill_categories").select("*").order("sort_order"),
    supabase.from("skills").select("*").order("sort_order"),
    supabase.from("experiences").select("*").order("sort_order").order("start_date", { ascending: false }),
  ]);

  const firstError = [site, profile, about, contact, assistant, projects, categories, skills, experiences].find(
    (r) => r.error,
  )?.error;
  if (firstError) throw new Error(firstError.message);

  return { site, profile, about, contact, assistant, projects, categories, skills, experiences };
});

/**
 * Testimonials, sponsors, the shelf and the sponsor settings. These tables
 * came in a later migration, so unlike the core content a failure here
 * (most likely: the migration hasn't been run yet) never takes the site
 * down. The sections simply stay empty and the error is logged.
 *
 * Sponsors are read through the public_sponsors view, which leaves out the
 * private contact column; the admin reads the table itself (RLS allows it).
 */
const TESTIMONIAL_COLUMNS = "id,name,role,quote,avatar_url,source_url,source,featured,published,submitted,sort_order,created_at,updated_at" as const;

// Visitors never read the UPI ID: it's fetched only when someone presses "Pay with UPI"
const SUPPORT_COLUMNS = "id,enabled,headline,blurb,price_label,checkout_url,coffee_url,upi_name,inr_amount,upi_enabled,claim_enabled,updated_at" as const;

/**
 * The database computes upi_enabled; demo content only has the ID. The ID itself
 * reaches only the admin: visitors get it from /api/sponsor/upi when they press Pay.
 */
const withUpiFlag = (s: SupportSettings, asAdmin: boolean): SupportSettings => {
  const out = { ...s, upi_enabled: s.upi_enabled ?? Boolean(s.upi_id) };
  if (!asAdmin) delete out.upi_id;
  return out;
};

const loadExtras = cache(async (asAdmin: boolean) => {
  const supabase = await createSupabaseServerClient();
  const [testimonials, sponsors, shelf, support] = await Promise.all([
    // Visitors may not read the private contact column, so they ask for the rest by name
    supabase.from("testimonials").select(asAdmin ? "*" : TESTIMONIAL_COLUMNS).order("sort_order").order("created_at"),
    asAdmin
      ? supabase.from("sponsors").select("*").order("sort_order").order("created_at")
      : supabase.from("public_sponsors").select("*").order("sort_order").order("created_at"),
    supabase.from("shelf_items").select("*").order("sort_order").order("created_at"),
    supabase.from("support_settings").select(asAdmin ? "*" : SUPPORT_COLUMNS).eq("id", 1).maybeSingle(),
  ]);
  const failed = [testimonials, sponsors, shelf, support].find((r) => r.error)?.error;
  if (failed) {
    console.warn("[content] extras unavailable (run the 20261206 migration?):", failed.message);
    return null;
  }
  return {
    testimonials: (testimonials.data ?? []) as unknown as Testimonial[],
    sponsors: (sponsors.data ?? []) as Sponsor[],
    shelf: (shelf.data ?? []) as ShelfItem[],
    support: withUpiFlag((support.data ?? demoContent.support) as unknown as SupportSettings, asAdmin),
  };
});

const emptyExtras = {
  testimonials: [] as Testimonial[],
  sponsors: [] as Sponsor[],
  shelf: [] as ShelfItem[],
  support: { ...demoContent.support, enabled: false } as SupportSettings,
};

/**
 * Loads all portfolio content from Supabase — the single source of truth
 * for the public site AND the AI assistant.
 *
 * Visitors get only published rows (enforced by RLS). When an admin is
 * signed in and `includeDrafts` is set (preview mode), RLS also returns
 * unpublished rows and we keep them.
 *
 * If Supabase isn't configured yet, the bundled placeholder content is used
 * so the site still renders during setup. Once Supabase IS configured, a
 * database error is thrown (and shown as an error page) rather than silently
 * replacing the owner's real content with placeholders.
 */
export async function getPortfolioContent(
  opts: { includeDrafts?: boolean } = {},
): Promise<{ content: PortfolioContent; source: ContentSource }> {
  if (!isSupabaseConfigured) return { content: { ...demoContent, support: withUpiFlag(demoContent.support, false) }, source: "demo" };

  const includeDrafts = Boolean(opts.includeDrafts);
  const [{ site, profile, about, contact, assistant, projects, categories, skills, experiences }, extras] = await Promise.all([
    loadRows(),
    loadExtras(includeDrafts),
  ]);
  const allSkills = (skills.data ?? []) as Skill[];
  const x = extras ?? emptyExtras;

  return {
    source: "supabase",
    content: {
      site: { ...site.data, meta_description: renamed(site.data.meta_description) },
      profile: { ...profile.data, stats: profile.data.stats ?? [] },
      about: about.data,
      contact: contact.data,
      assistant: normaliseAssistant(assistant.data),
      projects: ((projects.data ?? []) as Project[]).filter((p) => includeDrafts || p.published),
      experiences: ((experiences.data ?? []) as Experience[]).filter((e) => includeDrafts || e.published),
      skillCategories: ((categories.data ?? []) as SkillCategory[]).map((c) => ({
        ...c,
        skills: allSkills.filter((s) => s.category_id === c.id),
      })),
      testimonials: x.testimonials.filter((t) => includeDrafts || t.published),
      sponsors: x.sponsors.filter((s) => includeDrafts || s.published !== false),
      shelf: x.shelf.filter((i) => includeDrafts || i.published),
      support: x.support,
    },
  };
}

export { demoContent };
