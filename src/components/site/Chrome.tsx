"use client";

import { AnimatePresence, motion } from "motion/react";
import { Compass, FileText, Layers, Moon, Play, RotateCcw, Send, Smile, Sun, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { SECTION_LABELS, SECTIONS, type SectionId } from "@/lib/assistant/protocol";
import { lockScroll, scrollToSection } from "@/lib/scroll";
import { MusicButton } from "../music/MusicPlayer";
import { NowOrb } from "./NowOrb";
import { PillNote, SectionSticker } from "./Stickers";
import { useAssistant } from "../momo/AssistantProvider";
import { replayIntro } from "./introControl";
import { ThemePicker, toggleTheme, useFollowSystemTheme, useTheme, useUiSound } from "./ThemeToggle";
import { openCommandPalette } from "./CommandPalette";
import { HouseIcon, LiquidNavbar, type NimbusFx } from "./nav/LiquidNavbar";

const ease = [0.23, 1, 0.32, 1] as const;

const ico = { className: "size-[17px]", strokeWidth: 1.9 } as const;

/** The sections in the liquid pill (the menu has all of them). `phone`: kept on narrow screens. */
const NAV_LINKS: {
  id: SectionId;
  label: string;
  icon: ReactNode;
  fx: NimbusFx;
  phone: boolean;
}[] = [
  { id: "hero", label: "Home", icon: HouseIcon, fx: "glow", phone: true },
  {
    id: "work",
    label: "Work",
    icon: <Layers {...ico} />,
    fx: "drop",
    phone: true,
  },
  {
    id: "experience",
    label: "Experience",
    icon: <Compass {...ico} />,
    fx: "spin",
    phone: false,
  },
  {
    id: "about",
    label: "About",
    icon: <Smile {...ico} />,
    fx: "wave",
    phone: false,
  },
  {
    id: "contact",
    label: "Contact",
    icon: <Send {...ico} />,
    fx: "plane",
    phone: true,
  },
];

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Which of `ids` the reader is in: of the page's sections, the last one whose top
 * has passed 40% of the screen, rounded back to the nearest id in the list (so
 * Skills counts as Work and GitHub as Experience). `hold` pauses it while a
 * click scrolls past the sections in between.
 */
function useSectionInView(ids: string[], hold: RefObject<number>) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const order = SECTIONS as readonly string[];
    let raf = 0;
    const check = () => {
      raf = 0;
      if (performance.now() < hold.current) return;
      const line = window.innerHeight * 0.4;
      let cur = 0;
      order.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) cur = i;
      });
      let pick = 0;
      ids.forEach((id, i) => {
        if (order.indexOf(id) <= cur) pick = i;
      });
      setAt(pick);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
    };
  }, [ids, hold]);
  return [at, setAt] as const;
}

/**
 * Out of the way while reading: hidden as the page scrolls down, back the
 * moment it scrolls up. Always shown near the top and while `hold` is set (a
 * nav click is scrolling the page).
 */
function useHideOnScroll(hold: RefObject<number>) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const check = () => {
      raf = 0;
      const y = window.scrollY;
      if (y < 120 || performance.now() < hold.current) {
        setHidden(false);
        last = y;
        return;
      }
      const d = y - last;
      if (Math.abs(d) < 6) return; // ignore jitter; small moves add up
      setHidden(d > 0);
      last = y;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      window.removeEventListener("scroll", queue);
      cancelAnimationFrame(raf);
    };
  }, [hold]);
  return hidden;
}

/** The liquid pill, top-centre: the main sections, then sound · theme · music · résumé · menu */
export function TopNav({ showAssistant }: { showAssistant: boolean }) {
  const a = useAssistant();
  const theme = useTheme();
  const sound = useUiSound();
  const [menu, setMenu] = useState(false);
  useFollowSystemTheme();
  const phone = useMedia("(max-width: 639px)");
  const wide = useMedia("(min-width: 1180px)");
  const links = useMemo(() => NAV_LINKS.filter((l) => !phone || l.phone), [phone]);
  const ids = useMemo(() => links.map((l) => l.id), [links]);
  const items = useMemo(
    () =>
      links.map((l) => ({
        label: l.label,
        href: `#${l.id}`,
        icon: l.icon,
        fx: l.fx,
      })),
    [links],
  );
  const hold = useRef(0);
  const [at, setAt] = useSectionInView(ids, hold);
  const hidden = useHideOnScroll(hold) && !menu;

  useEffect(() => {
    lockScroll(menu);
  }, [menu]);

  return (
    <>
      <a href="#work" className="sr-only z-[90] rounded-full bg-ink px-4 py-2 text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      {/* On phones the pill sits to the right, clear of the "coding now" orb */}
      <div
        className={`fixed top-3 right-3 z-50 transition-[translate,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:translate-y-0 focus-within:opacity-100 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 ${hidden ? "-translate-y-[calc(100%+1.5rem)] opacity-0" : ""}`}
      >
        <LiquidNavbar
          items={items}
          active={at}
          onSelect={(i) => {
            hold.current = performance.now() + 1400;
            setAt(i);
            scrollToSection(links[i].id);
          }}
          tone={theme === "dark" ? "dark" : "light"}
          compact={!wide}
          sound={sound}
        >
          {showAssistant && a.settings.voice_enabled && a.voiceAvailable && (
            <button
              type="button"
              onClick={() => (a.needsSound ? a.enableSound() : a.toggleMute())}
              className="nimbus-ctl"
              aria-label={a.needsSound ? "Turn sound on" : "Turn sound off"}
              aria-pressed={!a.needsSound}
            >
              {a.needsSound ? <VolumeX className="size-[15px]" strokeWidth={2.2} /> : <Volume2 className="size-[15px]" strokeWidth={2.2} />}
            </button>
          )}
          {/* On phones the theme lives in the menu (Light · Dark · System), to keep the pill short */}
          {!phone && (
            <button
              type="button"
              data-theme-switch
              onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
              className="nimbus-ctl"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            >
              {/* The icon spins round as it swaps */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme ?? "light"}
                  initial={{ rotate: -120, scale: 0.4, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 120, scale: 0.4, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 22 }}
                  className="grid place-items-center"
                >
                  {theme === "dark" ? <Sun className="size-[15px]" strokeWidth={2.2} /> : <Moon className="size-[15px]" strokeWidth={2.2} />}
                </motion.span>
              </AnimatePresence>
            </button>
          )}
          <MusicButton className="nimbus-ctl" />
          <a href="/resume" className="nimbus-ctl nimbus-ctl-text" aria-label="Recruiter mode: open the plain résumé" title="Recruiter mode">
            <FileText className="size-[15px] min-[1180px]:hidden" strokeWidth={2.1} aria-hidden />
            <span className="hidden min-[1180px]:inline">Recruiter mode</span>
          </a>
          <button type="button" onClick={() => setMenu(true)} className="nimbus-ctl w-[46px] max-sm:w-[38px]" aria-label="Open menu" aria-expanded={menu}>
            <span className="flex flex-col gap-[5px]" aria-hidden>
              <span className="h-[1.6px] w-[17px] rounded bg-current" />
              <span className="h-[1.6px] w-[17px] rounded bg-current" />
            </span>
          </button>
        </LiquidNavbar>
      </div>
      <NowOrb />

      <AnimatePresence>
        {menu && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-bg/90 backdrop-blur-xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.25 }}
            onKeyDown={(e) => e.key === "Escape" && setMenu(false)}
          >
            <button
              type="button"
              autoFocus
              onClick={() => setMenu(false)}
              className="float-btn absolute top-3 left-1/2 w-[54px] -translate-x-1/2"
              aria-label="Close menu"
            >
              <X className="size-[16px]" />
            </button>
            {/* Centred both ways; two columns on wide screens so it never runs off the bottom */}
            <div className="flex min-h-full items-center justify-center px-6 pt-20 pb-10">
            <div className="grid w-full max-w-sm gap-x-14 md:max-w-3xl md:grid-cols-[1.15fr_1fr] md:items-center">
            <ul className="flex flex-col gap-1">
              {SECTIONS.map((id, i) => (
                <motion.li key={id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i, duration: 0.35, ease }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      scrollToSection(id);
                    }}
                    className="group flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition hover:bg-surface"
                  >
                    <span className="grid h-[30px] min-w-[30px] place-items-center rounded-full bg-surface-2 text-[13px] tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[17px]">{SECTION_LABELS[id]}</span>
                    <span className="ml-auto opacity-80 transition group-hover:opacity-100">
                      <SectionSticker label={SECTION_LABELS[id]} size={24} />
                    </span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <ul className="flex flex-col gap-1">
              <motion.li initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22, duration: 0.35, ease }} className="mt-4 flex flex-col gap-1 border-t border-line pt-4 md:mt-0 md:border-t-0 md:pt-0">
                {/* The optional sections, when they are on the page */}
                {[
                  { id: "testimonials", label: "Testimonials" },
                  { id: "shelf", label: "Shelf" },
                  { id: "components", label: "Components" },
                  { id: "sponsor", label: "Sponsor" },
                ]
                  .filter((l) => document.getElementById(l.id))
                  .map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setMenu(false);
                        scrollToSection(l.id);
                      }}
                      className="rounded-2xl px-2 py-2 text-left text-[15px] text-ink-2 transition hover:bg-surface hover:text-ink"
                    >
                      {l.label}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => {
                    setMenu(false);
                    openCommandPalette();
                  }}
                  className="flex items-center justify-between rounded-2xl px-2 py-2 text-left text-[15px] text-ink-2 transition hover:bg-surface hover:text-ink"
                >
                  Search everything
                  <kbd className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-3">Ctrl K</kbd>
                </button>
                <ThemePicker className="mt-3 px-2" />
              </motion.li>
              {showAssistant && (
                <motion.li initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.35, ease }} className="mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      a.startTour();
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left text-ink-3 transition hover:bg-surface hover:text-ink"
                  >
                    <span className="grid h-[30px] min-w-[30px] place-items-center rounded-full bg-accent-soft text-accent-text">
                      <Play className="size-3.5" />
                    </span>
                    Play the tour with {a.settings.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      replayIntro();
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left text-ink-3 transition hover:bg-surface hover:text-ink"
                  >
                    <span className="grid h-[30px] min-w-[30px] place-items-center rounded-full bg-surface-2">
                      <RotateCcw className="size-3.5" />
                    </span>
                    Replay the intro
                  </button>
                </motion.li>
              )}
            </ul>
            </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** The "Tap for sound", "Skip narration" and "Stop tour" chips themselves. */
function ChipButtons() {
  const a = useAssistant();
  return (
    <AnimatePresence>
      {a.needsSound && (
        <motion.button
          key="sound"
          type="button"
          onClick={a.enableSound}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ duration: 0.3, ease }}
          className="float-btn pointer-events-auto gap-2 !flex px-4 text-[13.5px]"
        >
          <Volume2 className="size-[14px]" strokeWidth={2.2} /> Tap for sound
        </motion.button>
      )}
      {a.introPlaying && (
        <motion.button
          key="skip"
          type="button"
          onClick={a.skipIntro}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ duration: 0.3, ease }}
          className="float-btn pointer-events-auto !flex px-4 text-[13.5px] text-ink-3"
        >
          Skip narration
        </motion.button>
      )}
      {a.touring && (
        <motion.button
          key="tour"
          type="button"
          onClick={a.stopTour}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          className="float-btn pointer-events-auto !flex px-4 text-[13.5px]"
        >
          Stop tour
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/**
 * Bottom-centre floating chips. On phones the hero shows the same chips in
 * the page (HeroChips), so while that spot is on screen these stay hidden
 * instead of covering the hero's buttons and stats.
 */
export function BottomChips() {
  const [heroSlotOnScreen, setHeroSlotOnScreen] = useState(false);
  useEffect(() => {
    const slot = document.getElementById("hero-chips");
    if (!slot) return;
    // display:none on wider screens, so it never counts as on screen there
    const io = new IntersectionObserver(([e]) => setHeroSlotOnScreen(e.isIntersecting));
    io.observe(slot);
    return () => io.disconnect();
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center gap-2">
      {!heroSlotOnScreen && <ChipButtons />}
    </div>
  );
}

/** Phones only: the chips in the hero's open space, under Mikuro's line. */
export function HeroChips() {
  return (
    <div id="hero-chips" className="mt-8 flex min-h-11 justify-center gap-2 md:hidden">
      <ChipButtons />
    </div>
  );
}

/** Rises a block into view once (subtle, quick). */
/**
 * Content that rises into place as it scrolls in. Where the browser supports
 * scroll-driven animations the reveal is tied to the scroll position itself
 * and runs off the main thread (see .reveal in globals.css); elsewhere a
 * one-off fade starts when it comes into view.
 */
export function FadeUp({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || CSS.supports("animation-timeline: view()")) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.classList.add("is-in");
        io.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={{ "--rd": delay } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** "01  Projects" */
export function SectionPill({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <p className="section-pill relative">
      <span>{String(n).padStart(2, "0")}</span>
      <span>{children}</span>
      {typeof children === "string" && <SectionSticker label={children} />}
      {typeof children === "string" && <PillNote label={children} />}
    </p>
  );
}
