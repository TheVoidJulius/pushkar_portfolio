import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * What Pushkar is listening to, for the card in About. Read from ListenBrainz
 * (free, open source, no API key), which records Spotify plays once Spotify is
 * connected in its settings. Spotify's own API needs Premium and Last.fm's
 * needs Pro, so this is the free route. Cached at the edge for 30 seconds.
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

type Listen = {
  listened_at?: number;
  playing_now?: boolean;
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    release_name?: string;
    additional_info?: { origin_url?: string; spotify_id?: string; release_mbid?: string };
    mbid_mapping?: { caa_id?: number; caa_release_mbid?: string; url_rels?: { url?: string }[] };
  };
};

const API = "https://api.listenbrainz.org/1/user/";
const text = (s: unknown, max = 200) => (typeof s === "string" ? s.trim().slice(0, max) : "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The cover from the Cover Art Archive, when ListenBrainz matched the release. */
function cover(m: NonNullable<Listen["track_metadata"]>) {
  const id = m.mbid_mapping?.caa_id;
  const rel = m.mbid_mapping?.caa_release_mbid;
  if (typeof id === "number" && Number.isSafeInteger(id) && typeof rel === "string" && UUID.test(rel)) {
    return `https://coverartarchive.org/release/${rel}/${id}-250.jpg`;
  }
  return null;
}

/** Where a click goes: the track on Spotify if known, else the listening page. */
function link(m: NonNullable<Listen["track_metadata"]>, user: string) {
  const candidates = [m.additional_info?.origin_url, m.additional_info?.spotify_id, ...(m.mbid_mapping?.url_rels ?? []).map((r) => r.url)];
  for (const c of candidates) {
    try {
      const u = new URL(String(c));
      if (u.protocol === "https:" && u.hostname === "open.spotify.com") return u.toString();
    } catch {
      /* not a URL */
    }
  }
  return `https://listenbrainz.org/user/${encodeURIComponent(user)}/`;
}

/**
 * The album cover from Spotify's public oEmbed (no key), for when ListenBrainz
 * has no release match, which is usual for "playing now". Cached for a day.
 */
async function spotifyCover(trackUrl: string | null) {
  if (!trackUrl || !/^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+/.test(trackUrl)) return null;
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl.split("?")[0])}`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const { thumbnail_url } = (await res.json()) as { thumbnail_url?: string };
    const u = new URL(String(thumbnail_url));
    return u.protocol === "https:" && /(^|\.)(spotifycdn\.com|scdn\.co)$/.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

async function get(path: string) {
  const res = await fetch(API + path, { cache: "no-store", signal: AbortSignal.timeout(5000), headers: { "User-Agent": "portfolio-now-playing/1.0" } });
  if (!res.ok) throw new Error(`listenbrainz ${res.status}`);
  const body = (await res.json()) as { payload?: { listens?: Listen[] } };
  return body.payload?.listens?.[0] ?? null;
}

export async function GET() {
  if (!isSupabaseConfigured) return off(300);
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: site } = await db.from("site_settings").select("show_now_playing, listenbrainz_user").eq("id", 1).maybeSingle();
  const user = typeof site?.listenbrainz_user === "string" ? site.listenbrainz_user.trim() : "";
  if (!site?.show_now_playing || !user) return off(60);

  const u = encodeURIComponent(user);
  try {
    const [now, last] = await Promise.all([get(`${u}/playing-now`), get(`${u}/listens?count=1`)]);
    const listen = now?.track_metadata?.track_name ? now : last;
    const m = listen?.track_metadata;
    const title = text(m?.track_name);
    if (!listen || !m || !title) return off(60);

    const playing = listen === now;
    // "Playing now" entries often lack the release match; borrow the cover when it's the same song
    const sameSong = last?.track_metadata && text(last.track_metadata.track_name) === title;
    const url = link(m, user);
    const out: NowPlaying = {
      enabled: true,
      playing,
      title,
      artist: text(m.artist_name),
      album: text(m.release_name),
      art: cover(m) ?? (sameSong && last?.track_metadata ? cover(last.track_metadata) : null) ?? (await spotifyCover(url)),
      url,
      at: playing || typeof listen.listened_at !== "number" ? null : listen.listened_at,
    };
    return Response.json(out, { headers: { "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=60" } });
  } catch (err) {
    console.error("[now-playing]", err instanceof Error ? err.message : err);
    return off(30);
  }
}
