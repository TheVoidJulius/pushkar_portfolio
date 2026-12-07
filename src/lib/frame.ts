"use client";

/**
 * One animation-frame clock for the whole page. Smooth scrolling runs first
 * (priority 0), then everything that positions itself against the page
 * (Mikuro, the visitor cats) reads the scroll position of *this* frame.
 * With separate requestAnimationFrame loops the order is arbitrary, and a
 * follower that runs before the scroll update lands one frame behind the
 * content, which shows up as jitter while scrolling.
 */
type Sub = { cb: (now: number) => void; priority: number };

const subs: Sub[] = [];
let raf = 0;

const loop = (now: number) => {
  raf = subs.length ? requestAnimationFrame(loop) : 0;
  for (const s of subs.slice()) s.cb(now);
};

/** Calls `cb` every frame, lower `priority` first. Returns the unsubscribe. */
export function onFrame(cb: (now: number) => void, priority = 10) {
  const sub = { cb, priority };
  subs.push(sub);
  subs.sort((a, b) => a.priority - b.priority);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => {
    const i = subs.indexOf(sub);
    if (i >= 0) subs.splice(i, 1);
    if (!subs.length && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
