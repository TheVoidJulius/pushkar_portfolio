"use client";
/* eslint-disable @next/next/no-img-element -- covers come from storage at any size */

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Award, BookOpen, Bookmark } from "lucide-react";
import { useState } from "react";
import type { ShelfItem, ShelfKind } from "@/lib/types";
import { FadeUp, SectionPill } from "../Chrome";

const TABS: { kind: ShelfKind; label: string; icon: typeof BookOpen }[] = [
  { kind: "book", label: "Books", icon: BookOpen },
  { kind: "bookmark", label: "Bookmarks", icon: Bookmark },
  { kind: "certificate", label: "Certificates", icon: Award },
];

/** Hue from the title, so every spine without a cover still looks different. */
const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

function Wrap({ url, children, className, label }: { url: string | null; children: React.ReactNode; className: string; label: string }) {
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  ) : (
    <div className={className}>{children}</div>
  );
}

function Book({ item }: { item: ShelfItem }) {
  return (
    <Wrap url={item.url} label={`${item.title}${item.subtitle ? ` by ${item.subtitle}` : ""}`} className="group block w-[118px] shrink-0 sm:w-[132px]">
      <div
        className="relative aspect-[2/3] overflow-hidden rounded-[6px_12px_12px_6px] shadow-[var(--shadow-md)] transition duration-300 [transform:perspective(600px)_rotateY(-14deg)] group-hover:[transform:perspective(600px)_rotateY(0deg)_translateY(-6px)]"
        style={{ background: `linear-gradient(135deg, hsl(${hue(item.title)} 45% 42%), hsl(${(hue(item.title) + 40) % 360} 50% 26%))` }}
      >
        {item.image_url ? (
          <img src={item.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col justify-between p-3 text-white">
            <p className="text-[13px] leading-tight font-semibold">{item.title}</p>
            <p className="text-[11px] opacity-75">{item.subtitle}</p>
          </div>
        )}
        {/* spine shading */}
        <span className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/35 to-transparent" />
      </div>
      <p className="mt-3 line-clamp-2 text-[13.5px] leading-snug">{item.title}</p>
      {item.subtitle && <p className="truncate text-[12.5px] text-ink-3">{item.subtitle}</p>}
    </Wrap>
  );
}

function Row({ item, icon: Icon }: { item: ShelfItem; icon: typeof BookOpen }) {
  let host = "";
  try {
    host = item.url ? new URL(item.url).hostname.replace(/^www\./, "") : "";
  } catch {
    /* not a URL */
  }
  return (
    <Wrap
      url={item.url}
      label={item.title}
      className="group flex items-center gap-4 rounded-2xl px-3 py-3 transition hover:bg-surface"
    >
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-ink-3">
        {item.image_url ? <img src={item.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon className="size-[18px]" />}
      </span>
      <span className="min-w-0 flex-1">
        {/* Long certificate names wrap to two lines instead of being cut off */}
        <span className="line-clamp-2 text-[15px] leading-snug" title={item.title}>
          {item.title}
        </span>
        <span className="block truncate text-[13px] text-ink-3">{[item.subtitle || host, item.year].filter(Boolean).join(" · ")}</span>
      </span>
      {item.url && <ArrowUpRight className="size-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />}
    </Wrap>
  );
}

/** Books on a shelf, bookmarks and certificates as lists, in tabs. */
export function Shelf({ items, n = 7 }: { items: ShelfItem[]; n?: number }) {
  const tabs = TABS.filter((t) => items.some((i) => i.kind === t.kind));
  const [kind, setKind] = useState<ShelfKind>(tabs[0]?.kind ?? "book");
  if (tabs.length === 0) return null;
  const list = items.filter((i) => i.kind === kind);
  const tab = TABS.find((t) => t.kind === kind)!;

  return (
    <section id="shelf" aria-labelledby="shelf-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-6 text-center">
        <h2 id="shelf-title">
          <SectionPill n={n}>Shelf</SectionPill>
        </h2>
        <p className="max-w-md text-ink-3">What I read, what I keep coming back to, and what I picked up along the way.</p>
        {tabs.length > 1 && (
          <div role="tablist" aria-label="Shelf" className="flex gap-1 rounded-full bg-surface p-1">
            {tabs.map((t) => (
              <button
                key={t.kind}
                type="button"
                role="tab"
                aria-selected={kind === t.kind}
                aria-controls="shelf-panel"
                onClick={() => setKind(t.kind)}
                className="relative rounded-full px-4 py-2 text-[14px] transition"
              >
                {kind === t.kind && <motion.span layoutId="shelf-tab" className="absolute inset-0 rounded-full bg-bg shadow-[var(--shadow-sm)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className={`relative ${kind === t.kind ? "text-ink" : "text-ink-3"}`}>{t.label}</span>
              </button>
            ))}
          </div>
        )}
      </FadeUp>

      <div id="shelf-panel" role="tabpanel" aria-label={tab.label} className="mx-auto mt-12 max-w-5xl">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={kind} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            {kind === "book" ? (
              <div className="relative">
                <ul className="flex gap-6 overflow-x-auto px-1 pt-4 pb-6 [scrollbar-width:thin]">
                  {list.map((i) => (
                    <li key={i.id}>
                      <Book item={i} />
                    </li>
                  ))}
                </ul>
                {/* the plank */}
                <div aria-hidden className="h-2.5 rounded-full bg-gradient-to-b from-surface-3 to-surface-2 shadow-[var(--shadow-sm)]" />
              </div>
            ) : (
              <ul className="mx-auto grid max-w-3xl gap-1 md:grid-cols-2">
                {list.map((i) => (
                  <li key={i.id}>
                    <Row item={i} icon={tab.icon} />
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
