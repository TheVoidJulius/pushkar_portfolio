"use client";

import { motion } from "motion/react";

export type UsageRow = { label: string; used: number; limit: number; unit?: string };

const status = (pct: number) =>
  pct >= 90
    ? { text: "Almost out", cls: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300", bar: "bg-rose-500" }
    : pct >= 70
      ? { text: "Running high", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", bar: "bg-amber-500" }
      : { text: "Healthy", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", bar: "bg-emerald-500" };

const fmt = (n: number) => new Intl.NumberFormat("en", { notation: n >= 10_000 ? "compact" : "standard" }).format(n);

/** A nested quota card: one row per limit, each with a status pill and labelled bar. */
export function UsageCard({
  title = "Usage this month",
  plan = "Hobby",
  rows = [
    { label: "API requests", used: 7_420, limit: 10_000 },
    { label: "Storage", used: 0.6, limit: 1, unit: "GB" },
    { label: "Seats", used: 3, limit: 3 },
  ],
}: {
  title?: string;
  plan?: string;
  rows?: UsageRow[];
}) {
  return (
    <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-zinc-100 p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between px-3 pt-2 pb-3">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-zinc-600 shadow-sm dark:bg-zinc-800 dark:text-zinc-300">{plan}</span>
      </div>
      <ul className="space-y-1">
        {rows.map((r, i) => {
          const pct = Math.min(100, Math.round((r.used / r.limit) * 100));
          const s = status(pct);
          return (
            <li key={r.label} className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-950">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-zinc-700 dark:text-zinc-300">{r.label}</p>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${s.cls}`}>{s.text}</span>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
                role="progressbar"
                aria-label={r.label}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <motion.div
                  className={`h-full rounded-full ${s.bar}`}
                  initial={{ width: 0 }}
                  whileInView={{ width: `${pct}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.9, delay: i * 0.08, ease: [0.23, 1, 0.32, 1] }}
                />
              </div>
              <p className="mt-2 text-xs text-zinc-500 tabular-nums">
                {fmt(r.used)}
                {r.unit ? ` ${r.unit}` : ""} of {fmt(r.limit)}
                {r.unit ? ` ${r.unit}` : ""} · {pct}%
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
