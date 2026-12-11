"use client";

import { ArrowDown, ArrowRight } from "lucide-react";
import { scrollToSection } from "@/lib/scroll";

/**
 * Small bridges between sections, for people who skim past Mikuro's lines:
 * a "next up" hint at the end of a section, and one nudge to get in touch
 * straight after the projects, while interest is highest.
 */

export function NextUp({ to, label }: { to: string; label: string }) {
  return (
    <div className="container-page flex justify-center pb-6">
      <button
        type="button"
        data-track={`next: ${label.toLowerCase()}`}
        onClick={() => scrollToSection(to)}
        className="group inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[12px] tracking-[0.04em] text-ink-3 transition hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
      >
        <span className="opacity-70">next</span>
        <span aria-hidden className="h-px w-5 bg-current opacity-40" />
        {label}
        <ArrowDown className="size-3.5 transition-transform group-hover:translate-y-0.5" strokeWidth={2} aria-hidden />
      </button>
    </div>
  );
}

export function TalkNudge() {
  return (
    <div className="container-page flex flex-col items-center gap-3 py-16 text-center md:py-20">
      <p className="text-ink-3">Like something here?</p>
      <button
        type="button"
        data-track="nudge: let's talk"
        onClick={() => scrollToSection("contact")}
        className="group inline-flex items-center gap-2 text-[17px] font-medium text-ink transition hover:text-accent focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
      >
        Let&apos;s talk
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.2} aria-hidden />
      </button>
    </div>
  );
}
