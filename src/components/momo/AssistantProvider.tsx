"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { pickQuip, type MikuroAct, type MikuroEvent, type MikuroState, type Quip } from "@/lib/assistant/mikuro";
import { SECTIONS, type Mood, type SectionId } from "@/lib/assistant/protocol";
import { buildLines, type MomoLineSpec } from "@/lib/assistant/tour";
import { scrollToSection } from "@/lib/scroll";
import { useMusic } from "../music/controller";
import type { AssistantSettings, PortfolioContent } from "@/lib/types";
import { SCENE_LINES } from "@/lib/assistant/scenes";
import { setLineProgress } from "./lineProgress";
import type { Expression } from "./three/MomoRenderer";
import { VoiceEngine, type VoiceStatus } from "./voice";

export type { Expression };

export const MOOD_TO_EXPRESSION: Record<Mood, Expression> = {
  happy: "happy",
  excited: "excited",
  curious: "curious",
  gentle: "talking",
  playful: "happy",
  thinking: "thinking",
  confused: "confused",
  surprised: "surprised",
};

const SLEEP_AFTER_MS = 45_000;
const INTRO_MS = 1500;

export type LineState = { index: number; progress: number; done: boolean };

type Ctx = {
  settings: AssistantSettings;
  ownerName: string;
  expression: Expression;
  talking: boolean;
  levelRef: { current: number };
  voiceStatus: VoiceStatus;
  voiceEngine: "elevenlabs" | "browser" | null;
  voiceError: string | null;
  muted: boolean;
  toggleMute: () => void;
  stopSpeaking: () => void;
  poke: () => void;
  react: (e: Expression, ms?: number) => void;
  // Narration
  lines: Record<SectionId, MomoLineSpec>;
  lineState: Record<string, LineState>;
  activeLine: SectionId | null;
  focusLine: (id: SectionId) => void;
  intro: boolean;
  introPlaying: boolean;
  skipIntro: () => void;
  needsSound: boolean;
  enableSound: () => void;
  touring: boolean;
  startTour: () => void;
  stopTour: () => void;
  /** Where Mikuro should be: an anchor id. */
  anchor: string;
  /** High-level character state (idle, coffee, sleeping…). */
  state: MikuroState;
  act: MikuroAct | null;
  setAct: (a: MikuroAct | null) => void;
  quip: Quip | null;
  showQuip: (q: Quip | null, force?: boolean) => boolean;
  /** Music is playing: Mikuro stays silent and talks in text only. */
  musicOn: boolean;
  /** True while Mikuro is mid-narration and shouldn't be interrupted. */
  narrating: boolean;
  /** Temporary gaze override, used when Mikuro gets distracted. */
  lookRef: { current: { x: number; y: number; until: number } };
  notice: (e: MikuroEvent) => void;
  noticeRef: { current: ((e: MikuroEvent) => void) | null };
  voiceAvailable: boolean;
  cinemaDone: boolean;
  finishCinema: () => void;
  /** The terminal intro is showing: Mikuro waits, asleep, at the centre of the screen. */
  beginWake: () => void;
  /** Called from the Enter key / tap: lets the browser play Mikuro's voice straight away. */
  wakeGesture: () => void;
  /** Runs the wake-up (sleep → yawn → pop → happy), then hands over to the normal intro. */
  wakeUp: () => void;
  /** Bumps when Mikuro pops awake, so the 3D cat can bounce. */
  wakeKey: number;
  /** Whether Mikuro is shown on the site at all. */
  assistantVisible: boolean;
};

const AssistantContext = createContext<Ctx | null>(null);

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used inside <AssistantProvider>");
  return ctx;
}

const readStore = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeStore = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage blocked — fine */
  }
};
const wordsOf = (t: string) => t.split(/\s+/).filter(Boolean).length;

export function AssistantProvider({ content, children }: { content: PortfolioContent; children: ReactNode }) {
  const settings = content.assistant;
  const ownerName = content.profile.name;
  const lines = useMemo(() => buildLines(content), [content]);
  const narrationEnabled = settings.tour_enabled !== false && content.site.show_assistant;

  const [baseExpression, setBaseExpression] = useState<Expression>("idle");
  const [flash, setFlash] = useState<Expression | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [voiceEngine, setVoiceEngine] = useState<"elevenlabs" | "browser" | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => !settings.voice_enabled || readStore("momo-muted") === "1");
  const [sleeping, setSleeping] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  // Narration state
  const [intro, setIntro] = useState(narrationEnabled);
  const [activeLine, setActiveLine] = useState<SectionId | null>(narrationEnabled ? "hero" : null);
  const [lineState, setLineState] = useState<Record<string, LineState>>({});
  const [silentTalk, setSilentTalk] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [touring, setTouring] = useState(false);
  const [act, setActState] = useState<MikuroAct | null>(null);
  const [quip, setQuip] = useState<Quip | null>(null);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [cinemaDone, setCinemaDone] = useState(false);

  const voice = useMemo(() => new VoiceEngine(settings), [settings]);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const moodTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const narr = useRef<{ id: SectionId | null; raf: number; timer: ReturnType<typeof setTimeout> | undefined; token: number }>({
    id: null,
    raf: 0,
    timer: undefined,
    token: 0,
  });
  const quipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const silentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clips = useRef<Record<string, string>>({});
  const lookRef = useRef({ x: 0, y: 0, until: 0 });
  const noticeRef = useRef<((e: MikuroEvent) => void) | null>(null);
  const remoteVoice = useRef(false);
  // The music player owns the sound while it plays; Mikuro switches to text only
  const musicOn = useMusic((s) => s.playing);
  const live = useRef({ muted, audioUnlocked, activeLine, touring, lineState, act, music: musicOn });
  useEffect(() => {
    live.current = { muted, audioUnlocked, activeLine, touring, lineState, act, music: musicOn };
  }, [muted, audioUnlocked, activeLine, touring, lineState, act, musicOn]);

  const setAct = useCallback((a: MikuroAct | null) => {
    live.current.act = a;
    setActState(a);
  }, []);
  const notice = useCallback((e: MikuroEvent) => noticeRef.current?.(e), []);
  // Terminal wake-up: Mikuro sleeps at the screen's centre until woken
  const [waking, setWaking] = useState(false);
  const [wakeStage, setWakeStage] = useState<null | "sleep" | "yawn" | "pop" | "happy">(null);
  const [wakeKey, setWakeKey] = useState(0);
  const [woke, setWoke] = useState(false);
  const wakeRunning = useRef(false);
  const wakeTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => wakeTimers.current.forEach(clearTimeout), []);
  const finishCinema = useCallback(() => {
    setWaking(false);
    setCinemaDone(true);
  }, []);
  const beginWake = useCallback(() => setWaking(true), []);

  const react = useCallback((e: Expression, ms = 1400) => {
    clearTimeout(flashTimer.current);
    setFlash(e);
    flashTimer.current = setTimeout(() => setFlash(null), ms);
  }, []);

  useEffect(() => {
    const off = voice.on((status, info) => {
      setVoiceStatus(status);
      if (info?.engine) setVoiceEngine(info.engine);
      setVoiceError(status === "error" ? (info?.error ?? "Voice unavailable") : null);
      if ((status === "idle" || status === "error") && !narr.current.id) {
        clearTimeout(moodTimer.current);
        moodTimer.current = setTimeout(() => setBaseExpression("idle"), 1600);
      }
    });
    return () => {
      off();
      voice.stop();
    };
  }, [voice]);

  // Find out once whether the real voice exists, and load any pre-generated lines
  useEffect(() => {
    if (!settings.voice_enabled) return;
    let cancelled = false;
    void (async () => {
      // Every line Mikuro says is pre-recorded (npm run voice:bake), keyed by
      // its text. Nothing is generated while people browse: no credits spent.
      const manifest = (await fetch("/voice/manifest.json")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)) as { clips?: Record<string, string> } | null;
      if (cancelled) return;
      clips.current = manifest?.clips ?? {};
      remoteVoice.current = false;
      setVoiceAvailable(Object.keys(clips.current).length > 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [voice, settings.voice_enabled]);

  // Browsers only allow sound after the visitor interacts with the page
  useEffect(() => {
    const unlock = () => {
      voice.unlock();
      setAudioUnlocked(true);
    };
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, unlock, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, unlock));
  }, [voice]);

  // ---------------------------------------------------------------------
  // Narration: a karaoke line per section
  // ---------------------------------------------------------------------
  const setLine = useCallback((id: string, patch: Partial<LineState>) => {
    if (patch.progress !== undefined) setLineProgress(id, patch.progress);
    setLineState((st) => ({ ...st, [id]: { ...(st[id] ?? { index: 0, progress: 0, done: false }), ...patch } }));
  }, []);

  const stopNarration = useCallback(
    (finish: boolean) => {
      const n = narr.current;
      n.token++;
      cancelAnimationFrame(n.raf);
      clearTimeout(n.timer);
      if (n.id && finish) setLine(n.id, { progress: 1 });
      n.id = null;
      setNarrating(false);
      setSilentTalk(false);
      voice.stop();
    },
    [voice, setLine],
  );

  const advanceTour = useCallback((from: SectionId) => {
    const next = SECTIONS[SECTIONS.indexOf(from) + 1];
    if (!next) {
      setTouring(false);
      return;
    }
    scrollToSection(next);
  }, []);

  const playLine = useCallback(
    function play(id: SectionId, index: number) {
      const spec = lines[id];
      const text = spec?.texts[index];
      if (!text) return;
      stopNarration(false);
      const n = narr.current;
      const token = ++n.token;
      n.id = id;
      setNarrating(true);
      setLine(id, { index, progress: 0, done: false });
      setBaseExpression(MOOD_TO_EXPRESSION[spec.mood]);

      const { muted: m, audioUnlocked: u, music: musicPlaying } = live.current;
      const withVoice = settings.voice_enabled && !m && !musicPlaying && u && Boolean(clips.current[text]);
      const est = Math.max(1800, wordsOf(text) * (withVoice ? 360 : 300));
      let start = 0;

      const finish = () => {
        if (token !== n.token) return;
        cancelAnimationFrame(n.raf);
        clearTimeout(n.timer);
        setLine(id, { progress: 1 });
        setSilentTalk(false);
        const more = index + 1 < spec.texts.length;
        n.timer = setTimeout(
          () => {
            if (token !== n.token) return;
            if (more) play(id, index + 1);
            else {
              n.id = null;
              setNarrating(false);
              setLine(id, { done: true });
              setBaseExpression("idle");
              if (live.current.touring) setTimeout(() => advanceTour(id), 400);
            }
          },
          more ? (id === "hero" ? 3200 : 1800) : 900,
        );
      };

      const tick = (now: number) => {
        if (token !== n.token) return;
        if (!start) start = now;
        const p = Math.min(withVoice ? 0.97 : 1, (now - start) / est);
        setLineProgress(id, p); // straight to the DOM: no React render per frame
        if (p < 1) n.raf = requestAnimationFrame(tick);
        else finish();
      };

      if (withVoice) {
        // Words darken while she speaks; the line finishes when the audio ends
        const off = voice.on((status) => {
          if (token !== n.token) return off();
          if (status === "speaking" && !start) n.raf = requestAnimationFrame(tick);
          if (status === "idle" && start) {
            off();
            finish();
          }
          if (status === "error") {
            off();
            setSilentTalk(true);
            n.raf = requestAnimationFrame(tick); // fall back to timed karaoke
          }
        });
        void voice.playClip(clips.current[text]);
        // Safety net if the speech engine never reports back
        n.timer = setTimeout(() => token === n.token && finish(), est * 1.8 + 4000);
      } else {
        setSilentTalk(true);
        n.raf = requestAnimationFrame(tick);
      }
    },
    [lines, settings.voice_enabled, voice, setLine, stopNarration, advanceTour],
  );

  const focusLine = useCallback((id: SectionId) => setActiveLine(id), []);

  // React to the focused line changing
  useEffect(() => {
    if (!narrationEnabled || !cinemaDone || intro || !activeLine) return;
    const st = live.current.lineState[activeLine];
    if (narr.current.id && narr.current.id !== activeLine) stopNarration(true);
    if (st?.done || narr.current.id === activeLine) return;
    playLine(activeLine, st?.index ?? 0);
  }, [activeLine, cinemaDone, intro, narrationEnabled, playLine, stopNarration]);

  // Intro: Momo appears big, then shrinks into place beside the hero text
  useEffect(() => {
    if (!intro || !cinemaDone) return;
    const t = setTimeout(() => setIntro(false), INTRO_MS);
    return () => clearTimeout(t);
  }, [intro, cinemaDone]);

  const skipIntro = useCallback(() => {
    setIntro(false);
    stopNarration(false);
    setLine("hero", { index: lines.hero.texts.length - 1, progress: 1, done: true });
    setBaseExpression("happy");
  }, [lines.hero.texts.length, setLine, stopNarration]);

  const enableSound = useCallback(() => {
    voice.unlock();
    setAudioUnlocked(true);
    live.current.audioUnlocked = true;
    setMuted(false);
    live.current.muted = false;
    writeStore("momo-muted", "0");
    const id = live.current.activeLine;
    if (id) playLine(id, live.current.lineState[id]?.index ?? 0); // replay the current line, now with sound
  }, [voice, playLine]);

  const startTour = useCallback(() => {
    stopNarration(false);
    setLineState({});
    setTouring(true);
    setActiveLine(null);
    scrollToSection("hero");
    setTimeout(() => setActiveLine("hero"), 900);
  }, [stopNarration]);

  const stopTour = useCallback(() => setTouring(false), []);

  // Visitor scrolling on their own ends the hands-free tour
  useEffect(() => {
    if (!touring) return;
    let armed = false;
    const arm = setTimeout(() => (armed = true), 1200);
    const onUser = () => armed && setTouring(false);
    window.addEventListener("wheel", onUser, { passive: true });
    window.addEventListener("touchmove", onUser, { passive: true });
    return () => {
      clearTimeout(arm);
      window.removeEventListener("wheel", onUser);
      window.removeEventListener("touchmove", onUser);
    };
  }, [touring]);

  // ---------------------------------------------------------------------
  // Sleep when idle
  // ---------------------------------------------------------------------
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setSleeping(true), SLEEP_AFTER_MS);
    };
    const wake = () => {
      setSleeping((was) => {
        if (was) react("surprised", 1100);
        return false;
      });
      arm();
    };
    const events = ["pointerdown", "keydown", "scroll", "pointermove"] as const;
    events.forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
    arm();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, wake));
    };
  }, [react]);

  // ---------------------------------------------------------------------
  // Quips
  // ---------------------------------------------------------------------
  /** A short in-character remark. Voiced only from pre-generated clips: never spends credits. */
  const showQuip = useCallback(
    (q: Quip | null, force = false) => {
      clearTimeout(quipTimer.current);
      clearTimeout(silentTimer.current);
      if (!q) {
        setQuip(null);
        return false;
      }
      if (!force && narr.current.id) return false;
      const words = wordsOf(q.text);
      const ms = Math.max(2800, words * 420);
      setQuip(q);
      quipTimer.current = setTimeout(() => setQuip(null), ms);
      const clip = clips.current[q.text];
      if (clip && !live.current.muted && !live.current.music && live.current.audioUnlocked) {
        void voice.playClip(clip);
      } else {
        setSilentTalk(true);
        silentTimer.current = setTimeout(() => setSilentTalk(false), Math.min(ms - 500, words * 300));
      }
      return true;
    },
    [voice],
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      writeStore("momo-muted", next ? "1" : "0");
      live.current.muted = next;
      if (next) voice.stop();
      return next;
    });
  }, [voice]);

  // Music starts: Mikuro stops mid-sentence (the line finishes as text) and,
  // if it isn't busy, says something about it, silently. When the music
  // stops, the next thing Mikuro says is voiced again.
  useEffect(() => {
    if (!musicOn) return;
    live.current.music = true;
    voice.stop();
    if (!narr.current.id) showQuip(pickQuip("musicStart"));
  }, [musicOn, voice, showQuip]);

  const wakeGesture = useCallback(() => {
    voice.unlock();
    setAudioUnlocked(true);
    live.current.audioUnlocked = true;
  }, [voice]);

  const wakeUp = useCallback(() => {
    if (wakeRunning.current) return; // the intro may ask twice (reveal + end); once is enough
    wakeRunning.current = true;
    wakeTimers.current.forEach(clearTimeout);
    setWaking(true);
    setWakeStage("sleep");
    const at = (ms: number, fn: () => void) => wakeTimers.current.push(setTimeout(fn, ms));
    at(550, () => {
      setWakeStage("yawn");
      showQuip({ id: "wake-1", ...SCENE_LINES.wakeYawn }, true);
    });
    at(1850, () => {
      setWakeStage("pop");
      setWakeKey((k) => k + 1);
      showQuip(null);
    });
    at(2250, () => {
      setWakeStage("happy");
      showQuip({ id: "wake-2", ...SCENE_LINES.wakeUp }, true);
    });
    at(3400, () => {
      showQuip(null);
      setWakeStage(null);
      setWoke(true);
      wakeRunning.current = false;
      finishCinema(); // the usual intro + narration take it from here
    });
  }, [showQuip, finishCinema]);

  const stopSpeaking = useCallback(() => voice.stop(), [voice]);
  const poke = useCallback(() => react(Math.random() < 0.5 ? "happy" : "surprised", 1200), [react]);

  const talking = voiceStatus === "speaking" || silentTalk;
  const WAKE_FACE = { sleep: "sleeping", yawn: "yawning", pop: "surprised", happy: "happy" } as const;
  let expression: Expression = flash ?? baseExpression;
  if (wakeStage) expression = WAKE_FACE[wakeStage];
  else if (waking) expression = "sleeping";
  else if (intro) expression = woke ? "happy" : "surprised";
  else if (act && act !== "lookaround" && !flash && !(talking && act !== "coffee")) expression = act;
  else if (sleeping && !talking && !flash && !narrating) expression = "sleeping";

  let state: MikuroState = "idle";
  if (act === "coffee") state = "coffee";
  else if (talking) state = "speaking";
  else if (expression === "sleeping") state = "sleeping";
  else if (expression === "surprised") state = "surprised";
  else if (expression === "curious" || expression === "confused") state = "curious";
  else if (expression === "thinking") state = "thinking";
  else if (expression === "happy" || expression === "excited" || expression === "smug") state = "happy";

  const introPlaying = narrationEnabled && cinemaDone && (intro || (activeLine === "hero" && !lineState.hero?.done));
  const anchor = waking ? "wake" : intro ? "intro" : activeLine ? `line-${activeLine}` : "dock";

  const value: Ctx = {
    settings,
    ownerName,
    expression,
    talking,
    levelRef: voice.levelRef,
    voiceStatus,
    voiceEngine,
    voiceError,
    muted,
    toggleMute,
    stopSpeaking,
    poke,
    react,
    lines,
    lineState,
    activeLine,
    focusLine,
    intro,
    introPlaying,
    skipIntro,
    needsSound: settings.voice_enabled && voiceAvailable && !musicOn && (!audioUnlocked || muted),
    enableSound,
    touring,
    startTour,
    stopTour,
    anchor,
    state,
    act,
    setAct,
    quip,
    showQuip,
    musicOn,
    narrating,
    lookRef,
    notice,
    noticeRef,
    voiceAvailable,
    cinemaDone,
    finishCinema,
    beginWake,
    wakeGesture,
    wakeUp,
    wakeKey,
    assistantVisible: content.site.show_assistant,
  };

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
