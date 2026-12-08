"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { onFrame } from "@/lib/frame";
import { setLenis } from "@/lib/scroll";

/** Lenis smooth scrolling (disabled for reduced-motion users). */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // lerp instead of a fixed duration: it follows the wheel continuously, so
    // fast flicks feel responsive and slow scrolls stay soft
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95, smoothWheel: true, autoRaf: false });
    setLenis(lenis);
    // First on the shared frame clock, so everything that follows the page
    // reads this frame's scroll position
    const off = onFrame((t) => lenis.raf(t), 0);
    // honour an initial #hash
    // (by id, not querySelector: a hash like #components/x isn't a valid selector)
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) setTimeout(() => lenis.scrollTo(el as HTMLElement, { offset: -80, immediate: true }), 50);
    }
    return () => {
      off();
      lenis.destroy();
      setLenis(null);
    };
  }, []);
  return null;
}
