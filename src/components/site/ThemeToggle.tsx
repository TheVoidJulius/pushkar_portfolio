"use client";

import { Monitor, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";
export type ThemePreference = Theme | "system";

type ViewTransitionLike = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
let activeTransition: ViewTransitionLike | null = null;
/** Where the theme is heading while a transition is still applying it. */
let pendingTheme: Theme | null = null;

const DURATION = 720;
const STEPS = 24;

/** Shape of the flood at progress t (0..1): radius and how much its edge ripples. */
function floodAt(t: number, radius: number) {
  const grow = 1 - Math.pow(1 - t, 3); // fast out of the click, easing into the edges
  return { r: grow * radius * 1.12, wobble: Math.pow(1 - t, 1.2), phase: t * 5 };
}

/**
 * The molten blob's outline as a CSS polygon: a circle whose edge ripples.
 * The ripple fades to nothing as it grows, so it settles into a clean circle.
 */
function blob(cx: number, cy: number, r: number, wobble: number, phase: number, n = 96) {
  const pts: string[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const f =
      1 +
      wobble *
        (0.075 * Math.sin(3 * a + phase * 1.3) + 0.045 * Math.sin(5 * a - phase * 1.7 + 1.1) + 0.028 * Math.sin(8 * a + phase * 2.2 + 2.3));
    const rr = Math.max(0, r * f);
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)}px ${(cy + rr * Math.sin(a)).toFixed(1)}px`);
  }
  return `polygon(${pts.join(",")})`;
}

/**
 * The new theme pours out of the click point as a wobbling liquid blob.
 *
 * Performance note (measured): in a view transition, every extra layer we
 * add (a chrome rim, a droplet splash) costs ~400 ms of one-time setup on a
 * visit's first theme switch, which reads as a freeze. The blob is just an
 * animated clip on the page snapshot, so it stays smooth even the first time.
 */
function runLiquidReveal(root: HTMLElement, x: number, y: number, radius: number) {
  const frames: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const { r, wobble, phase } = floodAt(i / STEPS, radius);
    frames.push(blob(x, y, r, wobble, phase));
  }
  root.animate({ clipPath: frames }, { duration: DURATION, easing: "linear", fill: "both", pseudoElement: "::view-transition-new(root)" });
}

/** Flips the theme. Quick repeat clicks each count, even mid-transition. */
export function toggleTheme(origin?: { x: number; y: number }) {
  const current = pendingTheme ?? (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  applyTheme(current === "dark" ? "light" : "dark", origin);
}

/**
 * Switches theme with a liquid-metal reveal expanding from the click point.
 * The browser snapshots the page, so nothing reflows and there is no flicker.
 */
export function applyTheme(next: Theme, origin?: { x: number; y: number }, remember = true) {
  const root = document.documentElement;
  try {
    if (remember) localStorage.setItem("theme", next);
    else localStorage.removeItem("theme");
  } catch {
    /* storage unavailable — theme still applies for this visit */
  }
  notifyPreference();
  playThemeClick(next);

  const start = (document as unknown as { startViewTransition?: (cb: () => void) => ViewTransitionLike }).startViewTransition;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.dataset.theme = next;
    return;
  }
  if (!start) {
    root.classList.add("theme-transition");
    root.dataset.theme = next;
    window.setTimeout(() => root.classList.remove("theme-transition"), 450);
    return;
  }

  pendingTheme = next;
  activeTransition?.skipTransition();
  // Keyboard activation reports (0, 0): start from the screen's centre instead
  const hasPoint = Boolean(origin && (origin.x || origin.y));
  const x = hasPoint ? origin!.x : innerWidth / 2;
  const y = hasPoint ? origin!.y : innerHeight / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40;
  root.style.setProperty("--vt-x", `${x}px`);
  root.style.setProperty("--vt-y", `${y}px`);
  root.style.setProperty("--vt-radius", `${radius}px`);
  root.classList.add("theme-reveal");
  // Liquid blob via Web Animations on the transition's pseudo-elements; the
  // CSS circle iris stays as the fallback if that isn't supported.
  const liquid = typeof root.animate === "function";
  if (liquid) root.classList.add("theme-liquid");

  // Fallback path only: the CSS iris's chrome ring, riding the reveal's edge
  const sheen = document.createElement("div");
  sheen.className = "theme-sheen";
  sheen.setAttribute("aria-hidden", "true");

  const transition = start.call(document, () => {
    root.dataset.theme = next;
    if (!liquid) document.body.appendChild(sheen);
  });
  activeTransition = transition;
  // A quick second toggle skips this one, which rejects `ready`. That's expected.
  void transition.ready
    .then(() => {
      if (!liquid) return;
      try {
        runLiquidReveal(root, x, y, radius);
      } catch {
        root.classList.remove("theme-liquid"); // fall back to the CSS iris
      }
    })
    .catch(() => {});
  void transition.finished
    .catch(() => {})
    .finally(() => {
      sheen.remove();
      if (activeTransition !== transition) return;
      activeTransition = null;
      pendingTheme = null;
      root.classList.remove("theme-reveal", "theme-liquid");
    });
}

// ---------------------------------------------------------------------
// Light / dark / system preference
// ---------------------------------------------------------------------
const systemTheme = (): Theme => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

/** Picks light, dark, or "follow the system" (forgets the stored choice). */
export function setThemePreference(pref: ThemePreference, origin?: { x: number; y: number }) {
  const next = pref === "system" ? systemTheme() : pref;
  const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  if (next === current) {
    try {
      if (pref === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", pref);
    } catch {
      /* ignore */
    }
    notifyPreference();
    playThemeClick(next);
    return;
  }
  applyTheme(next, origin, pref !== "system");
}

const prefListeners = new Set<() => void>();
function notifyPreference() {
  prefListeners.forEach((l) => l());
}
function readPreference(): ThemePreference {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}
export function useThemePreference() {
  return useSyncExternalStore<ThemePreference>(
    (cb) => {
      prefListeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        prefListeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    readPreference,
    () => "system",
  );
}

/** While the visitor hasn't chosen, follow the OS theme live. */
export function useFollowSystemTheme() {
  useEffect(installSoundWarmup, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      if (readPreference() !== "system") return;
      document.documentElement.dataset.theme = e.matches ? "dark" : "light";
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
}

// ---------------------------------------------------------------------
// Optional switch click: a tiny synthesised "tick" (no audio file).
// On by default; visitors can turn it off from the menu or Ctrl+K.
// ---------------------------------------------------------------------
const SOUND_KEY = "ui-sound";
const soundListeners = new Set<() => void>();
let audio: AudioContext | null = null;

function readSound() {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}
export function setUiSound(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
  soundListeners.forEach((l) => l());
  if (on) playThemeClick("light");
}
export function useUiSound() {
  return useSyncExternalStore(
    (cb) => {
      soundListeners.add(cb);
      return () => soundListeners.delete(cb);
    },
    readSound,
    () => false,
  );
}

/**
 * Creating the first AudioContext takes ~200 ms on some machines (measured), which
 * froze the page right as the theme switched. So it's made ahead of time: in idle
 * time after the visitor's first click or key press, or as soon as they point at
 * or focus a theme switch. A switch then only has to play the tick.
 */
let warmupInstalled = false;
function warmSound() {
  if (audio || !readSound() || typeof AudioContext === "undefined") return;
  try {
    audio = new AudioContext();
  } catch {
    /* no audio: the switch stays silent */
  }
}
function installSoundWarmup() {
  if (warmupInstalled) return;
  warmupInstalled = true;
  const idle = (cb: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 300));
  const afterGesture = () => {
    removeEventListener("pointerdown", afterGesture, true);
    removeEventListener("keydown", afterGesture, true);
    idle(warmSound);
  };
  addEventListener("pointerdown", afterGesture, true);
  addEventListener("keydown", afterGesture, true);
  const near = (e: Event) => {
    if ((e.target as Element | null)?.closest?.("[data-theme-switch]")) warmSound();
  };
  addEventListener("pointerover", near, { passive: true });
  addEventListener("focusin", near);
}

function playThemeClick(to: Theme) {
  if (!readSound() || typeof AudioContext === "undefined") return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    // Down for dark, up for light: a little "click-clack" of a real switch
    osc.frequency.setValueAtTime(to === "dark" ? 1400 : 900, t);
    osc.frequency.exponentialRampToValueAtTime(to === "dark" ? 500 : 1800, t + 0.05);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.08, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  } catch {
    /* audio blocked: stay silent */
  }
}

// The <html data-theme> attribute is the source of truth (set before paint).
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
const getTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function useTheme() {
  return useSyncExternalStore<Theme | null>(subscribe, getTheme, () => null);
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme();

  // Follow the system preference until the visitor picks a theme explicitly
  useFollowSystemTheme();

  const isDark = theme === "dark";
  return (
    <button
      type="button"
      data-theme-switch
      onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light theme" : "Dark theme"}
      className={`relative grid size-10 place-items-center overflow-hidden rounded-full border border-line text-ink-2 transition hover:border-line-strong hover:text-ink ${className}`}
    >
      <Sun
        className={`absolute size-[18px] transition-all duration-500 ${isDark ? "translate-y-6 rotate-90 opacity-0" : "translate-y-0 opacity-100"}`}
      />
      <Moon
        className={`absolute size-[18px] transition-all duration-500 ${isDark ? "translate-y-0 opacity-100" : "-translate-y-6 -rotate-90 opacity-0"}`}
      />
    </button>
  );
}

/** Light · Dark · System segmented control, plus the switch-sound toggle. */
export function ThemePicker({ className = "" }: { className?: string }) {
  const pref = useThemePreference();
  const sound = useUiSound();
  const options = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ] as const;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div role="radiogroup" aria-label="Theme" className="flex rounded-full bg-surface-2 p-1">
        {options.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            data-theme-switch
            aria-checked={pref === value}
            onClick={(e) => setThemePreference(value, { x: e.clientX, y: e.clientY })}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13.5px] transition ${
              pref === value ? "bg-bg text-ink shadow-[var(--shadow-sm)]" : "text-ink-3 hover:text-ink"
            }`}
          >
            <Icon className="size-3.5" /> {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setUiSound(!sound)}
        aria-pressed={sound}
        title={sound ? "Switch sound on" : "Switch sound off"}
        aria-label="Switch click sound"
        className="grid size-9 place-items-center rounded-full bg-surface-2 text-ink-3 transition hover:text-ink"
      >
        {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
      </button>
    </div>
  );
}
