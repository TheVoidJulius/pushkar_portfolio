"use client";
/* eslint-disable @next/next/no-img-element -- covers and spines come from /public or storage at any size */

/*
 * Adapted from the Bookshelf component by Aditya Ojha
 * (github.com/AdityaKodez/adityaojha), MIT License. See THIRD_PARTY_NOTICES.md.
 * Changes: reads shelf items from the CMS, measures artwork at runtime instead
 * of needing stored sizes, draws a spine from the title when there is no spine
 * image, and shows the open book's details under the shelf.
 */

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ShelfItem } from "@/lib/types";
import "./Bookshelf.css";

const TRANSITION = { duration: 0.38, ease: [0.22, 1, 0.36, 1] as const };
const LIFT = { type: "spring", stiffness: 340, damping: 25, mass: 0.7 } as const;

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Shelf height varies a little per book so the row looks real. */
const heightOf = (b: ShelfItem) => 242 + (hash(b.id + b.title) % 44);

function Spine({ book, height, onMeasure }: { book: ShelfItem; height: number; onMeasure: (w: number) => void }) {
  const [failed, setFailed] = useState(false);
  if (book.spine_url && !failed) {
    return (
      <img
        src={book.spine_url}
        alt=""
        decoding="async"
        className="bs-spineImage"
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalHeight) onMeasure(Math.round((img.naturalWidth / img.naturalHeight) * height));
        }}
        onError={() => setFailed(true)}
      />
    );
  }
  const h = hash(book.title) % 360;
  return (
    <span className="bs-drawn" style={{ background: `linear-gradient(90deg, hsl(${h} 45% 30%), hsl(${h} 50% 40%) 50%, hsl(${h} 45% 30%))` }}>
      {book.title}
    </span>
  );
}

function Cover({ book, onRatio }: { book: ShelfItem; onRatio: (r: number) => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="bs-cover">
      {book.image_url && !failed ? (
        <img
          src={book.image_url}
          alt={`Cover of ${book.title}`}
          loading="lazy"
          decoding="async"
          className="bs-coverImage"
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalHeight) onRatio(img.naturalWidth / img.naturalHeight);
          }}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="bs-fallback">
          <span>{book.title}</span>
          <span>{book.subtitle}</span>
        </span>
      )}
    </span>
  );
}

export function Bookshelf({ books }: { books: ShelfItem[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [spineWidths, setSpineWidths] = useState<Record<string, number>>({});
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const root = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const instant = reduceMotion === true;
  const active = books.find((b) => b.id === selectedId) ?? null;

  // Close on Escape or a click anywhere outside the books
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Element && (t.closest("[data-bookshelf-book]") || t.closest("[data-bookshelf-keep]"))) return;
      setSelectedId(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  // Keep the open book centred in the scrolling row
  useEffect(() => {
    if (!selectedId) return;
    const id = requestAnimationFrame(() => {
      const el = root.current?.querySelector<HTMLElement>(`[data-bookshelf-book="${CSS.escape(selectedId)}"]`);
      const r = rail.current;
      if (!el || !r) return;
      const max = r.scrollWidth - r.clientWidth;
      r.scrollTo({ left: Math.max(0, Math.min(max, el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2)), behavior: instant ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [selectedId, instant]);

  return (
    <div ref={root}>
      <div role="group" aria-label="Bookshelf" className="bs-shelf">
        <div ref={rail} className="bs-rail">
          <div className="bs-books">
            {books.map((book) => {
              const open = selectedId === book.id;
              const height = heightOf(book);
              const style = {
                "--book-height": `${height}px`,
                "--spine-width": `${spineWidths[book.id] ?? Math.round(height * 0.13)}px`,
                "--cover-ratio": ratios[book.id] ?? 2 / 3,
              } as CSSProperties;
              return (
                <motion.button
                  key={book.id}
                  type="button"
                  layout="position"
                  transition={instant ? { duration: 0 } : TRANSITION}
                  data-bookshelf-book={book.id}
                  data-open={open}
                  className="bs-book"
                  style={style}
                  aria-label={`${book.title}${book.subtitle ? `, by ${book.subtitle}` : ""}`}
                  aria-pressed={open}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHoveredId(book.id)}
                  onPointerLeave={() => setHoveredId(null)}
                  onClick={() => setSelectedId((cur) => (cur === book.id ? null : book.id))}
                >
                  <motion.span
                    className="bs-artwork"
                    initial={false}
                    animate={{ y: !instant && !open && hoveredId === book.id ? -10 : 0 }}
                    transition={instant ? { duration: 0 } : open ? TRANSITION : LIFT}
                  >
                    <motion.span className="bs-volume" initial={false} animate={{ opacity: open ? 1 : 0 }} transition={{ duration: instant ? 0 : 0.18 }} aria-hidden>
                      <Cover book={book} onRatio={(r) => setRatios((x) => (x[book.id] === r ? x : { ...x, [book.id]: r }))} />
                    </motion.span>
                    <motion.span className="bs-spine" initial={false} animate={{ opacity: open ? 0 : 1 }} transition={{ duration: instant ? 0 : 0.18 }} aria-hidden>
                      <Spine book={book} height={height} onMeasure={(w) => setSpineWidths((x) => (x[book.id] === w ? x : { ...x, [book.id]: w }))} />
                    </motion.span>
                  </motion.span>
                </motion.button>
              );
            })}
          </div>
        </div>
        <div className="bs-baseline" aria-hidden />
      </div>

      {/* What's open, or how to open one */}
      <div className="mt-6 flex min-h-[64px] justify-center text-center" aria-live="polite" data-bookshelf-keep>
        <AnimatePresence mode="wait" initial={false}>
          {active ? (
            <motion.div key={active.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}>
              <p className="text-[16px] font-medium tracking-tight">{active.title}</p>
              <p className="mt-0.5 text-[14px] text-ink-3">{[active.subtitle, active.year].filter(Boolean).join(" · ")}</p>
              {active.url && (
                <a href={active.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-0.5 text-[13.5px] text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                  About the book <ArrowUpRight className="size-3.5" />
                </a>
              )}
            </motion.div>
          ) : (
            <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="self-center text-[14px] text-ink-3">
              Pick a spine to pull the book out.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
