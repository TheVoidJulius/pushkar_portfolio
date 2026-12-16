"use client";

import { ArrowUpRight } from "lucide-react";
import { CurlyArrow, MusicNotes } from "trazo-stickers";
import { useEffect, useRef, useState } from "react";
import type { NowPlaying as Data } from "@/app/api/now-playing/route";
import { useAssistant } from "../momo/AssistantProvider";

type Track = Extract<Data, { enabled: true }>;

function ago(unix: number) {
  const s = Math.max(0, Date.now() / 1000 - unix);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/**
 * "Listening now" in About: what Pushkar plays on Spotify, through ListenBrainz.
 * Renders nothing until there's a track, and nothing at all when the owner
 * has it switched off. Refreshes every minute while it's on screen.
 */
export function NowPlaying({ showAssistant }: { showAssistant: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let visible = false;
    let timer = 0;
    let stopped = false;
    const load = async () => {
      try {
        const res = await fetch("/api/now-playing");
        const data = (await res.json()) as Data;
        if (!stopped) setTrack(data.enabled ? data : null);
      } catch {
        /* keep what we have */
      }
    };
    const tick = () => {
      clearInterval(timer);
      if (visible && document.visibilityState === "visible") {
        void load();
        timer = window.setInterval(load, 60_000);
      }
    };
    // Starts loading a little before the card scrolls into view
    const near = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        tick();
      },
      { rootMargin: "600px 0px" },
    );
    // "Seen" (for Mikuro's remark) means the card itself is on screen
    const onScreen = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.6 });
    near.observe(el);
    onScreen.observe(el);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      clearInterval(timer);
      near.disconnect();
      onScreen.disconnect();
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const label = track ? (track.playing ? "Listening now" : `Last played · ${track.at ? ago(track.at) : "recently"}`) : "";
  const inner = track && (
    <>
      <span className="relative block size-16 shrink-0">
        {/* the record slides out from behind the sleeve while something plays */}
        <span
          aria-hidden
          className={`np-vinyl absolute inset-y-1 left-1 aspect-square rounded-full transition-transform duration-700 ${track.playing ? "translate-x-5 np-spin" : "translate-x-2"}`}
        />
        <span className="relative block size-16 overflow-hidden rounded-lg bg-surface-2 shadow-soft">
          {track.art ? (
            // Small covers from the Cover Art Archive or Spotify's CDN, already the right size
            // eslint-disable-next-line @next/next/no-img-element
            <img src={track.art} alt="" width={64} height={64} loading="lazy" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-[22px] text-ink-3">♪</span>
          )}
        </span>
      </span>
      <span className={`relative min-w-0 flex-1 ${track.playing ? "pl-5" : "pl-2"} transition-[padding] duration-700`}>
        <span className="flex items-center gap-2 text-[12.5px] text-ink-3">
          {track.playing && (
            <span aria-hidden className="np-eq flex h-3 items-end gap-[2px]">
              <span />
              <span />
              <span />
            </span>
          )}
          {label}
        </span>
        <span className="mt-0.5 block truncate text-[15px] text-ink">{track.title}</span>
        <span className="block truncate text-[13.5px] text-ink-3">
          {track.artist}
          {track.album && track.album !== track.title ? ` · ${track.album}` : ""}
        </span>
      </span>
      {track.url && <ArrowUpRight aria-hidden className="relative size-4 shrink-0 self-start text-ink-3 transition group-hover:text-ink" />}
    </>
  );

  // Frosted glass, tinted by the cover glowing through from behind
  const glass = "np-glass group relative isolate flex w-full max-w-sm items-center gap-3 overflow-hidden rounded-2xl p-3 pr-4";
  const glow = track?.art && (
    // eslint-disable-next-line @next/next/no-img-element
    <img aria-hidden src={track.art} alt="" className="np-glow pointer-events-none absolute inset-0 -z-10 size-full object-cover" />
  );

  return (
    <div ref={ref} className="mt-8 min-w-0">
      {track && (
        // A note in the margin, like the ones beside the section titles
        <p aria-hidden className="mb-1 flex items-end gap-1 pl-10 text-ink-3">
          <span className="font-hand -rotate-3 text-[21px] leading-none text-ink-2">on my Spotify</span>
          <span className="inline-grid -mb-0.5 place-items-center transition-transform duration-300 hover:-rotate-12 hover:scale-110">
            <MusicNotes size={24} />
          </span>
          <CurlyArrow size={34} color="currentColor" rotate={130} className="-mb-4" />
        </p>
      )}
      {track &&
        (track.url ? (
          <a
            href={track.url}
            target="_blank"
            rel="noreferrer"
            data-track="about: now playing"
            aria-label={`${label}: ${track.title} by ${track.artist}. Opens in a new tab`}
            className={glass}
          >
            {glow}
            {inner}
          </a>
        ) : (
          <div className={glass}>
            {glow}
            {inner}
          </div>
        ))}
      {showAssistant && track?.playing && seen && <MikuroHearsIt title={track.title} artist={track.artist} />}
    </div>
  );
}

/** Once per visit, when the card is on screen and a song is playing: Mikuro bobs and says so (text only). */
function MikuroHearsIt({ title, artist }: { title: string; artist: string }) {
  const { showQuip } = useAssistant();
  useEffect(() => {
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      try {
        if (sessionStorage.getItem("np-said")) return;
      } catch {
        /* fine */
      }
      const shown = showQuip({
        id: "now-playing",
        mood: "playful",
        text: `Pushkar's listening to "${title}"${artist ? ` by ${artist}` : ""} right now. I'm vibing.`,
      });
      // Busy narrating: try again a few times, then let it go
      if (!shown) {
        if (++tries < 8) timer = window.setTimeout(attempt, 4000);
        return;
      }
      try {
        sessionStorage.setItem("np-said", "1");
      } catch {
        /* fine */
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const host = document.querySelector<HTMLElement>("[data-mikuro-state] > div[aria-hidden]");
      host?.animate(
        [
          { transform: "translateY(0) rotate(0)" },
          { transform: "translateY(-6%) rotate(-4deg)" },
          { transform: "translateY(0) rotate(0)" },
          { transform: "translateY(-6%) rotate(4deg)" },
          { transform: "translateY(0) rotate(0)" },
        ],
        { duration: 900, iterations: 3, easing: "ease-in-out" },
      );
    };
    attempt();
    return () => clearTimeout(timer);
  }, [showQuip, title, artist]);
  return null;
}
