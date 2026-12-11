"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * The site's own, cookie-free analytics (read in /admin/analytics). It records:
 *  - a page view per page,
 *  - each section the reader scrolls to (how far down people get),
 *  - clicks on links and on anything marked `data-track="label"`,
 *  - active time in the tab when the reader leaves or switches away.
 * It sends small batches to /api/track with sendBeacon. Nothing is sent when
 * the browser asks not to be tracked (Global Privacy Control / Do Not Track),
 * on /admin, on localhost, or after "Don't count this browser" in the dashboard.
 */

export const OPT_OUT_KEY = "analytics-off";

type Ev = { k: "pageview" | "section" | "click" | "leave"; p: string; n?: string; v?: number };

const state = {
  on: false,
  queue: [] as Ev[],
  session: "",
  referrer: "" as string | null,
  path: "/",
  seen: new Set<string>(),
  activeMs: 0,
  visibleSince: 0,
};

function enabled() {
  if (typeof window === "undefined") return false;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (n.globalPrivacyControl || n.doNotTrack === "1") return false;
  try {
    if (localStorage.getItem(OPT_OUT_KEY) === "1") return false;
  } catch {
    /* storage blocked: still fine to count anonymously */
  }
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && sessionStorage.getItem("analytics-local") !== "1") return false;
  return true;
}

function sessionId() {
  try {
    let id = sessionStorage.getItem("a-sid");
    if (!id) {
      const a = new Uint8Array(12);
      crypto.getRandomValues(a);
      id = Array.from(a, (b) => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[b % 62]).join("");
      sessionStorage.setItem("a-sid", id);
    }
    return id;
  } catch {
    return Math.random().toString(36).slice(2, 14).padEnd(12, "x");
  }
}

/** Total active seconds in this tab's session, kept across page loads. */
function activeSeconds() {
  const now = performance.now();
  const ms = state.activeMs + (state.visibleSince ? now - state.visibleSince : 0);
  let before = 0;
  try {
    before = Number(sessionStorage.getItem("a-time")) || 0;
  } catch {
    /* ignore */
  }
  return Math.round(before + ms / 1000);
}

function flush() {
  if (!state.on || !state.queue.length) return;
  const body = JSON.stringify({ s: state.session, r: state.referrer, e: state.queue.splice(0, 25) });
  state.referrer = null; // the referrer only rides along with the first batch
  const ok = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/track", new Blob([body], { type: "text/plain" }));
  if (!ok) void fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
  if (state.queue.length) flush();
}

function push(e: Ev) {
  if (!state.on) return;
  state.queue.push(e);
  if (state.queue.length >= 20) flush();
}

/** Records a named action from code, e.g. track("contact form sent"). */
export function track(name: string) {
  push({ k: "click", p: state.path, n: name.slice(0, 60) });
}

function leave() {
  push({ k: "leave", p: state.path, v: activeSeconds() });
  flush();
}

function labelFor(el: Element): string | null {
  const marked = el.closest<HTMLElement>("[data-track]");
  if (marked?.dataset.track) return marked.dataset.track;
  const a = el.closest<HTMLAnchorElement>("a[href]");
  if (!a) return null;
  const href = a.getAttribute("href") ?? "";
  if (href.startsWith("mailto:")) return "email link";
  if (href.startsWith("tel:")) return "phone link";
  try {
    const u = new URL(href, location.href);
    if (u.origin !== location.origin) return `out: ${u.hostname.replace(/^www\./, "")}`;
    if (u.pathname !== location.pathname) return `go: ${u.pathname}`;
  } catch {
    /* not a URL */
  }
  return null;
}

export function Tracker() {
  const path = usePathname() || "/";

  // Once per tab: session, listeners, the flush timer
  useEffect(() => {
    state.on = enabled();
    if (!state.on) return;
    state.session = sessionId();
    try {
      state.referrer = sessionStorage.getItem("a-ref-sent") ? null : document.referrer || null;
      sessionStorage.setItem("a-ref-sent", "1");
    } catch {
      state.referrer = document.referrer || null;
    }
    state.visibleSince = document.visibilityState === "visible" ? performance.now() : 0;

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (state.visibleSince) state.activeMs += performance.now() - state.visibleSince;
        state.visibleSince = 0;
        leave();
      } else {
        state.visibleSince = performance.now();
      }
    };
    const onClick = (e: MouseEvent) => {
      const label = e.target instanceof Element ? labelFor(e.target) : null;
      if (label) push({ k: "click", p: state.path, n: label });
    };
    const onHide = () => {
      try {
        sessionStorage.setItem("a-time", String(activeSeconds()));
      } catch {
        /* ignore */
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("click", onClick, { capture: true, passive: true });
    window.addEventListener("pagehide", onHide);
    const timer = window.setInterval(flush, 15_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("pagehide", onHide);
      clearInterval(timer);
      flush();
    };
  }, []);

  // Every page: a view, then each section as it reaches the middle of the screen
  useEffect(() => {
    if (!state.on || path.startsWith("/admin")) return;
    if (state.path !== path && state.seen.size) push({ k: "leave", p: state.path, v: activeSeconds() });
    state.path = path;
    state.seen = new Set();
    push({ k: "pageview", p: path });
    flush();

    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const id = (en.target as HTMLElement).id;
          if (!en.isIntersecting || !id || state.seen.has(id)) continue;
          state.seen.add(id);
          push({ k: "section", p: path, n: id });
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    // Sections render after hydration in places, so look again shortly after
    const watch = () => document.querySelectorAll("#hero, main section[id], footer[id], footer section[id]").forEach((el) => io.observe(el));
    watch();
    const again = window.setTimeout(watch, 2500);
    return () => {
      io.disconnect();
      clearTimeout(again);
    };
  }, [path]);

  return null;
}
