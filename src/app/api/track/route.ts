import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Collects the site's own analytics (see the analytics migration). The browser
 * sends small batches with sendBeacon; this adds the coarse context the
 * dashboard groups by and hands them to record_events(). No IP or user agent
 * is stored: the visitor id is a hash that changes every day.
 */

const db = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|headless|lighthouse|pagespeed|playwright|puppeteer|curl|wget|python|node-fetch|axios/i;

// Not a secret anyone needs: with a daily rotation and 64 bits kept, it only has
// to stop the id being a bare hash of an IP. Set ANALYTICS_SALT to change it.
const SALT = process.env.ANALYTICS_SALT || "pushkar-portfolio-analytics";

function visitorId(req: Request, ua: string) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`${SALT}|${day}|${ip}|${ua}`).digest("hex").slice(0, 16);
}

function device(ua: string): "phone" | "tablet" | "desktop" {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) return "phone";
  return "desktop";
}

function browser(ua: string) {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/Firefox|FxiOS/.test(ua)) return "Firefox";
  if (/Chrome|CriOS/.test(ua)) return "Chrome";
  if (/Safari/.test(ua)) return "Safari";
  return "Other";
}

function os(ua: string) {
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Other";
}

/** The referring site's host, only when it's another site. */
function refHost(raw: unknown, req: Request) {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, "");
    const own = new URL(req.url).hostname.toLowerCase().replace(/^www\./, "");
    // Own domain and its Vercel previews count as internal
    if (!host || host === own || (host.endsWith(".vercel.app") && host.startsWith("pushkar"))) return null;
    return /^[a-z0-9.-]{1,80}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

type Event = { k: string; p: string; n?: string; v?: number };
const KINDS = new Set(["pageview", "section", "click", "leave"]);

function clean(raw: unknown): Event[] {
  if (!Array.isArray(raw)) return [];
  const out: Event[] = [];
  for (const e of raw.slice(0, 25)) {
    if (!e || typeof e !== "object") continue;
    const { k, p, n, v } = e as Record<string, unknown>;
    if (typeof k !== "string" || !KINDS.has(k)) continue;
    if (typeof p !== "string" || !/^\/[A-Za-z0-9/_.-]{0,119}$/.test(p) || p.startsWith("/admin") || p.startsWith("/api")) continue;
    out.push({
      k,
      p,
      ...(typeof n === "string" && n ? { n: n.slice(0, 60) } : {}),
      ...(typeof v === "number" && Number.isFinite(v) && v >= 0 ? { v: Math.min(86400, Math.round(v)) } : {}),
    });
  }
  return out;
}

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return done();
  if (!rateLimit(clientKey(req, "track"), 120, 10 * 60_000).ok) return done();

  let body: Record<string, unknown>;
  try {
    // sendBeacon posts text/plain, so the body is read as text
    const text = await req.text();
    if (text.length > 8000) return done();
    body = JSON.parse(text);
  } catch {
    return done();
  }
  const session = typeof body.s === "string" && /^[A-Za-z0-9]{8,24}$/.test(body.s) ? body.s : null;
  const events = clean(body.e);
  if (!session || !events.length || !isSupabaseConfigured) return done();

  const country = req.headers.get("x-vercel-ip-country")?.trim().toUpperCase() || null;
  const { error } = await db().rpc("record_events", {
    p_visitor: visitorId(req, ua),
    p_session: session,
    p_country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    p_device: device(ua),
    p_browser: browser(ua),
    p_os: os(ua),
    p_referrer: refHost(body.r, req),
    p_events: events,
  });
  // Until the migration is applied this fails quietly; the site never depends on it
  if (error && error.code !== "PGRST202") console.error("[track]", error.message);
  return done();
}
