"use client";

import type Lenis from "lenis";

let lenis: Lenis | null = null;
export const setLenis = (l: Lenis | null) => {
  lenis = l;
};

/** Smoothly scrolls to a section id (uses Lenis when active). */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The menu and the search palette stop Lenis while they're open, and their links
  // scroll as they close. Restarting Lenis cancels any scroll under way, so if the
  // close restarted it a moment later the page would stop dead. Unlock first: the
  // close then finds Lenis already running and leaves the scroll alone.
  if (lenis?.isStopped) lockScroll(false);
  if (lenis && !reduce) lenis.scrollTo(el, { offset: -80, duration: 1.2, force: true });
  else {
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    reaimWhenSettled(el);
  }
  history.replaceState(null, "", id === "hero" ? location.pathname : `#${id}`);
}

/**
 * Native smooth scrolling (phones, where Lenis is off) fixes its target when
 * it starts. Sections above the target that load or grow while the page moves
 * past them then leave it short, so once the page comes to rest this re-aims,
 * at most twice. A touch, wheel or key from the visitor cancels it.
 */
function reaimWhenSettled(el: HTMLElement) {
  let last = -1;
  let still = 0;
  let tries = 0;
  let timer = 0;
  const stop = () => {
    clearInterval(timer);
    for (const t of ["touchstart", "wheel", "keydown"]) window.removeEventListener(t, stop);
  };
  for (const t of ["touchstart", "wheel", "keydown"]) window.addEventListener(t, stop, { passive: true, once: true });
  timer = window.setInterval(() => {
    const y = Math.round(window.scrollY);
    still = y === last ? still + 1 : 0;
    last = y;
    if (still < 2) return;
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const off = el.getBoundingClientRect().top - margin;
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 2;
    if (Math.abs(off) <= 8 || atBottom || tries >= 2) return stop();
    tries++;
    still = 0;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 150);
  window.setTimeout(stop, 8000);
}

/** Scrolls the page to an absolute position (smoothly unless `immediate`). */
export function scrollToY(y: number, immediate = false, duration = 0.9) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (lenis) lenis.scrollTo(y, { immediate: immediate || reduce, duration, force: true });
  else window.scrollTo({ top: y, behavior: immediate || reduce ? "auto" : "smooth" });
}

/** Pauses smooth scrolling (and page scroll) while a modal is open. */
export function lockScroll(locked: boolean) {
  if (locked) lenis?.stop();
  else lenis?.start();
  document.documentElement.style.overflow = locked ? "hidden" : "";
}
