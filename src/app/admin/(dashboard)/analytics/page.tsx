import Link from "next/link";
import { DailyChart, HoursChart, SelfExclude } from "@/components/admin/analytics/Charts";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Row = { name: string; count: number };
type Summary = {
  days: number;
  totals: { visitors: number; sessions: number; pageviews: number; clicks: number; avg_seconds: number; bounce_rate: number };
  previous: { visitors: number; pageviews: number };
  live: number;
  daily: { day: string; visitors: number; pageviews: number }[];
  sections: { name: string; sessions: number; share: number }[];
  pages: Row[];
  referrers: Row[];
  direct: number;
  countries: Row[];
  devices: Row[];
  browsers: Row[];
  os: Row[];
  clicks: Row[];
  hours: { hour: number; count: number }[];
};

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
];

// Home page sections in page order, so the list reads as a drop-off
const SECTION_ORDER = ["hero", "work", "testimonials", "experience", "skills", "github", "about", "shelf", "components", "contact", "sponsor"];
const SECTION_LABEL: Record<string, string> = {
  hero: "Home (top)",
  work: "Projects",
  testimonials: "What people said",
  experience: "Experience",
  skills: "Skills",
  github: "GitHub",
  about: "About",
  shelf: "Shelf",
  components: "Components",
  contact: "Contact",
  sponsor: "Sponsor",
};

const nf = new Intl.NumberFormat("en-IN");
const regionName = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();
const country = (code: string) => {
  try {
    return regionName?.of(code) ?? code;
  } catch {
    return code;
  }
};
const flag = (code: string) => (/^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "");
const duration = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);

function Delta({ now, before }: { now: number; before: number }) {
  if (!before) return <span className="text-ink-3">no earlier data</span>;
  const pct = Math.round(((now - before) / before) * 100);
  return (
    <span className="text-ink-2">
      {pct >= 0 ? "▲" : "▼"} {Math.abs(pct)}% <span className="text-ink-3">vs previous period</span>
    </span>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <li className="rounded-3xl border border-line bg-surface p-5">
      <p className="text-[14px] text-ink-2">{label}</p>
      <p className="mt-3 font-display text-[38px] leading-none tabular-nums">{value}</p>
      {sub && <p className="mt-2 text-[13px]">{sub}</p>}
    </li>
  );
}

/** A ranked list with a thin bar showing each row's share of the top row. */
function Ranked({ title, rows, empty, format = (n) => nf.format(n), label = (s) => s }: {
  title: string;
  rows: Row[];
  empty: string;
  format?: (n: number) => string;
  label?: (s: string) => React.ReactNode;
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="rounded-3xl border border-line bg-surface p-6">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-[14px] text-ink-3">{empty}</p>
      ) : (
        <table className="mt-3 w-full text-[14px]">
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-line first:border-t-0">
                <td className="py-2 pr-3">
                  <span className="block truncate">{label(r.name)}</span>
                  <span aria-hidden className="mt-1 block h-[3px] rounded-full bg-ink/60" style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} />
                </td>
                <td className="w-16 py-2 text-right align-top tabular-nums text-ink-2">{format(r.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: raw } = await searchParams;
  const days = RANGES.some((r) => String(r.days) === raw) ? Number(raw) : 30;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("analytics_summary", { p_days: days });
  const s = (error ? null : data) as Summary | null;

  const header = (
    <PageHeader
      title="Analytics"
      description="Your site's own numbers: no cookies, no third party, nothing that identifies a person. Visitors are counted once a day."
      actions={<SelfExclude />}
    />
  );

  if (!s) {
    return (
      <>
        {header}
        <EmptyState
          title="Analytics isn't switched on yet"
          description="The database update for analytics hasn't been applied. Once it is, visits start counting straight away."
        />
      </>
    );
  }

  const t = s.totals;
  const sections = SECTION_ORDER.map((id) => s.sections.find((x) => x.name === id)).filter((x): x is Summary["sections"][number] => !!x);
  const sources: Row[] = [...(s.direct ? [{ name: "Direct or unknown", count: s.direct }] : []), ...s.referrers].sort((a, b) => b.count - a.count);

  return (
    <>
      {header}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Time range" className="flex gap-1 rounded-full border border-line bg-surface p-1">
          {RANGES.map((r) => (
            <Link
              key={r.days}
              href={`/admin/analytics?days=${r.days}`}
              aria-current={r.days === days ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-[13.5px] transition ${r.days === days ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}
            >
              {r.label}
            </Link>
          ))}
        </nav>
        <p className="flex items-center gap-2 text-[14px] text-ink-2">
          <span className="relative flex size-2.5">
            {s.live > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-mint opacity-60" />}
            <span className={`relative size-2.5 rounded-full ${s.live > 0 ? "bg-mint" : "bg-ink-3"}`} />
          </span>
          {s.live} on the site now
        </p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Visitors" value={nf.format(t.visitors)} sub={<Delta now={t.visitors} before={s.previous.visitors} />} />
        <Tile label="Page views" value={nf.format(t.pageviews)} sub={<Delta now={t.pageviews} before={s.previous.pageviews} />} />
        <Tile label="Avg. time on site" value={duration(t.avg_seconds)} sub={<span className="text-ink-3">{nf.format(t.sessions)} visits</span>} />
        <Tile label="Left straight away" value={`${t.bounce_rate}%`} sub={<span className="text-ink-3">one page, no clicks, under 15s</span>} />
      </ul>

      <section className="mt-6 rounded-3xl border border-line bg-surface p-6">
        <DailyChart days={s.daily} />
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-[15px] font-semibold">How far down the home page people get</h2>
          <p className="mt-1 text-[13px] text-ink-3">Share of home-page visits that reached each section, top to bottom.</p>
          {sections.length === 0 ? (
            <p className="mt-4 text-[14px] text-ink-3">No home-page visits yet.</p>
          ) : (
            <table className="mt-3 w-full text-[14px]">
              <tbody>
                {sections.map((x) => (
                  <tr key={x.name} className="border-t border-line first:border-t-0">
                    <td className="w-36 py-2 pr-3 whitespace-nowrap">{SECTION_LABEL[x.name] ?? x.name}</td>
                    <td className="py-2">
                      <span className="block h-2 rounded-[4px] bg-ink/70" style={{ width: `${Math.max(1, Math.min(100, x.share))}%` }} />
                    </td>
                    <td className="w-14 py-2 text-right tabular-nums text-ink-2">{x.share}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <Ranked title="What people click" rows={s.clicks} empty="No tracked clicks yet." />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Ranked title="Pages" rows={s.pages} empty="No page views yet." />
        <Ranked title="Where they come from" rows={sources} empty="No visits yet." />
        <Ranked title="Countries" rows={s.countries} empty="No countries yet." label={(c) => `${flag(c)} ${country(c)}`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Ranked title="Devices" rows={s.devices} empty="No visits yet." label={(d) => d[0].toUpperCase() + d.slice(1)} />
        <Ranked title="Browsers" rows={s.browsers} empty="No visits yet." />
        <Ranked title="Operating systems" rows={s.os} empty="No visits yet." />
      </div>

      <section className="mt-6 rounded-3xl border border-line bg-surface p-6">
        <HoursChart hours={s.hours} />
      </section>

      <p className="mt-6 text-[13px] text-ink-3">
        Not counted: bots, people whose browser asks not to be tracked, the admin pages, and any browser where you turned counting off. Data older
        than 400 days is deleted.
      </p>
    </>
  );
}
