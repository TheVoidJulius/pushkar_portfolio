"use client";
/* eslint-disable @next/next/no-img-element -- small avatars from storage */

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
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

/** Home page: featured testimonials (or the first few) and a link to the rest. */
export function Testimonials({ items }: { items: Testimonial[] }) {
  if (items.length === 0) return null;
  const featured = items.filter((t) => t.featured);
  const shown = (featured.length ? featured : items).slice(0, 6);

  return (
    <section id="testimonials" aria-labelledby="testimonials-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-4 text-center">
        <h2 id="testimonials-title">
          <SectionPill n={6}>What people said</SectionPill>
        </h2>
      </FadeUp>
      <ul className="mx-auto mt-14 flex max-w-5xl flex-wrap justify-center gap-3">
        {shown.map((t, i) => (
          <li key={t.id} className="w-full md:w-[calc(50%-6px)] lg:w-[calc(33.333%-8px)]">
            <FadeUp delay={(i % 3) * 0.06} className="h-full">
              <TestimonialCard t={t} />
            </FadeUp>
          </li>
        ))}
      </ul>
      {items.length > shown.length && (
        <p className="mt-8 text-center">
          <Link href="/testimonials" className="inline-flex items-center gap-1 text-ink-3 underline-offset-4 hover:text-ink hover:underline">
            All {items.length} testimonials <ArrowUpRight className="size-4" />
          </Link>
        </p>
      )}
    </section>
  );
}
