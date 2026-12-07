"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Hand } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { scrollToY } from "@/lib/scroll";
import type { Project } from "@/lib/types";
import { ArcGallery, type ArcItem } from "./ArcGallery";

/** Scroll distance per project while the stage is pinned, in small-viewport heights. */
const SEGMENT_SVH = 52;
const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Projects on a pinned full-screen stage: scrolling the page glides the arc
 * gallery from the first project to the last, and a drag or throw spins it
 * freely. Around it, a heads-up display follows the project in the middle.
 */
export function ArcProjects({ projects, onOpen, onFail }: { projects: Project[]; onOpen: (id: string) => void; onFail: () => void }) {
  const n = projects.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const [centre, setCentre] = useState(0);
  const items = useMemo<ArcItem[]>(() => projects.map((p) => ({ image: p.image_url, title: p.title, caption: p.summary })), [projects]);
  const select = useCallback((i: number) => onOpen(projects[i].id), [onOpen, projects]);
  const p = projects[centre] ?? projects[0];

  /** One project along, by scrolling the page a segment. */
  const step = (dir: 1 | -1) => {
    const track = trackRef.current;
    if (!track || n < 2) return;
    const travel = track.offsetHeight - window.innerHeight;
    const top = track.getBoundingClientRect().top + window.scrollY;
    const seg = travel / (n - 1);
    const now = window.scrollY - top;
    const k = Math.round(now / seg) + dir;
    scrollToY(top + Math.max(0, Math.min(n - 1, k)) * seg, false, 0.8);
  };

  return (
    <div ref={trackRef} className="relative" style={{ height: `calc(100svh + ${(n - 1) * SEGMENT_SVH}svh)` }}>
      <div className="sticky top-0">
        <ArcGallery
          items={items}
          trackRef={trackRef}
          onSelect={select}
          onCenter={setCentre}
          onFail={onFail}
          parallax={2.2}
          cursor={<ViewCursor />}
          overlay={<Hud p={p} index={centre} n={n} onStep={step} onOpen={() => onOpen(p.id)} />}
        >
          <Backdrop word={p.category.split("·")[0].trim()} />
        </ArcGallery>
      </div>
    </div>
  );
}

/** The stage behind the strip: a soft accent glow, a dot grain, and the project's category in huge outline type. */
function Backdrop({ word }: { word: string }) {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_46%,color-mix(in_oklch,var(--accent)_16%,transparent),transparent_70%)]" />
      <div
        className="absolute inset-0 opacity-[0.07] [mask-image:radial-gradient(70%_60%_at_50%_50%,black,transparent)]"
        style={{ backgroundImage: "radial-gradient(var(--ink) 0.6px, transparent 0.8px)", backgroundSize: "4px 4px" }}
      />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p
          key={word}
          className="arc-outline absolute inset-x-0 top-[13%] text-center font-display text-[clamp(4rem,15vw,13rem)] leading-none font-semibold tracking-tight whitespace-nowrap"
          // opacity and movement only: a blur on type this size re-rasterizes the whole strip every frame
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -40 }}
          transition={{ duration: 0.7, ease }}
        >
          {word}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

/** The round button that follows the pointer over a picture. */
function ViewCursor() {
  return (
    <span className="grid size-24 place-items-center rounded-full bg-ink text-bg shadow-[0_10px_40px_-10px_color-mix(in_oklch,var(--accent)_70%,transparent)]">
      <span className="flex items-center gap-1 text-[13px] font-medium tracking-wide">
        View <ArrowUpRight className="size-3.5" />
      </span>
    </span>
  );
}

function Hud({ p, index, n, onStep, onOpen }: { p: Project; index: number; n: number; onStep: (d: 1 | -1) => void; onOpen: () => void }) {
  const reduce = useReducedMotion();
  const swap = reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -14 } };
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      {/* top: what this is and how to move it */}
      <div className="container-page absolute inset-x-0 top-20 flex items-center justify-between font-mono text-[11.5px] tracking-[0.14em] text-ink-3 uppercase sm:top-24">
        <span>selected work</span>
        <span className="flex items-center gap-2">
          <Hand className="size-3.5" aria-hidden /> scroll · drag · throw
        </span>
      </div>

      {/* bottom: counter, the project's details, controls */}
      <div className="container-page absolute inset-x-0 bottom-6 sm:bottom-9">
        <div className="flex items-end justify-between gap-6">
          <div className="flex items-baseline gap-2 font-mono tabular-nums">
            <span className="relative inline-block h-[1em] overflow-hidden text-[clamp(2.4rem,5vw,3.6rem)] leading-none font-medium text-ink">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={index} className="block" {...swap} transition={{ duration: 0.5, ease }}>
                  {String(index + 1).padStart(2, "0")}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="text-[13px] text-ink-3">/ {String(n).padStart(2, "0")}</span>
          </div>

          <div className="hidden min-w-0 flex-1 flex-col items-center gap-2 md:flex">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={p.id} className="flex flex-col items-center gap-2" {...swap} transition={{ duration: 0.45, ease }}>
                <p className="font-mono text-[11.5px] tracking-[0.12em] text-ink-3 uppercase">
                  {p.category} · {p.year}
                </p>
                <ul className="flex flex-wrap justify-center gap-1.5">
                  {p.technologies.slice(0, 5).map((t) => (
                    <li key={t} className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-[12px] text-ink-2 backdrop-blur-sm">
                      {t}
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button type="button" onClick={() => onStep(-1)} aria-label="Previous project" className="arc-btn">
              <ArrowLeft className="size-4" />
            </button>
            <button type="button" onClick={() => onStep(1)} aria-label="Next project" className="arc-btn">
              <ArrowRight className="size-4" />
            </button>
            <button type="button" onClick={onOpen} className="arc-btn w-auto gap-1.5 px-4 text-[13px] font-medium">
              Open <span className="sr-only">{p.title}</span>
              <ArrowUpRight className="size-3.5" />
            </button>
          </div>
        </div>
        {/* progress through the strip */}
        <div className="mt-5 h-px w-full bg-line">
          <div className="h-full origin-left bg-accent" style={{ transform: "scaleX(var(--arc-progress, 0))" }} />
        </div>
      </div>
    </div>
  );
}
