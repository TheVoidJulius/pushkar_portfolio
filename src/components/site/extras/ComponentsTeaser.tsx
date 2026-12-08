"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import data from "@/registry/registry.json";
import { FadeUp, SectionPill } from "../Chrome";

const ITEMS = data.items as { name: string; title: string }[];

/** A small way into /components from the home page. The library itself lives there. */
export function ComponentsTeaser({ n }: { n: number }) {
  // Links from before the move (/#components/<name>) still open the component
  useEffect(() => {
    const name = location.hash.match(/^#components\/([\w-]+)/)?.[1];
    if (name) location.replace(`/components#${name}`);
  }, []);

  return (
    <section id="components" aria-labelledby="components-title" className="container-page py-20 md:py-24">
      <FadeUp className="flex flex-col items-center">
        <h2 id="components-title">
          <SectionPill n={n}>Components</SectionPill>
        </h2>
        <Link
          href="/components"
          className="group mt-8 flex w-full max-w-3xl items-center gap-5 rounded-[24px] bg-surface p-5 ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none md:p-6"
        >
          <span aria-hidden className="grid size-14 shrink-0 -rotate-6 place-items-center rounded-2xl border-2 border-[#161615] bg-[#9e8cff] font-mono text-[18px] font-bold text-[#161615] shadow-[3px_3px_0_#161615] transition group-hover:rotate-0">
            {"</>"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[22px] leading-tight tracking-tight md:text-[26px]">
              {ITEMS.length} free React components
            </span>
            <span className="mt-1 block text-[14px] text-ink-3">Live demos, one-command install, docs your AI agent can follow.</span>
            <span className="mt-3 hidden flex-wrap gap-1.5 sm:flex">
              {ITEMS.slice(0, 4).map((i) => (
                <span key={i.name} className="rounded-full bg-surface-2 px-2.5 py-1 text-[12px] text-ink-2">
                  {i.title}
                </span>
              ))}
              {ITEMS.length > 4 && <span className="rounded-full px-1 py-1 text-[12px] text-ink-3">+{ITEMS.length - 4} more</span>}
            </span>
          </span>
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-bg transition group-hover:translate-x-0.5 group-hover:bg-accent group-hover:text-accent-ink">
            <ArrowRight className="size-5" />
          </span>
        </Link>
      </FadeUp>
    </section>
  );
}
