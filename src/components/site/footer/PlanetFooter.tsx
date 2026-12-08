"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { SCENE_LINES } from "@/lib/assistant/scenes";
import { onFrame } from "@/lib/frame";
import { scrollToSection } from "@/lib/scroll";
import { useAssistant } from "../../momo/AssistantProvider";
import { SOCIAL_LINES } from "../social/lines";
import { useTheme } from "../ThemeToggle";
import { ChangingRoom } from "./ChangingRoom";
import type { PlanetScene } from "./PlanetScene";
import { SAT_COLORS, SAT_KINDS } from "./satellites";
import { Signature } from "./Signature";
import { useSatellites, type LaunchResult } from "./useSatellites";
import { VisitorCounter } from "./VisitorCounter";

/**
 * The bottom of the site: a rotating planet with its moon, and the
 * satellites visitors launch around it. It arrives as a big hemisphere
 * across the bottom of the screen; scroll on and the stage stays pinned
 * while the camera pulls back into space. Drag it to spin. The 3D scene is
 * loaded only as you get close and sleeps whenever it is off screen.
 */
export function PlanetFooter({ name, footerNote }: { name: string; footerNote: string }) {
  const a = useAssistant();
  const theme = useTheme();
  const dark = theme === "dark";
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const runwayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PlanetScene | null>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const sats = useSatellites(near);
  const live = useRef(a);
  useEffect(() => {
    live.current = a;
  });
  const mikuro = a.settings.name || "Mikuro";
  const year = new Date().getFullYear();

  useEffect(() => {
    const section = sectionRef.current;
    const host = hostRef.current;
    const runway = runwayRef.current;
    if (!section || !host || !runway) return;
    let scene: PlanetScene | null = null;
    let offZoom: (() => void) | null = null;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 0 while the stage is still coming up, 1 once the runway is scrolled through
    const zoom = () => {
      if (reduced) return 1;
      const r = runway.getBoundingClientRect();
      const span = r.height - innerHeight;
      return span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 1;
    };
    let ro: ResizeObserver | null = null;
    let cancelled = false;
    let visible = false;
    let greeted = false;
    const mobile = matchMedia("(pointer: coarse)").matches || innerWidth < 640;

    let started = false;
    const create = () => {
      if (started || cancelled) return;
      started = true;
      setNear(true);
      void import("./PlanetScene")
        .then(({ PlanetScene }) => {
          if (cancelled) return;
          try {
            scene = new PlanetScene({
              dark: document.documentElement.dataset.theme === "dark",
              reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
              mobile,
            });
          } catch {
            setFailed(true);
            return;
          }
          Object.assign(scene.canvas.style, { width: "100%", height: "100%", display: "block" });
          scene.canvas.setAttribute("aria-hidden", "true");
          host.appendChild(scene.canvas);
          sceneRef.current = scene;
          const size = () => scene?.setSize(host.clientWidth, host.clientHeight);
          scene.setZoom(zoom());
          size();
          ro = new ResizeObserver(size);
          ro.observe(host);
          void scene.warm(mobile).then(() => {
            if (cancelled) return;
            setReady(true);
            if (visible && !document.hidden) sceneRef.current?.start();
          });
        })
        .catch(() => setFailed(true));
    };

    // Paint the planet well ahead of time, in an idle moment, so shader compiles and
    // texture uploads never land in the middle of a scroll
    const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
    const nearIO = new IntersectionObserver(([e]) => e?.isIntersecting && idle(create), { rootMargin: "3000px 0px" });
    nearIO.observe(section);
    const seenIO = new IntersectionObserver(
      ([e]) => {
        visible = Boolean(e?.isIntersecting);
        if (visible && !document.hidden) sceneRef.current?.start();
        else sceneRef.current?.stop();
        // follow the scroll (after Lenis, before the scene draws) only while in view
        if (visible && !offZoom && !reduced) offZoom = onFrame(() => sceneRef.current?.setZoom(zoom()), 12);
        else if (!visible && offZoom) {
          offZoom();
          offZoom = null;
        }
        if (visible && (e?.intersectionRect.height ?? 0) >= innerHeight * 0.45 && !greeted) {
          greeted = true;
          greet();
        }
      },
      { threshold: [0, 0.1, 0.2, 0.3] },
    );
    seenIO.observe(section);
    const onVis = () => (document.hidden ? sceneRef.current?.stop() : visible && sceneRef.current?.start());
    document.addEventListener("visibilitychange", onVis);

    /** Mikuro says hello once a session (a shorter line on later visits). */
    function greet() {
      let seen = 0;
      try {
        seen = Number(localStorage.getItem("planet-visits") || 0);
        if (sessionStorage.getItem("planet-greeted")) return;
        sessionStorage.setItem("planet-greeted", "1");
        localStorage.setItem("planet-visits", String(seen + 1));
      } catch {}
      live.current.showQuip({ id: "planet-hello", ...(seen ? SCENE_LINES.planetAgain : SCENE_LINES.planetHello) });
    }

    return () => {
      cancelled = true;
      nearIO.disconnect();
      seenIO.disconnect();
      offZoom?.();
      ro?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      scene?.canvas.remove();
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (theme) sceneRef.current?.setTheme(theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (ready) sceneRef.current?.setSatellites(sats.items);
  }, [ready, sats.items]);

  useEffect(() => {
    if (ready) sceneRef.current?.setMine(sats.mine);
  }, [ready, sats.mine]);

  return (
    <section ref={sectionRef} aria-label="A planet with its moon, and the satellites visitors have launched" className="relative isolate">
      {/* The runway: extra scroll length while the stage stays pinned and the camera pulls back */}
      <div ref={runwayRef} className="relative h-[190svh] motion-reduce:h-auto">
      <div
        className="sticky top-0 h-[100svh] min-h-[520px] w-full overflow-hidden"
        style={{
          background: dark
            ? "radial-gradient(70% 60% at 50% 70%, #0e1730 0%, #070b16 55%, var(--bg) 100%)"
            : "radial-gradient(70% 60% at 50% 70%, #e6eefa 0%, color-mix(in oklab, var(--bg) 70%, #dfe7f3) 55%, var(--bg) 100%)",
        }}
      >
        <div ref={hostRef} className="absolute inset-0" />
        {failed && <FallbackPlanet />}
        {!ready && !failed && <div className="pointer-events-none absolute top-1/2 left-1/2 size-[42vmin] max-h-[300px] max-w-[300px] -translate-1/2 animate-pulse rounded-full bg-[radial-gradient(circle_at_35%_35%,#4fa3d9,#1b4a8a_70%)] opacity-30" />}

        {/* HUD: tiny mono notes in the corners */}
        <div className="pointer-events-none absolute top-20 left-4 font-mono text-[11px] leading-[1.6] text-ink-3 sm:top-24 sm:left-8 sm:text-[12px]">
          <p>{"// "}the bottom of the site</p>
          <p>
            <span className="text-ink-2 tabular-nums">{sats.total}</span> {sats.total === 1 ? "satellite" : "satellites"} in orbit
          </p>
        </div>
        <div className="absolute top-20 right-4 sm:top-24 sm:right-8">
          <ChangingRoom name={mikuro} />
        </div>
        <p className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 font-mono text-[11.5px] text-ink-3 sm:block">drag to spin</p>

        <LaunchPad launch={sats.launch} left={sats.left} />
      </div>
      </div>

      <div className="container-page grid items-end gap-6 pt-6 pb-10 text-[13.5px] text-ink-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="flex flex-col items-start gap-1">
          <Signature name={name.split(" ")[0] || name} />
          <p>
            © {year} {name}
            {footerNote ? (
              <>
                {" · "}
                <RevealWords text={footerNote} />
              </>
            ) : null}
          </p>
        </div>
        <div className="flex justify-start sm:justify-center">
          <VisitorCounter />
        </div>
        <button type="button" onClick={() => scrollToSection("hero")} className="justify-self-start font-mono text-[12.5px] transition hover:text-ink sm:justify-self-end">
          <span className="opacity-50">$</span> back to top ↑
        </button>
      </div>
    </section>
  );
}

/** Pick a craft and a beacon colour, then launch it onto a random orbit. */
/** Each visitor gets 4 launches; `left` is how many remain (null when unknown). */
function LaunchPad({ launch, left }: { launch: (kind: number, color: number) => Promise<LaunchResult>; left: number | null }) {
  const { showQuip } = useAssistant();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState(0);
  const [color, setColor] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const openerRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) firstRef.current?.focus();
  }, [open]);

  const go = async () => {
    if (busy) return;
    setBusy(true);
    const r = await launch(kind, color);
    setBusy(false);
    const line =
      r === "shared" ? SOCIAL_LINES.satellite : r === "local" ? SOCIAL_LINES.satelliteLocal : r === "limit" ? SOCIAL_LINES.satelliteLimit : SOCIAL_LINES.satelliteBusy;
    showQuip({ id: `satellite-${Date.now()}`, ...line }, true);
    setStatus(
      r === "rate_limited"
        ? "The launch pad is cooling down. Try again in a few minutes."
        : r === "limit"
          ? "You've launched all 4 of your satellites."
          : `${SAT_KINDS[kind].name} launched.`,
    );
    if (r === "shared" || r === "local") {
      setOpen(false);
      requestAnimationFrame(() => openerRef.current?.focus());
    }
  };

  return (
    <div className="absolute bottom-20 left-4 z-10 sm:bottom-24 sm:left-8">
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="pad"
            id="launch-pad"
            role="group"
            aria-label="Launch a satellite"
            initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="mb-2 w-[min(300px,calc(100vw-2rem))] rounded-2xl border border-line bg-bg-elevated/90 p-3 shadow-[var(--shadow-md)] backdrop-blur-md"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setOpen(false);
                openerRef.current?.focus();
              }
            }}
          >
            <p className="mb-2 font-mono text-[11px] text-ink-3">craft</p>
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Craft">
              {SAT_KINDS.map((k, i) => (
                <button
                  key={k.name}
                  ref={i === 0 ? firstRef : undefined}
                  type="button"
                  role="radio"
                  aria-checked={kind === i}
                  onClick={() => setKind(i)}
                  className={`rounded-xl border px-2.5 py-2 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-accent ${
                    kind === i ? "border-ink/30 bg-surface-2 text-ink" : "border-line text-ink-2 hover:bg-surface"
                  }`}
                >
                  <span className="block text-[13px] font-medium">{k.name}</span>
                  <span className="block text-[11.5px] leading-snug text-ink-3">{k.blurb}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 mb-2 font-mono text-[11px] text-ink-3">beacon</p>
            <div className="flex gap-2" role="radiogroup" aria-label="Beacon colour">
              {SAT_COLORS.map((c, i) => (
                <button
                  key={c.name}
                  type="button"
                  role="radio"
                  aria-checked={color === i}
                  aria-label={c.name}
                  onClick={() => setColor(i)}
                  className={`size-7 rounded-full outline-none ring-offset-2 ring-offset-[var(--bg-elevated)] transition focus-visible:ring-2 focus-visible:ring-accent ${
                    color === i ? "ring-2 ring-ink/50" : "ring-1 ring-line"
                  }`}
                  style={{ background: c.hex, boxShadow: `0 0 12px -2px ${c.hex}` }}
                />
              ))}
            </div>
            <button type="button" onClick={go} disabled={busy || left === 0} className="chrome-btn mt-3 w-full justify-center disabled:opacity-60">
              {busy ? "Counting down…" : left === 0 ? "All 4 launched" : "Launch"}
            </button>
            {left !== null && (
              <p className="mt-2 text-center font-mono text-[11px] text-ink-3">
                {left === 0 ? "your 4 satellites are in orbit for good" : `${left} of 4 launches left`}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        ref={openerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="launch-pad"
        className="inline-flex items-center gap-2 rounded-full border border-line bg-bg-elevated/80 px-3.5 py-2 font-mono text-[12px] text-ink-2 shadow-[var(--shadow-sm)] backdrop-blur-md transition outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
      >
        <SatGlyph />
        {open ? "close" : "launch a satellite"}
      </button>
      <span className="sr-only" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

function SatGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="9" width="6" height="6" rx="1" transform="rotate(45 12 12)" />
      <path d="M7.5 7.5 4 4M16.5 16.5 20 20M3 7l4-4M17 21l4-4" />
    </svg>
  );
}

/** A flat stand-in for the 3D planet (no WebGL). */
function FallbackPlanet() {
  return (
    <svg viewBox="0 0 400 400" className="absolute top-1/2 left-1/2 size-[min(70vmin,420px)] -translate-1/2" aria-hidden>
      <defs>
        <radialGradient id="fp-sea" cx="35%" cy="35%">
          <stop offset="0" stopColor="#4fa3d9" />
          <stop offset="1" stopColor="#1b4a8a" />
        </radialGradient>
      </defs>
      <ellipse cx="200" cy="200" rx="185" ry="50" fill="none" stroke="currentColor" strokeOpacity="0.15" transform="rotate(-12 200 200)" />
      <circle cx="200" cy="200" r="110" fill="url(#fp-sea)" />
      <path d="M150 140c20-20 60-15 70 5s-10 40-35 45-50-30-35-50Zm70 80c25-5 45 15 35 35s-40 20-50 5 0-37 15-40Z" fill="#6aa85a" />
      <circle cx="372" cy="170" r="20" fill="#d9d6cf" />
    </svg>
  );
}

/**
 * Words that fade up one by one, out of a soft blur, when they scroll in.
 * After the footer quote reveal in Aditya Ojha's portfolio (MIT).
 */
function RevealWords({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <span>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <motion.span
            key={`${w}-${i}`}
            className="inline-block"
            initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: true, amount: 1 }}
            transition={{ duration: 0.6, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </motion.span>
        ))}
      </span>
    </span>
  );
}
