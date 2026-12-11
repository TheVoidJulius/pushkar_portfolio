"use client";

/*
 * Adapted from the SectionRail component by Aditya Ojha
 * (github.com/AdityaKodez/adityaojha), MIT License. See THIRD_PARTY_NOTICES.md.
 * Changes: finds the page's sections itself (they come and go with content),
 * uses the site's smooth scroll, and a CSS label instead of a tooltip library.
 */

import { motion, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { scrollToSection } from "@/lib/scroll";

const LG = "(min-width: 64rem)";
const subscribeLg = (cb: () => void) => {
  const mql = window.matchMedia(LG);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
};

const LABELS: Record<string, string> = {
  hero: "Home",
  work: "Projects",
  skills: "Skills",
  experience: "Experience",
  github: "GitHub",
  about: "About",
  testimonials: "Testimonials",
  shelf: "Shelf",
  components: "Components",
  sponsor: "Sponsor",
  contact: "Contact",
};

/** Dash length by distance from the active section: a small wave. */
const WAVE = [1, 44 / 56, 36 / 56, 28 / 56];

function Dash({ scale, active }: { scale: number; active: boolean }) {
  const reduce = useReducedMotion();
  const scaleX = useSpring(scale, { stiffness: 260, damping: 30, mass: 0.8 });
  useEffect(() => {
    if (reduce) scaleX.jump(scale);
    else scaleX.set(scale);
  }, [scale, scaleX, reduce]);
  return (
    <motion.span
      aria-hidden
      style={{ scaleX }}
      className={`pointer-events-none block h-0.5 w-full origin-left rounded-full transition-colors duration-150 ${
        active ? "bg-ink" : "bg-ink-3/50 group-hover/mark:bg-ink-2"
      }`}
    />
  );
}

function Rail() {
  const [ids, setIds] = useState<string[]>([]);
  const [active, setActive] = useState("hero");

  // Sections depend on content (no sponsor section when it's off, etc.)
  useEffect(() => {
    const read = () => setIds([...document.querySelectorAll<HTMLElement>("#hero, main section[id], #contact, #contact section[id]")].map((el) => el.id).filter((id) => id in LABELS));
    read();
    const t = setTimeout(read, 1500); // late sections (client-only ones) settle
    return () => clearTimeout(t);
  }, []);

  // Active = the visible section closest to 40% down the viewport
  useEffect(() => {
    if (!ids.length) return;
    const visible = new Map<string, number>();
    const pick = () => {
      const band = window.innerHeight * 0.4;
      let best: string | null = null;
      let dist = Infinity;
      for (const [id, top] of visible) {
        const d = Math.abs(top - band);
        if (d < dist) [best, dist] = [id, d];
      }
      if (best) setActive(best);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        pick();
      },
      { rootMargin: "-25% 0px -45% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    // The last section can be too short to reach the band at the very bottom
    const onScroll = () => {
      if (document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 4) setActive(ids[ids.length - 1]);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [ids]);

  if (ids.length < 3) return null;
  const at = Math.max(0, ids.indexOf(active));

  return (
    <nav aria-label="Sections" className="fixed top-1/2 left-5 z-30 flex -translate-y-1/2 flex-col items-start gap-2">
      <span aria-hidden className="absolute inset-y-1 left-0 border-l border-dashed border-line-strong" />
      {ids.map((id, i) => {
        const isActive = id === active;
        return (
          <button
            key={id}
            type="button"
            aria-label={LABELS[id]}
            aria-current={isActive ? "location" : undefined}
            onClick={() => {
              setActive(id);
              scrollToSection(id);
            }}
            className="group/mark relative -my-1.5 flex w-14 cursor-pointer items-center py-1.5 focus-visible:outline-none"
          >
            <Dash scale={WAVE[Math.min(Math.abs(at - i), WAVE.length - 1)]} active={isActive} />
            <span className="pointer-events-none absolute left-full ml-3 rounded-lg bg-ink px-2 py-1 text-[12px] whitespace-nowrap text-bg opacity-0 shadow-[var(--shadow-sm)] transition duration-150 group-hover/mark:opacity-100 group-focus-visible/mark:opacity-100">
              {LABELS[id]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

/** Left-edge section rail; desktop only, where there is room for it. */
export function SectionRail() {
  const isLg = useSyncExternalStore(subscribeLg, () => window.matchMedia(LG).matches, () => false);
  return isLg ? <Rail /> : null;
}
