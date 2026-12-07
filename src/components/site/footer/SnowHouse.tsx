"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SCENE_LINES } from "@/lib/assistant/scenes";
import { scrollToSection, scrollToY } from "@/lib/scroll";
import { useAssistant, type StageDirection } from "../../momo/AssistantProvider";
import { useTheme } from "../ThemeToggle";
import { Campfire } from "./Campfire";
import { ChangingRoom } from "./ChangingRoom";
import { playKnock } from "./knock";
import { Signature } from "./Signature";
import { SnowGuestbook } from "./SnowGuestbook";
import { VisitorCounter } from "./VisitorCounter";
import type { SceneSpots, SnowScene } from "./SnowScene";
import { applyOverride, fallbackWeather, weatherJoke, weatherReadout, type Weather } from "./weather";

/**
 * The footer: Mikuro's igloo on a snow field, under New Delhi's live weather.
 * When you reach it, Mikuro pads through the snow, crawls inside and falls
 * asleep. Knock on the ice door and she bursts out, furious, and hauls you
 * back to the top.
 */

type Phase = "outside" | "entering" | "asleep" | "knocking" | "angry" | "carrying";

const ANCHORS = ["path", "door", "inside", "out"] as const;

export function SnowHouse({ name, footerNote }: { name: string; footerNote: string }) {
  const a = useAssistant();
  const theme = useTheme();
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SnowScene | null>(null);
  const anchorRefs = useRef<Partial<Record<(typeof ANCHORS)[number], HTMLDivElement | null>>>({});
  const doorRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhaseState] = useState<Phase>("outside");
  const phaseRef = useRef<Phase>("outside");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [knocks, setKnocks] = useState(0);
  const [shout, setShout] = useState<string | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);
  const assembledRef = useRef<HTMLSpanElement>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const visits = useRef(0);
  const inView = useRef(false);
  const live = useRef(a);
  useEffect(() => {
    live.current = a;
  });

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const later = (ms: number, fn: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  };
  const direct = (s: StageDirection | null) => live.current.setStage(s);
  const say = (id: string, line: (typeof SCENE_LINES)[keyof typeof SCENE_LINES]) => live.current.showQuip({ id, ...line }, true);

  /** Scrolled away before knocking: she wakes and comes back out. */
  const leave = () => {
    const p = phaseRef.current;
    if (p !== "entering" && p !== "asleep") return;
    clearTimers();
    direct(null);
    sceneRef.current?.setDoor(false);
    sceneRef.current?.setSleeping(false);
    setPhase("outside");
  };

  // ------------------------------------------------------------------
  // The 3D scene: created when the footer gets close, paused off screen
  // ------------------------------------------------------------------
  useEffect(() => {
    const section = sectionRef.current;
    const host = hostRef.current;
    if (!section || !host) return;
    let scene: SnowScene | null = null;
    let cancelled = false;
    let ro: ResizeObserver | null = null;

    const place = (spots: SceneSpots) => {
      for (const id of ANCHORS) {
        const el = anchorRefs.current[id];
        const p = spots[id];
        if (!el) continue;
        el.style.transform = `translate3d(${(p.x - p.s / 2).toFixed(1)}px, ${(p.y - p.s / 2).toFixed(1)}px, 0)`;
        el.style.width = el.style.height = `${p.s.toFixed(1)}px`;
      }
      const d = doorRef.current;
      if (d) {
        const r = spots.doorRect;
        d.style.transform = `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0)`;
        d.style.width = `${r.w.toFixed(1)}px`;
        d.style.height = `${r.h.toFixed(1)}px`;
      }
      const a = assembledRef.current;
      if (a) {
        const txt = String(Math.round(spots.assembled * 100)).padStart(3, "0");
        if (a.textContent !== txt) a.textContent = txt;
      }
    };

    // Scroll progress through the section drives the camera and the blocks
    const progress = () => {
      const r = section.getBoundingClientRect();
      return Math.min(1, Math.max(0, (innerHeight - r.top) / Math.max(1, Math.min(r.height, innerHeight))));
    };
    const onScroll = () => scene?.setScroll(progress());
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = host.getBoundingClientRect();
      scene?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };

    // New Delhi, right now (?weather=rain|fog|haze|heat|storm|clear to test)
    let weatherAsked = false;
    let weatherNow: Weather | null = null;
    const askWeather = () => {
      if (weatherAsked) return;
      weatherAsked = true;
      const override = new URLSearchParams(location.search).get("weather");
      fetch("/api/weather")
        .then((r) => (r.ok ? (r.json() as Promise<Weather>) : fallbackWeather()))
        .catch(() => fallbackWeather())
        .then((w) => {
          if (cancelled) return;
          const next = applyOverride(w, override);
          setWeather(next);
          weatherNow = next;
          scene?.setWeather(next);
        });
    };

    const create = () => {
      if (scene || cancelled) return;
      void import("./SnowScene")
        .then(({ SnowScene }) => {
          if (cancelled) return;
          try {
            scene = new SnowScene({
              dark: document.documentElement.dataset.theme === "dark",
              reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
              mobile: matchMedia("(pointer: coarse)").matches || innerWidth < 640,
            });
          } catch {
            setFailed(true);
            return;
          }
          Object.assign(scene.canvas.style, { width: "100%", height: "100%", display: "block" });
          host.appendChild(scene.canvas);
          scene.onFrame = place;
          if (weatherNow) scene.setWeather(weatherNow);
          scene.setScroll(progress());
          sceneRef.current = scene;
          const size = () => scene?.setSize(host.clientWidth, host.clientHeight);
          size();
          ro = new ResizeObserver(size);
          ro.observe(host);
          void scene.warm().then(() => {
            if (inView.current) sceneRef.current?.start();
          });
          setReady(true);
        })
        .catch(() => setFailed(true));
    };

    // Build ahead of time, so the scene is ready by the time you get there
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        askWeather();
        create();
      },
      { rootMargin: "900px 0px" },
    );
    near.observe(section);
    const seen = new IntersectionObserver(
      ([e]) => {
        const visible = Boolean(e?.isIntersecting);
        inView.current = visible && (e?.intersectionRatio ?? 0) >= 0.35;
        if (visible) sceneRef.current?.start();
        else sceneRef.current?.stop();
        if (!visible) leave();
      },
      { threshold: [0, 0.35, 0.6] },
    );
    seen.observe(section);
    const onVis = () => (document.hidden ? sceneRef.current?.stop() : inView.current && sceneRef.current?.start());
    document.addEventListener("visibilitychange", onVis);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    section.addEventListener("pointermove", onPointer);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      section.removeEventListener("pointermove", onPointer);
      cancelled = true;
      near.disconnect();
      seen.disconnect();
      ro?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      scene?.canvas.remove();
      scene?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once; reads live state through refs
  }, []);

  useEffect(() => {
    if (theme) sceneRef.current?.setTheme(theme === "dark");
  }, [theme]);

  // Unmounting mid-story: give Mikuro back to the rest of the site
  useEffect(
    () => () => {
      clearTimers();
      live.current.setStage(null);
    },
    [],
  );

  // ------------------------------------------------------------------
  // The story
  // ------------------------------------------------------------------
  const goInside = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    visits.current++;
    setKnocks(0);
    // Mikuro switched off: the house is simply asleep already
    if (!live.current.assistantVisible) {
      scene.setSleeping(true);
      setPhase("asleep");
      return;
    }
    setPhase("entering");
    scene.walkPaws();
    direct({ anchor: "house-path", face: "happy" });
    say("house-1", visits.current === 1 ? SCENE_LINES.houseCold : SCENE_LINES.houseAgain);
    later(1900, () => {
      scene.setDoor(true);
      direct({ anchor: "house-door", face: "yawning" });
      say("house-2", SCENE_LINES.houseNight);
    });
    later(4300, () => {
      direct({ anchor: "house-inside", face: "sleeping" });
      live.current.showQuip(null);
    });
    later(5200, () => {
      scene.setDoor(false);
      scene.setSleeping(true);
      setPhase("asleep");
    });
  }, []);

  // Wait until Mikuro is free (not chatting or mid-narration), then head in
  useEffect(() => {
    if (!ready || phase !== "outside") return;
    const id = setInterval(() => {
      const s = live.current;
      if (!inView.current || document.hidden) return;
      const free = !s.assistantVisible || (s.cinemaDone && !s.intro && !s.open && !s.narrating && !s.touring && !s.pending && !s.listening && !s.talking);
      if (free) goInside();
    }, 500);
    return () => clearInterval(id);
  }, [ready, phase, goInside]);

  const knock = () => {
    const scene = sceneRef.current;
    if (phaseRef.current !== "asleep" || !scene) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const withMikuro = live.current.assistantVisible;
    setPhase("knocking");
    setKnocks((k) => k + 1);
    if (!live.current.muted) playKnock(2);
    scene.knock();
    later(170, () => scene.knock());

    later(850, () => {
      scene.burst();
      scene.setSleeping(false);
      setPhase("angry");
      if (withMikuro) {
        direct({ anchor: "house-out", face: "angry" });
        say("house-3", SCENE_LINES.houseWho);
      } else {
        scene.setEyes(true);
        setShout(SCENE_LINES.houseWho.text);
      }
    });
    later(2500, () => {
      if (withMikuro) say("house-4", SCENE_LINES.houseTop);
      else setShout("Back to the top with you!");
    });
    later(4000, () => {
      setPhase("carrying");
      setShout(null);
      scene.setEyes(false);
      if (withMikuro) direct({ anchor: "house-carry", face: "angry" });
      if (reduce) scrollToSection("hero");
      else scrollToY(0, false, 2.4);
    });
    later(5200, () => scene.setDoor(false));
    if (!withMikuro) {
      later(6600, () => setPhase("outside"));
      return;
    }
    later(6700, () => {
      direct({ anchor: "house-carry", face: "smug" });
      say("house-5", SCENE_LINES.houseStay);
    });
    later(9400, () => {
      live.current.showQuip(null);
      direct(null);
      setPhase("outside");
    });
  };

  const sleepingNow = phase === "asleep";
  const mikuro = a.settings.name || "Mikuro";
  const dark = theme === "dark";
  const year = new Date().getFullYear();
  // The scene is lit for New Delhi's clock: after sunset it's blue hour (or night)
  const dim = dark || weather?.isDay === false;
  const hud = dim ? "text-white/80" : "text-[#20252d]/75";
  const hudSoft = dim ? "text-white/55" : "text-[#20252d]/50";

  const hint =
    phase === "asleep"
      ? "She's asleep. Knock on the ice door →"
      : phase === "knocking"
        ? "…"
        : phase === "angry" || phase === "carrying"
          ? "You've done it now."
          : "Scroll down to discover.";

  return (
    <section ref={sectionRef} aria-label={`${mikuro}'s igloo in the snow`} className="relative isolate overflow-hidden">
      <div
        className="relative h-[72vh] min-h-[480px] w-full sm:h-[min(90vh,840px)] sm:min-h-[540px]"
        style={{
          background: dark
            ? "linear-gradient(180deg, var(--bg) 0%, #070b16 30%, #151c32 70%, #1a2238 100%)"
            : "linear-gradient(180deg, var(--bg) 0%, #c9ced6 30%, #dfe2e7 60%, #e9edf2 100%)",
        }}
      >
        <div ref={hostRef} className="absolute inset-0" aria-hidden />
        {failed && <FallbackIgloo dark={dark} />}

        {/* The page fades into the sky, and the snow back into the page */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[var(--bg)] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[var(--bg)]" />

        {/* HUD: tiny mono notes in the corners */}
        <div className={`pointer-events-none absolute top-24 left-4 font-mono text-[11px] leading-[1.6] sm:top-28 sm:left-8 sm:text-[12px] ${hud}`}>
          <p>{"// "}{mikuro}&apos;s igloo</p>
          <p className={hudSoft}>
            ice blocks · <span ref={assembledRef}>000</span>% assembled
          </p>
        </div>
        <div className={`pointer-events-none absolute top-24 right-4 max-w-[58vw] text-right font-mono text-[11px] leading-[1.6] sm:top-28 sm:right-8 sm:max-w-none sm:text-[12px] ${hud}`}>
          <p>{"////// "}{weather ? weatherReadout(weather) : "New Delhi · reading the sky…"}</p>
          {weather && <p className={`hidden sm:block ${hudSoft}`}>{weatherJoke(weather)}</p>}
        </div>
        <div className={`absolute bottom-24 left-4 font-mono text-[11px] leading-[1.7] sm:bottom-28 sm:left-8 sm:text-[12px] ${hud}`}>
          <p aria-hidden className="max-w-[16ch] sm:max-w-none">{hint}</p>
          <button type="button" onClick={a.toggleMute} className={`mt-1 inline-flex items-center gap-1.5 transition hover:opacity-100 ${hudSoft}`}>
            <span aria-hidden>{a.muted ? "◁×" : "◁)"}</span> Sound: {a.muted ? "Off" : "On"}
          </button>
        </div>

        <ChangingRoom name={mikuro} dim={dim} />
        <Campfire muted={a.muted} className="absolute bottom-[6.5rem] left-[20%] z-10 hidden sm:flex" />

        {/* Where Mikuro walks to: positioned every frame from the 3D scene */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {ANCHORS.map((id) => (
            <div
              key={id}
              ref={(el) => {
                anchorRefs.current[id] = el;
              }}
              data-momo-anchor={`house-${id}`}
              data-momo-opacity={id === "inside" ? "0" : undefined}
              className={`absolute top-0 left-0 ${failed ? FALLBACK_SPOTS[id] : ""}`}
            />
          ))}
        </div>

        {/* The ice door is a real button: click, tap or press Enter to knock */}
        <button
          ref={doorRef}
          type="button"
          onClick={knock}
          disabled={!sleepingNow}
          aria-label={sleepingNow ? `Knock on ${mikuro}'s ice door (she will take you back to the top)` : `${mikuro}'s ice door`}
          className={`absolute top-0 left-0 rounded-t-full outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            sleepingNow ? "cursor-pointer" : "cursor-default"
          } ${failed ? "!top-[56%] !left-[55%] !h-[16%] !w-[9%] !transform-none" : ""}`}
        >
          <AnimatePresence>
            {sleepingNow && (
              <motion.span
                key="hint"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ delay: 0.9, duration: 0.4 }}
                className="pointer-events-none absolute bottom-full left-1/2 mb-1 flex -translate-x-1/2 flex-col items-center"
              >
                <span className="rounded-full border border-white/25 bg-black/45 px-2.5 py-1 font-mono text-[11px] whitespace-nowrap text-white backdrop-blur-sm">
                  knock knock?
                </span>
                <span className="h-7 w-px bg-white/60" />
                <span className="size-1.5 rounded-full bg-white/80" />
              </motion.span>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {phase === "knocking" && (
              <motion.span
                key={`knock-${knocks}`}
                initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
                animate={{ opacity: 1, scale: 1, rotate: -4 }}
                exit={{ opacity: 0, scale: 1.2 }}
                transition={{ type: "spring", stiffness: 600, damping: 18 }}
                className="pointer-events-none absolute top-[10%] left-full ml-2 font-mono text-[15px] font-bold whitespace-nowrap text-white"
                style={{ textShadow: "0 0 10px #ff9a4f, 0 0 22px #ff6a2a, 0 1px 2px rgba(0,0,0,.5)" }}
              >
                knock knock!
              </motion.span>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {shout && (
              <motion.span
                key={shout}
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className="mikuro-bubble pointer-events-none absolute bottom-full left-1/2 mb-3 -translate-x-1/2 whitespace-nowrap"
              >
                {shout}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <SnowGuestbook sceneRef={sceneRef} ready={ready} dim={dim} />
      </div>

      {/* Carried back to the top: Mikuro holds this spot while the page scrolls */}
      <div
        data-momo-anchor="house-carry"
        aria-hidden
        className="pointer-events-none fixed top-[84px] left-1/2 size-[150px] -translate-x-1/2"
      />

      <p className="sr-only" aria-live="polite">
        {phase === "asleep" ? `${mikuro} is asleep inside her igloo. Knock on the ice door to wake her.` : ""}
        {phase === "angry" ? `${mikuro} is not happy about being woken up.` : ""}
      </p>

      <div className="container-page grid items-end gap-6 pb-10 text-[13.5px] text-ink-3 sm:grid-cols-[1fr_auto_1fr]">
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
            {i < words.length - 1 ? "\u00a0" : ""}
          </motion.span>
        ))}
      </span>
    </span>
  );
}

/** Rough spots for Mikuro over the flat illustration, when WebGL is unavailable. */
const FALLBACK_SPOTS: Record<(typeof ANCHORS)[number], string> = {
  path: "!top-[54%] !left-[30%] !size-[110px] !transform-none",
  door: "!top-[54%] !left-[52%] !size-[100px] !transform-none",
  inside: "!top-[60%] !left-[57%] !size-[40px] !transform-none",
  out: "!top-[50%] !left-[54%] !size-[150px] !transform-none",
};

/** A flat stand-in for the 3D scene (no WebGL): an igloo on a snow field. */
function FallbackIgloo({ dark }: { dark: boolean }) {
  const snow = dark ? "#aab6d4" : "#eef1f5";
  const ice = dark ? "#b9c5e3" : "#f4f7fb";
  const line = dark ? "#7d8bb3" : "#c3cad6";
  return (
    <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <path d="M0 330 L140 250 L260 300 L420 210 L560 290 L700 230 L860 300 L1000 260 L1000 600 L0 600Z" fill={dark ? "#2a3352" : "#d3d8df"} />
      <rect x="0" y="420" width="1000" height="180" fill={snow} />
      <ellipse cx="500" cy="425" rx="640" ry="44" fill={snow} />
      <path d="M330 430 A170 180 0 0 1 670 430Z" fill={ice} stroke={line} strokeWidth="3" />
      {[400, 370, 340, 310, 280].map((y, i) => (
        <line key={y} x1={330 + i * 14} y1={y} x2={670 - i * 14} y2={y} stroke={line} strokeWidth="2" />
      ))}
      <path d="M540 430 L540 360 A60 60 0 0 1 660 360 L660 430Z" fill={ice} stroke={line} strokeWidth="3" />
      <path d="M560 430 L560 368 A40 40 0 0 1 640 368 L640 430Z" fill="#ff9a4f" />
    </svg>
  );
}
