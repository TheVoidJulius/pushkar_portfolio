"use client";
/* eslint-disable @next/next/no-img-element -- small avatars from storage */

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, ChevronDown, PenLine } from "lucide-react";
import { useState } from "react";
import type { Testimonial } from "@/lib/types";
import { FadeUp, SectionPill } from "../Chrome";
import { TestimonialForm } from "./TestimonialForm";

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

const placeholder = (id: string, name: string, role: string, quote: string): Testimonial => ({
  id,
  name,
  role,
  quote,
  avatar_url: null,
  source_url: null,
  source: "",
  featured: false,
  published: true,
  sort_order: 0,
});

/** Stand-ins until real testimonials are published from /admin/testimonials (they vanish then). */
const PLACEHOLDERS: Testimonial[] = [
  placeholder("ph-1", "A hackathon teammate", "Slot open · HackIIITD, SIH, ForkIT", "Forty hours, one shared doc and too much chai. This card is saving a seat for what a teammate says about building with me."),
  placeholder("ph-2", "Someone I've built for", "Slot open · client or collaborator", "Shipped it, then kept fixing the small things nobody asked about. That's the kind of line that will live here."),
  placeholder("ph-3", "A fellow ambassador", "Slot open · Gemini / Microsoft programs", "Workshops, demos and late-night Discord calls. Their words go here once they've written them."),
];

/** Featured testimonials first; the rest open in place. */
export function Testimonials({ items, n = 6 }: { items: Testimonial[]; n?: number }) {
  const [all, setAll] = useState(false);
  const [writing, setWriting] = useState(false);
  const sample = items.length === 0;
  const list = sample ? PLACEHOLDERS : items;
  const ordered = [...list.filter((t) => t.featured), ...list.filter((t) => !t.featured)];
  const shown = all ? ordered : ordered.slice(0, 6);

  return (
    <section id="testimonials" aria-labelledby="testimonials-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-4 text-center">
        <h2 id="testimonials-title">
          <SectionPill n={n}>What people said</SectionPill>
        </h2>
        {sample && (
          <p className="max-w-md text-[14.5px] text-ink-3">
            These seats are still empty. Worked with me?{" "}
            <a href="#write-testimonial" onClick={() => setWriting(true)} className="text-ink underline-offset-4 hover:underline">
              Write a line
            </a>{" "}
            and it goes up here.
          </p>
        )}
      </FadeUp>
      {/* Masonry via CSS columns: quotes of any length pack neatly. Fewer
          quotes get fewer, centred columns instead of one card stuck left. */}
      <ul
        className={`mx-auto mt-14 gap-3 [column-fill:_balance] ${
          shown.length === 1
            ? "max-w-xl"
            : shown.length === 2
              ? "max-w-3xl sm:columns-2"
              : "max-w-5xl sm:columns-2 lg:columns-3"
        }`}
      >
        {shown.map((t, i) => (
          <li key={t.id} className="mb-3 break-inside-avoid">
            <FadeUp delay={(i % 3) * 0.06}>
              <div className={sample ? "opacity-70 [&_figure]:border [&_figure]:border-dashed [&_figure]:border-line" : undefined}>
                <TestimonialCard t={t} />
              </div>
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

      <FadeUp>
        <div id="write-testimonial" className="mx-auto mt-14 max-w-2xl scroll-mt-28 rounded-[20px] bg-surface p-6 text-center md:p-8">
          <button
            type="button"
            onClick={() => setWriting((w) => !w)}
            aria-expanded={writing}
            aria-controls="testimonial-form"
            className="inline-flex items-center gap-2 text-[15.5px] font-medium text-ink"
          >
            <PenLine className="size-4" /> Worked with me? Write a testimonial <ChevronDown className={`size-4 transition ${writing ? "rotate-180" : ""}`} />
          </button>
          <AnimatePresence initial={false}>
            {writing && (
              <motion.div id="testimonial-form" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-6">
                  <TestimonialForm />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </FadeUp>
    </section>
  );
}
