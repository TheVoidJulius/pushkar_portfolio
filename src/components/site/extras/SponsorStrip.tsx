/* eslint-disable @next/next/no-img-element -- sponsor logos from storage */
import { Coffee, Heart } from "lucide-react";
import Link from "next/link";
import type { Sponsor, SupportSettings } from "@/lib/types";

export function SponsorAvatar({ s, size = 40 }: { s: Sponsor; size?: number }) {
  const inner = s.logo_url ? (
    <img src={s.logo_url} alt="" loading="lazy" className="h-full w-full object-cover" />
  ) : (
    <span className="text-[14px] font-semibold text-ink-3">{s.name.slice(0, 1).toUpperCase()}</span>
  );
  const cls = "grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 ring-2 ring-bg transition hover:z-10 hover:-translate-y-1";
  const style = { width: size, height: size };
  const title = s.note ? `${s.name}: ${s.note}` : s.name;
  return s.url ? (
    <a href={s.url} target="_blank" rel="noreferrer" title={title} aria-label={title} className={cls} style={style}>
      {inner}
    </a>
  ) : (
    <span title={title} aria-label={title} role="img" className={cls} style={style}>
      {inner}
    </span>
  );
}

/** "Kept alive by" row of sponsor avatars, plus the ways to take a seat. */
export function SponsorStrip({ sponsors, support }: { sponsors: Sponsor[]; support: SupportSettings }) {
  if (!support.enabled) return null;
  return (
    <section aria-label="Sponsors" className="container-page pb-20">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 rounded-[24px] bg-surface px-6 py-8 text-center">
        <p className="text-ink-3">{sponsors.length ? "This site is kept alive by" : "No sponsors yet. The first seat is open."}</p>
        {sponsors.length > 0 && (
          <div className="flex flex-wrap justify-center -space-x-2">
            {sponsors.map((s) => (
              <SponsorAvatar key={s.id} s={s} />
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/sponsor" className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-medium text-bg transition hover:opacity-90">
            <Heart className="size-4" /> Take a seat
          </Link>
          {support.coffee_url && (
            <a href={support.coffee_url} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[14px] transition hover:bg-surface-2">
              <Coffee className="size-4" /> Buy me a coffee
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
