"use client";
/* eslint-disable @next/next/no-img-element -- covers and logos come from storage at any size */

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, BadgeCheck, ChevronDown } from "lucide-react";
import { useState, type ComponentType } from "react";
import type { IconType } from "react-icons";
import { FaAws, FaDev, FaGithub, FaGoogle, FaLinkedin, FaMedium, FaMicrosoft, FaXTwitter, FaYoutube } from "react-icons/fa6";
import { SiArxiv, SiCoursera, SiEa, SiMeta } from "react-icons/si";
import type { NamedStickerProps } from "trazo-stickers";
import type { ShelfItem, ShelfKind } from "@/lib/types";
import { FadeUp, SectionPill } from "../Chrome";
import { Scribble } from "../Scribble";
import { STICKERS } from "../Stickers";
import { Bookshelf } from "./Bookshelf";

const TABS: { kind: ShelfKind; label: string; icon: ComponentType<NamedStickerProps> }[] = [
  { kind: "certificate", label: "Certificates", icon: STICKERS.Trophy },
  { kind: "book", label: "Books", icon: STICKERS.BookStack },
  { kind: "bookmark", label: "Bookmarks", icon: STICKERS.TinyPaperclip },
];

/** Hue from a string, so every item without artwork still gets its own colour. */
const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** Recognisable colours for issuers that show up a lot; anything else gets a hashed hue. */
const BRANDS: [RegExp, string, string][] = [
  [/microsoft|azure/i, "#0a6cff", "#00b7ff"],
  [/electronic arts|\bea\b/i, "#ff4747", "#7a1fff"],
  [/coursera/i, "#2a73cc", "#5ab0ff"],
  [/google/i, "#4285f4", "#34a853"],
  [/aws|amazon/i, "#ff9900", "#ff5a1f"],
  [/meta|facebook/i, "#0866ff", "#a033ff"],
  [/ibm/i, "#0f62fe", "#6ea6ff"],
];

function palette(key: string): [string, string] {
  const brand = BRANDS.find(([re]) => re.test(key));
  if (brand) return [brand[1], brand[2]];
  const h = hue(key);
  return [`hsl(${h} 70% 55%)`, `hsl(${(h + 50) % 360} 75% 45%)`];
}

/** Real logos for issuers we recognise. */
const ISSUER_LOGOS: [RegExp, IconType][] = [
  [/microsoft|azure/i, FaMicrosoft],
  [/electronic arts|\bea\b/i, SiEa],
  [/coursera/i, SiCoursera],
  [/google/i, FaGoogle],
  [/aws|amazon/i, FaAws],
  [/meta|facebook/i, SiMeta],
];
const issuerLogo = (name: string) => ISSUER_LOGOS.find(([re]) => re.test(name))?.[1];

/** "Electronic Arts (EA)" -> "EA", "Microsoft" -> "M". */
function monogram(name: string) {
  const acronym = name.match(/\(([A-Z0-9]{2,4})\)/)?.[1];
  if (acronym) return acronym;
  return (name.trim()[0] ?? "?").toUpperCase();
}

function hostOf(url: string | null) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

function Wrap({ url, children, className, label }: { url: string | null; children: React.ReactNode; className: string; label: string }) {
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  ) : (
    <div className={className}>{children}</div>
  );
}

/** A light sweep across the card on hover. */
const Sheen = () => (
  <span
    aria-hidden
    className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(115deg,transparent_35%,rgb(255_255_255/0.28)_48%,transparent_62%)] transition-transform duration-[900ms] ease-out group-hover:translate-x-full dark:bg-[linear-gradient(115deg,transparent_35%,rgb(255_255_255/0.08)_48%,transparent_62%)]"
  />
);

function Badge({ text, from, to, image, logo: Logo }: { text: string; from: string; to: string; image?: string | null; logo?: IconType }) {
  return (
    <span
      className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] text-[15px] font-semibold tracking-tight text-white shadow-[0_8px_20px_-8px_var(--badge)]"
      style={{ background: `linear-gradient(140deg, ${from}, ${to})`, ["--badge" as string]: from }}
    >
      {image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" /> : Logo ? <Logo className="size-[22px]" aria-hidden /> : text}
      <span aria-hidden className="absolute inset-0 rounded-[14px] ring-1 ring-white/25 ring-inset" />
    </span>
  );
}

function CertificateCard({ item, index, wide }: { item: ShelfItem; index: number; wide?: boolean }) {
  const issuer = item.subtitle || hostOf(item.url) || "Certificate";
  const [from, to] = palette(issuer);
  return (
    <Wrap
      url={item.url}
      label={`${item.title}, issued by ${issuer}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-surface p-5 ring-1 ring-line transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)] hover:ring-line-strong"
    >
      {/* issuer-coloured glow */}
      <span
        aria-hidden
        className={`pointer-events-none absolute -top-16 -right-16 rounded-full opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-45 ${wide ? "size-72" : "size-44"}`}
        style={{ background: `radial-gradient(circle, ${from}, ${to})` }}
      />
      <span className="relative flex items-start justify-between gap-3">
        <Badge text={monogram(issuer)} from={from} to={to} image={item.image_url} logo={issuerLogo(issuer)} />
        <span className="flex items-center gap-1.5">
          {index === 0 && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] font-medium text-accent-text">Latest</span>}
          {item.year && <span className="rounded-full bg-bg/70 px-2.5 py-0.5 text-[12px] text-ink-3 tabular-nums ring-1 ring-line">{item.year}</span>}
        </span>
      </span>
      <span className={`relative mt-6 line-clamp-3 leading-snug font-medium tracking-tight ${wide ? "max-w-md text-[20px] md:text-[22px]" : "text-[16px]"}`} title={item.title}>
        {item.title}
      </span>
      <span className="relative mt-auto flex items-center justify-between gap-3 pt-5 text-[13.5px] text-ink-3">
        <span className="flex min-w-0 items-center gap-1.5">
          <BadgeCheck className="size-4 shrink-0" style={{ color: from }} />
          <span className="truncate">{issuer}</span>
        </span>
        {item.url && (
          <span className="flex shrink-0 items-center gap-0.5 transition group-hover:text-ink">
            Verify <ArrowUpRight className="size-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        )}
      </span>
      <Sheen />
    </Wrap>
  );
}

/** Sites with a recognisable mark get it; anything else gets a lettered badge. */
const SITES: [RegExp, IconType, string, string][] = [
  [/(^|\.)(x|twitter)\.com$/, FaXTwitter, "#1d1d1f", "#3a3a3c"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, FaYoutube, "#ff2d2d", "#c4001a"],
  [/(^|\.)github\.com$/, FaGithub, "#24292f", "#57606a"],
  [/(^|\.)linkedin\.com$/, FaLinkedin, "#0a66c2", "#004182"],
  [/(^|\.)arxiv\.org$/, SiArxiv, "#b31b1b", "#7a1010"],
  [/(^|\.)medium\.com$/, FaMedium, "#1d1d1f", "#3a3a3c"],
  [/(^|\.)dev\.to$/, FaDev, "#1d1d1f", "#3a3a3c"],
];

function BookmarkCard({ item }: { item: ShelfItem }) {
  const host = hostOf(item.url);
  const site = SITES.find(([re]) => re.test(host));
  const [from, to] = site ? [site[2], site[3]] : palette(host || item.title);
  return (
    <Wrap
      url={item.url}
      label={item.title}
      className="group relative flex h-full items-center gap-4 overflow-hidden rounded-[20px] bg-surface p-4 ring-1 ring-line transition duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] hover:ring-line-strong"
    >
      {site && !item.image_url ? (
        <span className="relative grid size-12 shrink-0 place-items-center rounded-[14px] text-white" style={{ background: `linear-gradient(140deg, ${from}, ${to})` }}>
          {(() => {
            const Mark = site[1];
            return <Mark className="size-5" aria-hidden />;
          })()}
          <span aria-hidden className="absolute inset-0 rounded-[14px] ring-1 ring-white/20 ring-inset" />
        </span>
      ) : (
        <Badge text={(host || item.title).slice(0, 1).toUpperCase()} from={from} to={to} image={item.image_url} />
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] leading-snug font-medium" title={item.title}>
          {item.title}
        </span>
        <span className="mt-0.5 block truncate text-[13px] text-ink-3">{[item.subtitle || host, item.year].filter(Boolean).join(" · ")}</span>
      </span>
      {item.url && <ArrowUpRight className="size-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />}
      <Sheen />
    </Wrap>
  );
}

const BOOKMARKS_SHOWN = 6;

const EMPTY: Record<ShelfKind, { title: string; text: string }> = {
  certificate: { title: "No certificates yet", text: "Courses and credentials will show up here." },
  book: { title: "The shelf is still being stocked", text: "Books I've read and recommend are coming soon." },
  bookmark: { title: "Bookmarks coming soon", text: "Tools, articles and sites I keep going back to." },
};

function Empty({ kind }: { kind: ShelfKind }) {
  const Icon = TABS.find((t) => t.kind === kind)!.icon;
  const { title, text } = EMPTY[kind];
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[24px] border border-dashed border-line-strong px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-surface text-ink-3">
        <Icon size={30} />
      </span>
      <p className="text-[16px] font-medium">{title}</p>
      <p className="text-[14.5px] text-ink-3">{text}</p>
    </div>
  );
}

const grid = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const cell = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } },
};

/** Certificates, books and bookmarks, in tabs. */
export function Shelf({ items, n = 7 }: { items: ShelfItem[]; n?: number }) {
  // All three tabs always show; an empty one says what is coming
  const [kind, setKind] = useState<ShelfKind>(TABS.find((t) => items.some((i) => i.kind === t.kind))?.kind ?? "certificate");
  const [more, setMore] = useState(false);
  if (items.length === 0) return null;
  const list = items.filter((i) => i.kind === kind);
  const tab = TABS.find((t) => t.kind === kind)!;
  const count = (k: ShelfKind) => items.filter((i) => i.kind === k).length;

  return (
    <section id="shelf" aria-labelledby="shelf-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-6 text-center">
        <h2 id="shelf-title">
          <SectionPill n={n}>Shelf</SectionPill>
        </h2>
        <p className="max-w-md text-ink-3">What I&apos;ve earned, what I read, and what I <Scribble delay={0.6}>keep coming back to.</Scribble></p>
        <div role="tablist" aria-label="Shelf" className="flex gap-1 rounded-full bg-surface p-1 ring-1 ring-line">
          {TABS.map((t) => (
            <button
              key={t.kind}
              type="button"
              role="tab"
              aria-selected={kind === t.kind}
              aria-controls="shelf-panel"
              onClick={() => setKind(t.kind)}
              className="relative flex items-center gap-2 rounded-full px-3 py-2 text-[14px] transition sm:px-4"
            >
              {kind === t.kind && <motion.span layoutId="shelf-tab" className="absolute inset-0 rounded-full bg-bg shadow-[var(--shadow-sm)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className={`relative hidden transition sm:block ${kind === t.kind ? "" : "opacity-60 grayscale-[40%]"}`}>
                <t.icon size={20} />
              </span>
              <span className={`relative ${kind === t.kind ? "text-ink" : "text-ink-3"}`}>{t.label}</span>
              <span className="relative text-[12px] text-ink-3 tabular-nums">{count(t.kind)}</span>
            </button>
          ))}
        </div>
      </FadeUp>

      <div id="shelf-panel" role="tabpanel" aria-label={tab.label} className="mx-auto mt-12 max-w-5xl">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={kind} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            {list.length === 0 ? (
              <Empty kind={kind} />
            ) : kind === "book" ? (
              <Bookshelf books={list} />
            ) : (
              <motion.ul
                variants={grid}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-60px" }}
                className={`grid gap-3 sm:grid-cols-2 ${kind === "certificate" ? "lg:grid-cols-3" : ""}`}
              >
                {(kind === "bookmark" && !more ? list.slice(0, BOOKMARKS_SHOWN) : list).map((i, idx) => {
                  // The newest certificate goes wide when that fills the last row
                  const wide = kind === "certificate" && idx === 0 && list.length > 2 && (list.length + 1) % 3 === 0;
                  return (
                    <motion.li key={i.id} variants={cell} className={`h-full ${wide ? "sm:col-span-2" : ""}`}>
                      {kind === "certificate" ? <CertificateCard item={i} index={idx} wide={wide} /> : <BookmarkCard item={i} />}
                    </motion.li>
                  );
                })}
              </motion.ul>
            )}
            {kind === "bookmark" && list.length > BOOKMARKS_SHOWN && (
              <p className="mt-6 text-center">
                <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="inline-flex items-center gap-1 rounded-full bg-surface px-4 py-2 text-[14px] text-ink-2 ring-1 ring-line transition hover:text-ink">
                  {more ? "Show fewer" : `Show all ${list.length}`} <ChevronDown className={`size-4 transition ${more ? "rotate-180" : ""}`} />
                </button>
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
