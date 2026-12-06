"use client";
/* eslint-disable @next/next/no-img-element -- small avatars from storage */

import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useState } from "react";
import type { Testimonial } from "@/lib/types";
import { FadeUp, SectionPill } from "../Chrome";

export function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className="flex h-full flex-col rounded-[20px] bg-surface p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]">
      <blockquote className="flex-1 text-[15.5px] leading-[1.55] text-ink">“{t.quote}”</blockquote>
      <figcaption className="mt-5 flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-[14px] font-semibold text-ink-3">
          {t.avatar_url ? <img src={t.avatar_url} alt="" className="h-full w-full object-cover" loading="lazy" /> : t.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium">{t.name}</span>
          {t.role && <span className="block truncate text-[13px] text-ink-3">{t.role}</span>}
        </span>
        {t.source_url && (
          <a
            href={t.source_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 text-[12.5px] text-ink-3 transition hover:bg-surface-2 hover:text-ink"
            aria-label={`Original post by ${t.name}${t.source ? ` on ${t.source}` : ""}`}
          >
            {t.source || "Source"} <ArrowUpRight className="size-3.5" />
          </a>
        )}
      </figcaption>
    </figure>
  );
}

/** Featured testimonials first; the rest open in place. */
export function Testimonials({ items, n = 6 }: { items: Testimonial[]; n?: number }) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const ordered = [...items.filter((t) => t.featured), ...items.filter((t) => !t.featured)];
  const shown = all ? ordered : ordered.slice(0, 6);

  return (
    <section id="testimonials" aria-labelledby="testimonials-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-4 text-center">
        <h2 id="testimonials-title">
          <SectionPill n={n}>What people said</SectionPill>
        </h2>
      </FadeUp>
      {/* Masonry via CSS columns: quotes of any length pack neatly */}
      <ul className="mx-auto mt-14 max-w-5xl gap-3 [column-fill:_balance] sm:columns-2 lg:columns-3">
        {shown.map((t, i) => (
          <li key={t.id} className="mb-3 break-inside-avoid">
            <FadeUp delay={(i % 3) * 0.06}>
              <TestimonialCard t={t} />
            </FadeUp>
          </li>
        ))}
      </ul>
      {ordered.length > 6 && (
        <p className="mt-8 text-center">
          <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className="inline-flex items-center gap-1 text-ink-3 underline-offset-4 hover:text-ink hover:underline">
            {all ? "Show fewer" : `Show all ${ordered.length}`} <ChevronDown className={`size-4 transition ${all ? "rotate-180" : ""}`} />
          </button>
        </p>
      )}
    </section>
  );
}
