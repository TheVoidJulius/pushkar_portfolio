"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { onFrame } from "@/lib/frame";
import { scrollToY } from "@/lib/scroll";

/**
 * Two wheels that turn against each other as the page scrolls: titles ride the
 * left one, cards the right one, and the pair that meets in the middle is in
 * focus. Adapted from the CircularSplitRoll component (21st.dev) the site owner
 * supplied: the geometry, focus curve and props are the same; it is driven by
 * a sticky runway on the page's shared frame clock instead of a GSAP
 * ScrollTrigger pin (so it moves in step with Lenis), and with more items than
 * fit on a wheel it shows a window of `slots` at a time.
 */

export type RollItem = { id: string | number; title: string; meta?: ReactNode; card: ReactNode };
export type RollGroup = { label: string; start: number };

type Props = {
  items: RollItem[];
  groups?: RollGroup[];
  /** Sets all four arc radii at once. */
  radius?: number;
  /** Sets both card dimensions at once. */
  cardSize?: number;
  /** How many items fit around one wheel. */
  slots?: number;
  /** Scroll length per item, in viewport heights x 100. */
  stepVh?: number;
  titleSize?: string;
  textCenterScale?: number;
  textSideScale?: number;
  textCenterOpacity?: number;
  textSideOpacity?: number;
  imageCenterScale?: number;
  imageSideScale?: number;
  imageCenterOpacity?: number;
  imageSideOpacity?: number;
  textFocusStart?: number;
  textFocusPower?: number;
  imageFocusStart?: number;
  imageFocusPower?: number;
  leftAngleOffset?: number;
  rightAngleOffset?: number;
  leftDepthMax?: number;
  rightDepthMax?: number;
  columnSpreadVw?: number;
  columnOffsetPx?: number;
  className?: string;
};

const DESKTOP_WIDTH = 1200;
const TABLET_MIN_WIDTH = 768;
const clamp = (lo: number, hi: number, v: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const strengthOf = (v: number) => clamp(0, 1, (v + 1) / 2);
const shapeFocus = (s: number, start: number, power: number) => Math.pow(clamp(0, 1, (s - start) / (1 - start)), power);

export function CircularSplitRoll({
  items,
  groups = [],
  radius = 500,
  cardSize = 205,
  slots = 10,
  stepVh = 14,
  titleSize = "clamp(28px, 3vw, 56px)",
  textCenterScale = 1,
  textSideScale = 0.68,
  textCenterOpacity = 1,
  textSideOpacity = 0.18,
  imageCenterScale = 1,
  imageSideScale = 0.58,
  imageCenterOpacity = 1,
  imageSideOpacity = 0.14,
  textFocusStart = 0.42,
  textFocusPower = 2.6,
  imageFocusStart = 0.45,
  imageFocusPower = 3.2,
  leftAngleOffset = Math.PI,
  rightAngleOffset = 0,
  leftDepthMax = 30,
  rightDepthMax = 40,
  columnSpreadVw = 5,
  columnOffsetPx = 500,
  className = "",
}: Props) {
  const runwayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const metaRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const railRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const metaRefs = useRef<(HTMLDivElement | null)[]>([]);
  const n = items.length;

  useEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    if (!runway || !stage || !n) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let cur = -1; // what is drawn
    let shown = new Set<number>();
    let factor = 1;
    let activeGroup = -1;
    let activeMeta = -1;
    let last = 0;
    let off: (() => void) | null = null;

    const measure = () => {
      const w = window.innerWidth;
      factor = w < DESKTOP_WIDTH && w >= TABLET_MIN_WIDTH ? w / DESKTOP_WIDTH : 1;
      stage.style.setProperty("--roll-card", `${cardSize * factor}px`);
      // the title in focus sits where the left wheel meets the middle
      if (metaRef.current) metaRef.current.style.left = `${w * (0.25 + columnSpreadVw / 100) - columnOffsetPx + radius * factor}px`;
      cur = -1; // force a redraw
    };

    const target = () => {
      const r = runway.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      return span > 0 ? clamp(0, 1, -r.top / span) * (n - 1) : 0;
    };

    const draw = (pos: number) => {
      const R = radius * factor;
      const half = slots / 2;
      const next = new Set<number>();
      const lo = Math.max(0, Math.floor(pos - half));
      const hi = Math.min(n - 1, Math.ceil(pos + half));
      for (let i = lo; i <= hi; i++) {
        const d = i - pos;
        if (Math.abs(d) >= half - 0.5) continue;
        next.add(i);
        // past the visible arc the items fade out instead of meeting at the back
        const edge = 1 - clamp(0, 1, (Math.abs(d) - (half - 1.5)) / 1);
        const lp = 0.75 + d / slots;

        const la = lp * Math.PI * 2 + leftAngleOffset;
        const lf = shapeFocus(strengthOf(Math.sin(la)), textFocusStart, textFocusPower);
        const L = leftRefs.current[i];
        if (L) {
          L.style.visibility = "visible";
          L.style.transform = `translate3d(calc(${(Math.sin(la) * R).toFixed(2)}px - 50%), calc(${(Math.cos(la) * R).toFixed(2)}px - 50%), 0) scale(${lerp(textSideScale, textCenterScale, lf).toFixed(4)})`;
          L.style.opacity = (lerp(textSideOpacity, textCenterOpacity, lf) * edge).toFixed(3);
          L.style.zIndex = String(Math.round(lerp(1, leftDepthMax, lf)));
        }

        const ra = lp * Math.PI * 2 + rightAngleOffset;
        const rf = shapeFocus(strengthOf(-Math.sin(ra)), imageFocusStart, imageFocusPower);
        const C = rightRefs.current[i];
        if (C) {
          C.style.visibility = "visible";
          C.style.transform = `translate3d(calc(${(Math.sin(ra) * R).toFixed(2)}px - 50%), calc(${(Math.cos(ra) * R).toFixed(2)}px - 50%), 0) scale(${lerp(imageSideScale, imageCenterScale, rf).toFixed(4)})`;
          C.style.opacity = (lerp(imageSideOpacity, imageCenterOpacity, rf) * edge).toFixed(3);
          C.style.zIndex = String(Math.round(lerp(1, rightDepthMax, rf)));
        }
      }
      for (const i of shown) {
        if (next.has(i)) continue;
        for (const el of [leftRefs.current[i], rightRefs.current[i]]) if (el) el.style.visibility = "hidden";
      }
      shown = next;

      // the line under the title, the counter, the bar and the category rail
      const k = Math.round(pos);
      const settle = 1 - clamp(0, 1, Math.abs(pos - k) * 4);
      if (k !== activeMeta) {
        metaRefs.current.forEach((m, i) => m && (m.style.display = i === k ? "" : "none"));
        activeMeta = k;
        if (countRef.current) countRef.current.textContent = String(k + 1).padStart(2, "0");
      }
      if (metaRef.current) metaRef.current.style.opacity = settle.toFixed(3);
      if (barRef.current) barRef.current.style.transform = `scaleX(${n > 1 ? (pos / (n - 1)).toFixed(4) : 1})`;
      let g = -1;
      groups.forEach((x, gi) => {
        if (k >= x.start) g = gi;
      });
      if (g !== activeGroup) {
        railRefs.current.forEach((b, bi) => b?.setAttribute("aria-current", bi === g ? "true" : "false"));
        activeGroup = g;
      }
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      const t = target();
      // a light scrub on top of Lenis: it catches up in about a tenth of a second
      const next = cur < 0 ? t : Math.abs(t - cur) < 0.0005 ? t : lerp(cur, t, 1 - Math.exp(-dt / 0.09));
      if (next === cur) return;
      cur = next;
      draw(cur);
    };

    const start = () => {
      if (off || !wide.matches || reduce.matches) return;
      last = 0;
      off = onFrame(tick, 12);
    };
    const stop = () => {
      off?.();
      off = null;
    };

    measure();
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: "200px 0px" });
    io.observe(runway);
    const onResize = () => {
      measure();
      if (!off && wide.matches && !reduce.matches) draw(target());
    };
    const onMedia = () => {
      stop();
      if (wide.matches && !reduce.matches) {
        measure();
        draw(target());
        const r = runway.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) start();
      }
    };
    window.addEventListener("resize", onResize);
    wide.addEventListener("change", onMedia);
    reduce.addEventListener("change", onMedia);
    if (wide.matches && !reduce.matches) draw(target());
    return () => {
      stop();
      io.disconnect();
      window.removeEventListener("resize", onResize);
      wide.removeEventListener("change", onMedia);
      reduce.removeEventListener("change", onMedia);
    };
  }, [n, groups, radius, cardSize, slots, textCenterScale, textSideScale, textCenterOpacity, textSideOpacity, imageCenterScale, imageSideScale, imageCenterOpacity, imageSideOpacity, textFocusStart, textFocusPower, imageFocusStart, imageFocusPower, leftAngleOffset, rightAngleOffset, leftDepthMax, rightDepthMax, columnSpreadVw, columnOffsetPx]);

  const jump = (index: number) => {
    const runway = runwayRef.current;
    if (!runway || n < 2) return;
    const top = runway.getBoundingClientRect().top + window.scrollY;
    const span = runway.offsetHeight - window.innerHeight;
    scrollToY(top + (index / (n - 1)) * span + 1, false, 1.1);
  };

  return (
    <div
      ref={runwayRef}
      className={`relative ${className}`}
      style={{ height: `calc(100svh + ${(Math.max(1, n) - 1) * stepVh}svh)` }}
    >
      <div
        ref={stageRef}
        className="sticky top-0 h-[100svh] min-h-[560px] w-full overflow-hidden"
        style={{ "--roll-title": titleSize, "--roll-card": `${cardSize}px` } as CSSProperties}
      >
        {/* the category rail */}
        {groups.length > 1 && (
          <nav aria-label="Skill categories" className="absolute inset-x-0 top-24 z-50 flex justify-center px-6">
            <ul className="flex flex-wrap justify-center gap-2">
              {groups.map((g, i) => (
                <li key={g.label}>
                  <button
                    ref={(el) => {
                      railRefs.current[i] = el;
                    }}
                    type="button"
                    aria-current="false"
                    onClick={() => jump(g.start)}
                    className="rounded-full border border-line px-3.5 py-1.5 font-mono text-[12px] text-ink-3 transition-colors hover:border-line-strong hover:text-ink aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-bg"
                  >
                    {g.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div aria-hidden="true" className="relative mx-auto flex h-full w-full">
          <div
            className="relative flex h-full w-[50vw] items-center justify-center"
            style={{ transform: `translateX(calc(${columnSpreadVw}vw - ${columnOffsetPx}px))` }}
          >
            <div className="relative h-[78vh]">
              {items.map((item, i) => (
                <div
                  key={item.id}
                  ref={(el) => {
                    leftRefs.current[i] = el;
                  }}
                  className="pointer-events-none invisible absolute left-0 top-1/2 origin-center whitespace-nowrap text-center text-[length:var(--roll-title)] font-medium leading-none tracking-[-0.04em] text-ink opacity-0 will-change-[transform,opacity]"
                >
                  {item.title}
                </div>
              ))}
            </div>
          </div>

          <div
            className="relative flex h-full w-[50vw] items-center justify-center"
            style={{ transform: `translateX(calc(${columnOffsetPx}px - ${columnSpreadVw}vw))` }}
          >
            <div className="relative h-[78vh]">
              {items.map((item, i) => (
                <div
                  key={item.id}
                  ref={(el) => {
                    rightRefs.current[i] = el;
                  }}
                  className="invisible absolute left-0 top-1/2 size-[var(--roll-card)] origin-center opacity-0 will-change-[transform,opacity]"
                >
                  {item.card}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* under the title in focus: what it is, once the wheels settle */}
        <div
          ref={metaRef}
          className="pointer-events-none absolute top-[calc(50%+min(3vw,56px)*0.5+18px)] z-40 -translate-x-1/2"
        >
          {items.map((item, i) => (
            <div
              key={item.id}
              ref={(el) => {
                metaRefs.current[i] = el;
              }}
              style={{ display: i === 0 ? "" : "none" }}
            >
              {item.meta}
            </div>
          ))}
        </div>

        {/* above the page's corner chips (visitors, Mikuro, narration) */}
        <div className="absolute inset-x-0 bottom-[104px] z-40 px-[clamp(72px,8vw,140px)]">
          <div className="flex items-end justify-between font-mono text-[12px] text-ink-3">
            <p>
              <span ref={countRef} className="text-[22px] text-ink">
                01
              </span>{" "}
              / {String(n).padStart(2, "0")}
            </p>
            <p>scroll to roll ↓</p>
          </div>
          <div className="mt-3 h-px w-full bg-line">
            <div ref={barRef} className="h-px w-full origin-left scale-x-0 bg-ink" />
          </div>
        </div>
      </div>
    </div>
  );
}
