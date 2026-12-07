"use client";

/*
 * Adapted from ProjectExplorer by Aditya Ojha
 * (github.com/AdityaKodez/adityaojha), MIT License. See THIRD_PARTY_NOTICES.md.
 * Changes: grouped as Featured / More builds (every project here shares a
 * year), rows open the project dialog, category and stack in each row, the
 * preview card springs on the page's shared frame clock, our theme tokens.
 */

import { ArrowUpRight, ImageIcon } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { onFrame } from "@/lib/frame";
import type { Project } from "@/lib/types";

const PAPER_EDGE =
  "polygon(1% 2%, 12% 0.5%, 25% 1.5%, 38% 0%, 54% 1%, 69% 0.5%, 83% 1.5%, 98% 0%, 99% 14%, 98.5% 31%, 100% 48%, 99% 65%, 99.5% 82%, 98% 99%, 84% 98%, 70% 100%, 55% 98.5%, 40% 99.5%, 25% 98%, 11% 99.5%, 0% 98%, 1% 82%, 0% 65%, 1.5% 48%, 0.5% 31%, 1% 15%)";
const PAPER_TEXTURE = { backgroundImage: "radial-gradient(var(--ink) 0.45px, transparent 0.65px)", backgroundSize: "3px 3px" };
const PREVIEW_W = 300;
const PREVIEW_H = 250;

const HOVER = "(hover: hover) and (pointer: fine)";
const subscribeHover = (cb: () => void) => {
  const m = matchMedia(HOVER);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** A folder cut from paper, open or shut. */
function PaperFolder({ open }: { open: boolean }) {
  const pattern = useId();
  const silhouette = "m4 7 15-2 5 5 17-1 2 5 3 1-6 21-33 1-3-5Z";
  const front = open ? "M4 17 15 16 18 18 43 15 37 33 8 34Z" : "M7 15 18 14 21 16 39 15 38 33 8 34Z";
  return (
    <svg viewBox="0 0 48 40" aria-hidden className="h-8 w-10 shrink-0 overflow-visible text-ink" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id={pattern} width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.5" className="fill-current opacity-30" />
        </pattern>
      </defs>
      <g stroke="currentColor">
        <path d={silhouette} transform="translate(1 2)" fill="currentColor" strokeWidth="4" opacity="0.1" />
        <path d={silhouette} fill="var(--surface)" stroke="var(--surface)" strokeWidth="4" />
        <path d={silhouette} fill="color-mix(in oklch, var(--accent) 16%, var(--surface))" />
        {open && <path d="m7 12 12-2 5 5 15-1-1 19-29 2Z" fill="currentColor" fillOpacity="0.12" strokeWidth="1" />}
        <path d="m8 10 9-1 3 3-12 1Z" fill="var(--accent)" fillOpacity="0.85" strokeWidth="0.8" />
        <path d={front} fill="var(--surface)" strokeWidth="1.2" />
        <path d={front} fill={`url(#${pattern})`} stroke="none" />
        <path d="m12 21 10-1v4l-10 1Z" fill="var(--amber, #f5a524)" fillOpacity="0.7" stroke="none" />
        <path d="m12 28 20-1m-20 3 14-1" strokeWidth="0.7" opacity="0.55" />
      </g>
    </svg>
  );
}

/**
 * Every project as a quiet list, in paper folders: hover a row and a paper
 * card with the cover follows the pointer; click to open the project.
 */
export function ProjectIndex({ projects, onOpen }: { projects: Project[]; onOpen: (id: string) => void }) {
  const groups = useMemo(
    () =>
      [
        { id: "featured", label: "Featured", items: projects.filter((p) => p.featured) },
        { id: "more", label: "More builds", items: projects.filter((p) => !p.featured) },
      ].filter((g) => g.items.length),
    [projects],
  );
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const canHover = useSyncExternalStore(subscribeHover, () => matchMedia(HOVER).matches, () => false);
  const [preview, setPreview] = useState<Project | null>(null);
  const [shown, setShown] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const spring = useRef({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 });

  // The card eases after the pointer on a spring (only while a preview is up)
  useEffect(() => {
    if (!preview || !canHover) return;
    let last = performance.now();
    return onFrame((now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const s = spring.current;
      for (const [p, v, t] of [["x", "vx", "tx"], ["y", "vy", "ty"]] as const) {
        const f = 260 * (s[t] - s[p]) - 26 * s[v];
        s[v] += (f / 0.6) * dt;
        s[p] += s[v] * dt;
      }
      if (card.current) card.current.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
    }, 12);
  }, [preview, canHover]);

  const aim = (x: number, y: number, jump: boolean) => {
    const s = spring.current;
    // to the right of the pointer, flipping left near the edge, kept on screen
    s.tx = x + 24 + PREVIEW_W > innerWidth - 12 ? x - 24 - PREVIEW_W : x + 24;
    s.ty = Math.max(12, Math.min(y - PREVIEW_H / 2, innerHeight - PREVIEW_H - 12));
    if (jump) Object.assign(s, { x: s.tx, y: s.ty, vx: 0, vy: 0 });
  };

  return (
    <div className="container-page pt-20 pb-28 md:pt-28 md:pb-40">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-dashed border-line pb-4">
          <h3 className="font-hand text-[28px] leading-none text-ink">the whole shelf of builds</h3>
          <span className="font-mono text-[11.5px] tracking-[0.12em] text-ink-3 uppercase">{projects.length} projects</span>
        </div>
        <div
          className="flex flex-col gap-5"
          onMouseMove={(e) => preview && aim(e.clientX, e.clientY, false)}
          onMouseLeave={() => setShown(false)}
        >
          {groups.map((g) => {
            const isOpen = open[g.id] ?? true;
            return (
              <div key={g.id}>
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [g.id]: !isOpen }))}
                  aria-expanded={isOpen}
                  className="group mb-1 flex min-h-10 items-center gap-1.5 rounded-sm px-1 py-1 outline-none select-none focus-visible:ring-1 focus-visible:ring-accent"
                >
                  <span className="-rotate-6 transition-transform duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:-rotate-12">
                    <PaperFolder open={isOpen} />
                  </span>
                  <span className="relative isolate -rotate-2 px-2.5 py-1 font-hand text-[22px] leading-none text-ink transition-transform duration-200 motion-safe:group-hover:rotate-0">
                    <span aria-hidden className="absolute inset-0 -z-10 bg-surface-2" style={{ clipPath: PAPER_EDGE }} />
                    <span aria-hidden className="absolute inset-0 -z-10 opacity-[0.08]" style={{ ...PAPER_TEXTURE, clipPath: PAPER_EDGE }} />
                    {g.label}
                  </span>
                  <span className="ml-1 font-mono text-[11px] text-ink-3">{g.items.length}</span>
                </button>
                <div
                  aria-hidden={!isOpen}
                  inert={!isOpen || undefined}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isOpen ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <ul className="ml-2 min-h-0 overflow-hidden">
                    {g.items.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => onOpen(p.id)}
                          onMouseEnter={(e) => {
                            if (!canHover) return;
                            aim(e.clientX, e.clientY, !shown);
                            setPreview(p);
                            setShown(true);
                          }}
                          onFocus={(e) => {
                            if (!canHover) return;
                            const r = e.currentTarget.getBoundingClientRect();
                            aim(r.right - 40, r.top + r.height / 2, !shown);
                            setPreview(p);
                            setShown(true);
                          }}
                          onBlur={() => setShown(false)}
                          className="group flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors outline-none hover:bg-surface focus-visible:bg-surface focus-visible:ring-1 focus-visible:ring-accent"
                        >
                          <span className="min-w-0 flex-1 truncate text-[15px]">
                            <span className="font-medium text-ink transition-colors group-hover:text-accent-text">{p.title}</span>
                            <span className="ml-3 hidden text-ink-3 sm:inline md:ml-4">{p.summary}</span>
                          </span>
                          <span className="hidden shrink-0 font-mono text-[11px] text-ink-3 lg:inline">{p.category.split("·")[0].trim()}</span>
                          {p.featured && (
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10.5px] leading-none text-accent-text">
                              <span className="relative flex size-1.5">
                                <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:animate-none" />
                                <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
                              </span>
                              featured
                            </span>
                          )}
                          <span className="shrink-0 font-mono text-[11px] text-ink-3 tabular-nums">{p.year}</span>
                          <ArrowUpRight
                            aria-hidden
                            className="size-4 shrink-0 text-ink-3/40 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-text group-focus-visible:text-accent-text"
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {canHover && preview && (
        <div ref={card} aria-hidden className="pointer-events-none fixed top-0 left-0 z-50 drop-shadow-[2px_6px_10px_rgba(0,0,0,0.25)] will-change-transform" style={{ width: PREVIEW_W }}>
          <div
            className={`relative isolate bg-surface p-3 text-ink transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              shown ? "scale-100 rotate-[1.5deg] opacity-100" : "scale-[0.92] -rotate-2 opacity-0"
            }`}
            style={{ clipPath: PAPER_EDGE }}
          >
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08]" style={PAPER_TEXTURE} />
            <div className="relative aspect-video overflow-hidden bg-surface-2">
              {preview.image_url ? (
                <Image src={preview.image_url} alt="" fill sizes="276px" className="object-cover" unoptimized={preview.image_url.endsWith(".svg")} />
              ) : (
                <div className="grid size-full place-items-center text-ink-3">
                  <ImageIcon aria-hidden className="size-8 stroke-[1.25]" />
                </div>
              )}
              <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.12] mix-blend-multiply dark:mix-blend-screen" style={PAPER_TEXTURE} />
            </div>
            <div className="flex items-start gap-3 pt-2">
              <div className="line-clamp-2 min-w-0 flex-1 font-hand text-[22px] leading-6">{preview.title}</div>
              <span className="shrink-0 pt-1 font-mono text-[10px] text-ink-3">{preview.year}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
