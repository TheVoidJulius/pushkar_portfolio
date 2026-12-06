import "server-only";

/**
 * GitHub contribution history for the activity section.
 *
 * Sources, in order:
 *  1. GITHUB_TOKEN set: GitHub's GraphQL contribution calendar, live.
 *  2. Otherwise: the public contribution calendar on github.com (live, no key).
 *  3. Last resort: the `data/contributions.json` that the owner's profile
 *     repository (<user>/<user>) refreshes on a schedule. Public, so no key
 *     is needed and nothing secret is involved.
 *
 * Results are kept in memory for 5 minutes; /api/github adds CDN caching
 * on top, so GitHub sees a handful of requests per hour at most.
 */

export const GITHUB_USERNAME = process.env.GITHUB_USERNAME?.trim() || "TheVoidJulius";
const TTL_MS = 5 * 60_000;

export type GitHubActivity = {
  user: string;
  profileUrl: string;
  /** Daily counts, oldest first (YYYY-MM-DD). */
  contributions: { date: string; count: number }[];
  total: number;
  updatedAt: string;
  source: "graphql" | "calendar" | "profile-repo";
};

let cache: { at: number; value: GitHubActivity } | null = null;
let inFlight: Promise<GitHubActivity> | null = null;

const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

async function fromGraphQL(token: string): Promise<GitHubActivity> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "portfolio-activity" },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
        totalContributions weeks { contributionDays { date contributionCount } } } } } }`,
      variables: { login: GITHUB_USERNAME },
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GitHub GraphQL responded ${res.status}`);
  const json = (await res.json()) as {
    data?: { user?: { contributionsCollection?: { contributionCalendar?: {
      totalContributions: number;
      weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
    } } } };
  };
  const cal = json.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal) throw new Error("GitHub GraphQL returned no calendar");
  const contributions = cal.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => isDay(d.date))
    .map((d) => ({ date: d.date, count: Math.max(0, Number(d.contributionCount) || 0) }));
  return {
    user: GITHUB_USERNAME,
    profileUrl: `https://github.com/${GITHUB_USERNAME}`,
    contributions,
    total: cal.totalContributions,
    updatedAt: new Date().toISOString(),
    source: "graphql",
  };
}

async function fromProfileRepo(): Promise<GitHubActivity> {
  const u = encodeURIComponent(GITHUB_USERNAME);
  const res = await fetch(`https://raw.githubusercontent.com/${u}/${u}/main/data/contributions.json`, {
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Profile data responded ${res.status}`);
  const json = (await res.json()) as {
    total_contributions?: number;
    updated_at_utc?: string;
    days?: { date?: string; contributionCount?: number }[];
  };
  const contributions = (json.days ?? [])
    .filter((d) => isDay(d.date))
    .map((d) => ({ date: d.date as string, count: Math.max(0, Number(d.contributionCount) || 0) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!contributions.length) throw new Error("Profile data has no days");
  return {
    user: GITHUB_USERNAME,
    profileUrl: `https://github.com/${GITHUB_USERNAME}`,
    contributions,
    total: json.total_contributions ?? contributions.reduce((n, d) => n + d.count, 0),
    updatedAt: json.updated_at_utc ?? new Date().toISOString(),
    source: "profile-repo",
  };
}

/**
 * The public contribution calendar GitHub renders on every profile. Live,
 * needs no token: each day cell carries `data-date`, and its tooltip says
 * "12 contributions on …" / "No contributions on …".
 */
async function fromPublicCalendar(): Promise<GitHubActivity> {
  const res = await fetch(`https://github.com/users/${encodeURIComponent(GITHUB_USERNAME)}/contributions`, {
    headers: { "User-Agent": "portfolio-activity", Accept: "text/html" },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GitHub calendar responded ${res.status}`);
  const html = await res.text();
  const dates = new Map<string, string>(); // cell id -> date
  for (const m of html.matchAll(/<td\b[^>]*?data-date="(\d{4}-\d{2}-\d{2})"[^>]*?\bid="([^"]+)"/g)) dates.set(m[2], m[1]);
  for (const m of html.matchAll(/<td\b[^>]*?\bid="([^"]+)"[^>]*?data-date="(\d{4}-\d{2}-\d{2})"/g)) dates.set(m[1], m[2]);
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip\b[^>]*?\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions?/g)) {
    const date = dates.get(m[1]);
    if (date) counts.set(date, m[2] === "No" ? 0 : Number(m[2].replace(/,/g, "")));
  }
  const contributions = [...dates.values()]
    .map((date) => ({ date, count: counts.get(date) ?? 0 }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (contributions.length < 300 || counts.size < 300) throw new Error("GitHub calendar markup changed");
  return {
    user: GITHUB_USERNAME,
    profileUrl: `https://github.com/${GITHUB_USERNAME}`,
    contributions,
    total: contributions.reduce((n, d) => n + d.count, 0),
    updatedAt: new Date().toISOString(),
    source: "calendar",
  };
}

async function load() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    try {
      return await fromGraphQL(token);
    } catch (err) {
      console.warn("[github] GraphQL failed, trying the public calendar", err instanceof Error ? err.message : err);
    }
  }
  try {
    return await fromPublicCalendar();
  } catch (err) {
    console.warn("[github] public calendar failed, using profile data", err instanceof Error ? err.message : err);
  }
  return fromProfileRepo();
}

export async function getGitHubActivity(): Promise<GitHubActivity> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  inFlight ??= load()
    .then((value) => {
      cache = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      inFlight = null;
    });
  try {
    return await inFlight;
  } catch (err) {
    if (cache) return cache.value; // GitHub hiccup: serve the last good copy
    throw err;
  }
}
