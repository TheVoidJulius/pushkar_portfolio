import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * What Pushkar is listening to, for the card in About. Spotify scrobbles to
 * Last.fm, and Last.fm's API needs only a free key (Spotify's own API now
 * needs Premium). The key never leaves the server; the answer is cached at
 * the edge for 30 seconds, so Last.fm sees at most ~2 requests a minute.
 */

export type NowPlaying =
  | { enabled: false }
  | {
      enabled: true;
      playing: boolean;
      title: string;
      artist: string;
      album: string;
      art: string | null;
      url: string | null;
      /** Unix seconds when it was played; null while playing. */
      at: number | null;
    };

const off = (maxAge: number) =>
  Response.json({ enabled: false } satisfies NowPlaying, {
    headers: { "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}` },
  });

// Last.fm's grey star, sent when a track has no cover
const PLACEHOLDER = "2a96cbd8b46e442fc41c2b86b821562f";

type LfmImage = { size?: string; "#text"?: string };
type LfmTrack = {
  name?: string;
  url?: string;
  artist?: { "#text"?: string; name?: string };
  album?: { "#text"?: string };
  image?: LfmImage[];
  date?: { uts?: string };
  "@attr"?: { nowplaying?: string };
};

const text = (s: unknown, max = 200) => (typeof s === "string" ? s.trim().slice(0, max) : "");

function art(images: LfmImage[] | undefined) {
  const list = Array.isArray(images) ? images : [];
  const pick = list.find((i) => i.size === "extralarge") ?? list.find((i) => i.size === "large") ?? list.at(-1);
  const src = pick?.["#text"];
  if (!src || src.includes(PLACEHOLDER)) return null;
  try {
    const u = new URL(src);
    // Covers come from Last.fm's CDN (lastfm.freetls.fastly.net)
    const ok = u.protocol === "https:" && (/(^|\.)last\.fm$/.test(u.hostname) || u.hostname === "lastfm.freetls.fastly.net");
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}

const safeUrl = (s: unknown) => {
  try {
    const u = new URL(String(s));
    return u.protocol === "https:" && /(^|\.)last\.fm$/.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
};

export async function GET() {
  const key = process.env.LASTFM_API_KEY;
  if (!key || !isSupabaseConfigured) return off(300);

  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: site } = await db.from("site_settings").select("show_now_playing, lastfm_user").eq("id", 1).maybeSingle();
  const user = typeof site?.lastfm_user === "string" ? site.lastfm_user : "";
  if (!site?.show_now_playing || !/^[A-Za-z][A-Za-z0-9_-]{1,14}$/.test(user)) return off(60);

  const api = new URL("https://ws.audioscrobbler.com/2.0/");
  api.search = new URLSearchParams({ method: "user.getrecenttracks", user, api_key: key, format: "json", limit: "1" }).toString();

  try {
    const res = await fetch(api, { cache: "no-store", signal: AbortSignal.timeout(5000), headers: { "User-Agent": "portfolio-now-playing/1.0" } });
    const body = (await res.json().catch(() => null)) as { recenttracks?: { track?: LfmTrack | LfmTrack[] }; message?: string } | null;
    if (!res.ok || !body?.recenttracks) {
      console.error("[now-playing] last.fm", res.status, body?.message);
      return off(60);
    }
    const raw = body.recenttracks.track;
    const t = Array.isArray(raw) ? raw[0] : raw;
    const title = text(t?.name);
    if (!t || !title) return off(60);

    const playing = t["@attr"]?.nowplaying === "true";
    const uts = Number(t.date?.uts);
    const out: NowPlaying = {
      enabled: true,
      playing,
      title,
      artist: text(t.artist?.["#text"] ?? t.artist?.name),
      album: text(t.album?.["#text"]),
      art: art(t.image),
      url: safeUrl(t.url),
      at: playing || !Number.isFinite(uts) ? null : uts,
    };
    return Response.json(out, { headers: { "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=60" } });
  } catch (err) {
    console.error("[now-playing]", err instanceof Error ? err.message : err);
    return off(30);
  }
}
