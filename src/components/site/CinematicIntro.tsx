"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAssistant } from "../momo/AssistantProvider";
import { INTRO_KEY, REPLAY_EVENT } from "./introControl";

/** How long the dark cover takes to fade off the site once Mikuro is woken. */
const REVEAL_MS = 650;

/** A soft chime as Mikuro wakes (only inside the Enter / tap gesture). */
function shimmer() {
  try {
    const ctx = new AudioContext();
    if (ctx.state !== "running") {
      void ctx.close();
      return;
    }
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(0.045, now + 0.5);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
    out.connect(ctx.destination);
    [392, 587.33, 1174.66, 1567.98].forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(freq * 0.985, now);
      o.frequency.exponentialRampToValueAtTime(freq, now + 1);
      const g = ctx.createGain();
      g.gain.value = 1 / (i + 1.5);
      o.connect(g).connect(out);
      o.start(now + i * 0.09);
      o.stop(now + 2.4);
    });
    setTimeout(() => void ctx.close(), 2700);
  } catch {
    /* no audio: the visuals carry it */
  }
}

type Stage = "terminal" | "reveal";

/**
 * First visit: a terminal waits at `wake mikuro`. Enter (or a tap) dissolves
 * it, the dark cover fades off the site and Mikuro, who was asleep behind it,
 * wakes up in the middle of the screen; the site's usual intro and narration
 * carry on. Without the assistant there is no intro at all.
 */
export function CinematicIntro() {
  const { finishCinema, beginWake, wakeGesture, wakeUp, assistantVisible, ownerName, settings, muted, musicOn } = useAssistant();
  const [run, setRun] = useState(0); // 0 = not playing
  const [stage, setStage] = useState<Stage>("terminal");
  const rootRef = useRef<HTMLDivElement>(null);
  /** Mikuro was woken from the terminal (so she wakes up on screen at the end). */
  const woke = useRef(false);
  const useTerminal = assistantVisible;

  const end = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* storage blocked: it may simply play again */
    }
    document.documentElement.removeAttribute("data-intro");
    setRun(0);
    if (woke.current) wakeUp(); // harmless if the reveal already started it
    else finishCinema();
    woke.current = false;
  }, [finishCinema, wakeUp]);

  // Decide on load: play once per session, never for reduced motion
  useEffect(() => {
    if (useTerminal && document.documentElement.hasAttribute("data-intro")) {
      const t = setTimeout(() => {
        setStage("terminal");
        setRun(1);
      }, 0);
      return () => clearTimeout(t);
    }
    document.documentElement.removeAttribute("data-intro");
    finishCinema();
  }, [finishCinema, useTerminal]);

  useEffect(() => {
    const onReplay = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || !useTerminal) return;
      woke.current = false;
      setStage("terminal");
      setRun((n) => n + 1);
    };
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, [useTerminal]);

  // While the terminal shows, Mikuro waits asleep in the middle of the screen
  useEffect(() => {
    if (!run || stage !== "terminal") return;
    beginWake();
    document.documentElement.removeAttribute("data-intro"); // the terminal covers the page itself
  }, [run, stage, beginWake]);

  /** Enter pressed: runs inside the key/tap gesture, so audio is allowed. */
  const onEnter = useCallback(() => {
    woke.current = true;
    wakeGesture();
    if (!muted && !musicOn) shimmer();
  }, [wakeGesture, muted, musicOn]);
  const onWake = useCallback(() => setStage("reveal"), []);

  // The terminal is gone: Mikuro wakes while the cover fades off the site
  useEffect(() => {
    if (!run || stage !== "reveal") return;
    wakeUp();
    const root = rootRef.current;
    if (root) {
      root.style.transition = `opacity ${REVEAL_MS}ms cubic-bezier(0.23, 1, 0.32, 1)`;
      root.style.opacity = "0";
    }
    const t = setTimeout(end, REVEAL_MS);
    return () => clearTimeout(t);
  }, [run, stage, end, wakeUp]);

  useEffect(() => {
    if (!run) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, end]);

  return (
    <>
      {/* Where the sleeping 3D Mikuro waits while the terminal is up */}
      {useTerminal && (
        <div
          data-momo-anchor="wake"
          aria-hidden
          className="pointer-events-none fixed top-1/2 left-1/2 size-[64vmin] -translate-x-1/2 -translate-y-[54%]"
        />
      )}
      {run ? (
        // Keyed per run: a WebGL context can't be reused after being released
        <div
          key={run}
          ref={rootRef}
          className="fixed inset-0 z-[210]"
          style={{ background: "#050507" }}
          role="dialog"
          aria-label={`Wake ${settings.name}`}
        >
          <AnimatePresence>
            {stage === "terminal" && <Terminal key="terminal" owner={ownerName} name={settings.name} onEnter={onEnter} onWake={onWake} />}
          </AnimatePresence>
          <button
            type="button"
            onPointerDown={end}
            onClick={end}
            className="absolute right-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-10 rounded-full border border-white/20 bg-black/40 px-4 py-2 text-[13px] text-white/75 transition-colors hover:bg-white/12 hover:text-white"
          >
            Skip intro
          </button>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// The terminal
// ---------------------------------------------------------------------------

type Entry = { kind: "cmd" | "out"; text: string; tone?: "dim" | "accent" | "warn" | "ok" };

const TONE: Record<NonNullable<Entry["tone"]>, string> = {
  dim: "text-white/45",
  accent: "text-[#ff8fbf]",
  warn: "text-[#ffc25c]",
  ok: "text-[#5ee0b0]",
};

const noop = () => () => {};
const useHost = () => useSyncExternalStore(noop, () => window.location.host || "portfolio", () => "portfolio");
const useCoarsePointer = () => useSyncExternalStore(noop, () => matchMedia("(pointer: coarse)").matches, () => false);

function Terminal({ owner, name, onEnter, onWake }: { owner: string; name: string; onEnter: () => void; onWake: () => void }) {
  const host = useHost();
  const touch = useCoarsePointer();
  const first = (owner.split(" ")[0] || "portfolio").toLowerCase();
  const slug = name.toLowerCase();
  const script = useMemo<Entry[]>(
    () => [
      { kind: "cmd", text: `ssh guest@${host}` },
      { kind: "out", text: `Welcome to ${owner}'s portfolio.`, tone: "dim" },
      { kind: "cmd", text: "ls" },
      { kind: "out", text: "projects/  skills/  experience/  github/  about/  contact/" },
      { kind: "cmd", text: `systemctl status ${slug}` },
      { kind: "out", text: `● ${slug}.service — your guide around this site`, tone: "accent" },
      { kind: "out", text: "   Active: inactive (napping) since you arrived", tone: "warn" },
      { kind: "out", text: "   Dreams: mostly about clean commits", tone: "dim" },
    ],
    [host, owner, slug],
  );
  const command = `wake ${slug}`;
  const wakeLines = useMemo<Entry[]>(
    () => [
      { kind: "out", text: "[ ok ] stretching ··················· done", tone: "ok" },
      { kind: "out", text: "[ ok ] loading the tour ············· 6/6", tone: "ok" },
      { kind: "out", text: `[ ok ] ✦ ${name} is waking up`, tone: "ok" },
    ],
    [name],
  );

  const [pos, setPos] = useState({ i: 0, c: 0 }); // entries shown / characters typed of the current command
  const [phase, setPhase] = useState<"typing" | "ready" | "waking">("typing");
  const [shownWake, setShownWake] = useState(0);
  const total = script.length;

  // Type the session out like someone is at the keyboard
  useEffect(() => {
    if (phase !== "typing") return;
    const { i, c } = pos;
    let ms: number;
    let next: { i: number; c: number } | null;
    if (i < total) {
      const e = script[i];
      if (e.kind === "cmd" && c < e.text.length) {
        ms = c === 0 ? 160 : 14 + Math.random() * 22;
        next = { i, c: c + 1 };
      } else {
        ms = e.kind === "cmd" ? 150 : 55;
        next = { i: i + 1, c: 0 };
      }
    } else if (c < command.length) {
      ms = c === 0 ? 380 : 45 + Math.random() * 45;
      next = { i, c: c + 1 };
    } else {
      ms = 120;
      next = null;
    }
    const t = setTimeout(() => (next ? setPos(next) : setPhase("ready")), ms);
    return () => clearTimeout(t);
  }, [pos, phase, script, total, command]);

  const wake = useCallback(() => {
    if (phase === "waking") return;
    setPhase("waking");
    setPos({ i: total, c: command.length }); // Enter mid-typing just finishes the line
    onEnter();
  }, [phase, total, command, onEnter]);

  // The boot lines tick in, then the terminal dissolves and Mikuro wakes
  useEffect(() => {
    if (phase !== "waking") return;
    if (shownWake < wakeLines.length) {
      const t = setTimeout(() => setShownWake((n) => n + 1), 170);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onWake, 420);
    return () => clearTimeout(t);
  }, [phase, shownWake, wakeLines.length, onWake]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      // Enter on another button (e.g. Skip) belongs to that button
      if ((e.target as HTMLElement | null)?.closest?.("button:not([data-wake])")) return;
      e.preventDefault();
      wake();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wake]);

  const promptTag = (
    <span className="select-none">
      <span className="text-[#7ee0ff]">guest@{first}</span>
      <span className="text-white/40">:</span>
      <span className="text-[#a99cff]">~</span>
      <span className="text-white/40">$ </span>
    </span>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.55, filter: "blur(16px)", transition: { duration: 0.6, ease: [0.5, 0, 0.75, 0] } }}
      transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
      className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-4"
    >
      {/* soft glow behind the window */}
      <span aria-hidden className="terminal-glow" />
      <p className="sr-only">
        {touch ? `Tap the button to wake ${name}.` : `Press Enter to wake ${name}.`} Or use Skip intro.
      </p>

      <div aria-hidden className="terminal-window relative w-full max-w-[640px] overflow-hidden rounded-[18px]">
        <div className="flex h-10 items-center gap-2 border-b border-white/[0.07] px-4">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
          <span className="flex-1 pr-12 text-center font-mono text-[12px] text-white/40">guest@{first} — ~ — zsh</span>
        </div>
        <div className="min-h-[270px] px-5 py-4 font-mono text-[12.5px] leading-[1.8] text-white/85 sm:text-[13.5px]">
          {script.map((e, k) => {
            if (k > pos.i || (k === pos.i && (e.kind === "out" || pos.c === 0))) return null;
            const text = k === pos.i ? e.text.slice(0, pos.c) : e.text;
            return (
              <p key={k} className={`break-all whitespace-pre-wrap ${e.tone ? TONE[e.tone] : ""}`}>
                {e.kind === "cmd" && promptTag}
                {text}
              </p>
            );
          })}
          {pos.i >= total && (
            <p className="whitespace-pre-wrap">
              {promptTag}
              <span className="terminal-cmd">{command.slice(0, pos.c)}</span>
              {phase !== "waking" && <span className="terminal-cursor" />}
            </p>
          )}
          {wakeLines.slice(0, shownWake).map((e, k) => (
            <p key={`w${k}`} className={e.tone ? TONE[e.tone] : ""}>
              {e.text}
            </p>
          ))}
        </div>
      </div>

      <motion.button
        type="button"
        data-wake
        onClick={wake}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: phase === "waking" ? 0 : 1, y: 0 }}
        transition={{ delay: phase === "waking" ? 0 : 0.6, duration: 0.4 }}
        className="terminal-hint inline-flex items-center gap-2.5 rounded-full px-5 py-2.5 text-[14px] text-white/85"
      >
        {touch ? (
          <>Tap to wake {name}</>
        ) : (
          <>
            Press <kbd className="rounded-md border border-white/25 bg-white/10 px-2 py-0.5 font-mono text-[12.5px]">Enter ↵</kbd> to wake{" "}
            {name}
          </>
        )}
      </motion.button>
    </motion.div>
  );
}
