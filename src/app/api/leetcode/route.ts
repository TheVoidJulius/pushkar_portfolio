import { unstable_cache } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USER = process.env.LEETCODE_USERNAME?.trim() || "pushkar02panwar";

export type LeetCodeActivity = {
  user: string;
  profileUrl: string;
  /** Daily submissions over the last year, oldest first (YYYY-MM-DD, UTC days). */
  contributions: { date: string; count: number }[];
  total: number;
  streak: number;
  activeDays: number;
  updatedAt: string;
};

/** The public submission calendar (unix day -> count), as the bonsai's daily series. */
const getCalendar = unstable_cache(
  async (): Promise<LeetCodeActivity> => {
    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com", "User-Agent": "portfolio-live-stats" },
      body: JSON.stringify({
        query: `query($u: String!) { matchedUser(username: $u) { userCalendar { streak totalActiveDays submissionCalendar } } }`,
        variables: { u: USER },
      }),
      signal: AbortSignal.timeout(6_000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`LeetCode responded ${res.status}`);
    const json = (await res.json()) as {
      data?: { matchedUser?: { userCalendar?: { streak: number; totalActiveDays: number; submissionCalendar: string } | null } | null };
    };
    const cal = json.data?.matchedUser?.userCalendar;
    if (!cal) throw new Error("LeetCode returned no calendar");
    const raw = JSON.parse(cal.submissionCalendar || "{}") as Record<string, number>;
    const byDay = new Map<string, number>();
    for (const [ts, n] of Object.entries(raw)) {
      const day = new Date(Number(ts) * 1000).toISOString().slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + (Number(n) || 0));
    }
    // A full year of days, zeros included, so the tree has every week
    const today = new Date();
    const contributions: LeetCodeActivity["contributions"] = [];
    for (let i = 364; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i)).toISOString().slice(0, 10);
      contributions.push({ date: d, count: byDay.get(d) ?? 0 });
    }
    return {
      user: USER,
      profileUrl: `https://leetcode.com/u/${encodeURIComponent(USER)}/`,
      contributions,
      total: contributions.reduce((a, d) => a + d.count, 0),
      streak: cal.streak ?? 0,
      activeDays: cal.totalActiveDays ?? 0,
      updatedAt: new Date().toISOString(),
    };
  },
  ["leetcode-calendar"],
  { revalidate: 20 * 60 },
);

/** LeetCode submission history for the bonsai's second tree (public data, cached). */
export async function GET() {
  try {
    return Response.json(await getCalendar(), {
      headers: { "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=1800" },
    });
  } catch (err) {
    console.error("[leetcode] calendar unavailable", err instanceof Error ? err.message : err);
    return Response.json({ error: "LeetCode activity is unavailable right now." }, { status: 502 });
  }
}
