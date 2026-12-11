"use client";

import { useState, useSyncExternalStore } from "react";
import { OPT_OUT_KEY } from "@/components/analytics/Tracker";

const fmtDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDayLong = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

type Day = { day: string; visitors: number; pageviews: number };

/** Visitors per day: one series, so no legend; hover or focus a day for its numbers. */
export function DailyChart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.visitors));
  const shown = at === null ? null : days[at];
  const labelEvery = Math.ceil(days.length / 7);
  return (
    <figure>
      <div className="mb-3 flex h-10 items-end justify-between gap-4">
        <figcaption className="text-[15px] font-semibold">Visitors per day</figcaption>
        <p className="text-right text-[13px] text-ink-2" aria-live="polite">
          {shown ? (
            <>
              <span className="text-ink">{fmtDayLong.format(new Date(shown.day))}</span> · {shown.visitors} visitor{shown.visitors === 1 ? "" : "s"} ·{" "}
              {shown.pageviews} page view{shown.pageviews === 1 ? "" : "s"}
            </>
          ) : (
            <span className="text-ink-3">Hover a day</span>
          )}
        </p>
      </div>
      <div className="relative h-44 border-b border-line" onMouseLeave={() => setAt(null)}>
        {/* recessive gridlines at half and full scale */}
        <div aria-hidden className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
        <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
        <span aria-hidden className="absolute -top-2 left-0 bg-surface pr-1 text-[11px] text-ink-3 tabular-nums">{max}</span>
        <ol className="absolute inset-0 flex items-end gap-[2px]">
          {days.map((d, i) => (
            <li key={d.day} className="flex h-full flex-1 items-end">
              <button
                type="button"
                onMouseEnter={() => setAt(i)}
                onFocus={() => setAt(i)}
                onBlur={() => setAt(null)}
                aria-label={`${fmtDayLong.format(new Date(d.day))}: ${d.visitors} visitors, ${d.pageviews} page views`}
                className="flex h-full w-full items-end outline-none"
              >
                <span
                  className={`block w-full rounded-t-[4px] transition-colors ${at === i ? "bg-accent" : "bg-ink/70"} ${d.visitors ? "" : "opacity-0"}`}
                  style={{ height: `${Math.max(d.visitors ? 3 : 0, (d.visitors / max) * 100)}%` }}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div aria-hidden className="mt-1.5 flex text-[11px] text-ink-3">
        {days.map((d, i) => (
          <span key={d.day} className="flex-1 text-center whitespace-nowrap">
            {i % labelEvery === 0 ? fmtDay.format(new Date(d.day)) : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Page views by hour of day (India time), to see when people come by. */
export function HoursChart({ hours }: { hours: { hour: number; count: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const by = Array.from({ length: 24 }, (_, h) => hours.find((x) => x.hour === h)?.count ?? 0);
  const max = Math.max(1, ...by);
  const label = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return (
    <figure>
      <div className="mb-3 flex items-end justify-between gap-4">
        <figcaption className="text-[15px] font-semibold">Page views by hour (India time)</figcaption>
        <p className="text-[13px] text-ink-2" aria-live="polite">
          {at === null ? <span className="text-ink-3">Hover an hour</span> : `${label(at)}–${label((at + 1) % 24)} · ${by[at]}`}
        </p>
      </div>
      <ol className="flex h-24 items-end gap-[2px] border-b border-line" onMouseLeave={() => setAt(null)}>
        {by.map((n, h) => (
          <li key={h} className="flex h-full flex-1 items-end">
            <button
              type="button"
              onMouseEnter={() => setAt(h)}
              onFocus={() => setAt(h)}
              onBlur={() => setAt(null)}
              aria-label={`${label(h)}: ${n} page views`}
              className="flex h-full w-full items-end outline-none"
            >
              <span
                className={`block w-full rounded-t-[4px] ${at === h ? "bg-accent" : "bg-ink/70"} ${n ? "" : "opacity-0"}`}
                style={{ height: `${Math.max(n ? 3 : 0, (n / max) * 100)}%` }}
              />
            </button>
          </li>
        ))}
      </ol>
      <div aria-hidden className="mt-1.5 flex justify-between text-[11px] text-ink-3">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:00</span>
      </div>
    </figure>
  );
}

/** Lets the owner keep their own visits out of the numbers, per browser. */
const optOut = {
  listeners: new Set<() => void>(),
  subscribe(fn: () => void) {
    optOut.listeners.add(fn);
    window.addEventListener("storage", fn);
    return () => {
      optOut.listeners.delete(fn);
      window.removeEventListener("storage", fn);
    };
  },
  read() {
    try {
      return localStorage.getItem(OPT_OUT_KEY) === "1";
    } catch {
      return false;
    }
  },
  set(off: boolean) {
    try {
      if (off) localStorage.setItem(OPT_OUT_KEY, "1");
      else localStorage.removeItem(OPT_OUT_KEY);
    } catch {
      /* storage blocked */
    }
    optOut.listeners.forEach((fn) => fn());
  },
};

export function SelfExclude() {
  // null on the server, so the button only appears once the browser's choice is known
  const off = useSyncExternalStore(optOut.subscribe, optOut.read, () => null);
  if (off === null) return null;
  return (
    <button
      type="button"
      onClick={() => optOut.set(!off)}
      aria-pressed={off}
      className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[14px] font-medium transition hover:border-line-strong"
    >
      <span className={`size-2 rounded-full ${off ? "bg-mint" : "bg-ink-3"}`} />
      {off ? "Not counting this browser" : "Don't count this browser"}
    </button>
  );
}
