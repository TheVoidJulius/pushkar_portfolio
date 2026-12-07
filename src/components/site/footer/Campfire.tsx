"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A little campfire beside the igloo: click to light it (it crackles, softly,
 * when the site's sound is on), click again to put it out. The idea comes
 * from Aditya Ojha's portfolio (MIT); the drawing and the sound are ours. The
 * crackle is synthesised (filtered noise plus random pops), no audio file.
 */
export function Campfire({ muted, className = "" }: { muted: boolean; className?: string }) {
  const [lit, setLit] = useState(false);
  const audio = useRef<{ ctx: AudioContext; gain: GainNode; stop: () => void } | null>(null);

  // Start / stop the crackle
  useEffect(() => {
    if (!lit || muted) {
      audio.current?.stop();
      audio.current = null;
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.8);
    gain.connect(ctx.destination);

    // A low, soft roar: brown-ish noise through a lowpass
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.2;
    }
    const roar = ctx.createBufferSource();
    roar.buffer = buf;
    roar.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 420;
    const roarGain = ctx.createGain();
    roarGain.gain.value = 0.16;
    roar.connect(low).connect(roarGain).connect(gain);
    roar.start();

    // Pops: tiny bursts of bright noise at random moments
    const popBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
    const pd = popBuf.getChannelData(0);
    for (let i = 0; i < pd.length; i++) pd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / pd.length, 3);
    let timer = 0;
    const pop = () => {
      const src = ctx.createBufferSource();
      src.buffer = popBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1200 + Math.random() * 2400;
      const g = ctx.createGain();
      g.gain.value = 0.08 + Math.random() * 0.22;
      src.connect(hp).connect(g).connect(gain);
      src.start();
      timer = window.setTimeout(pop, Math.random() < 0.25 ? 40 + Math.random() * 60 : 120 + Math.random() * 700);
    };
    pop();

    const stop = () => {
      clearTimeout(timer);
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
      window.setTimeout(() => void ctx.close(), 500);
    };
    audio.current = { ctx, gain, stop };
    return () => {
      stop();
      audio.current = null;
    };
  }, [lit, muted]);

  return (
    <button
      type="button"
      onClick={() => setLit((v) => !v)}
      aria-pressed={lit}
      aria-label={lit ? "Put out the campfire" : "Light the campfire"}
      className={`group flex flex-col items-center gap-1 rounded-xl px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <svg viewBox="0 0 64 64" aria-hidden className="size-20 overflow-visible transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95">
        <defs>
          <radialGradient id="cf-glow" cx="0.5" cy="0.6" r="0.5">
            <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ff6a2a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cf-outer" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff5a1f" />
            <stop offset="1" stopColor="#ffb02e" />
          </linearGradient>
          <linearGradient id="cf-inner" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffd25a" />
            <stop offset="1" stopColor="#fff4c4" />
          </linearGradient>
        </defs>
        {/* warm light on the snow */}
        <ellipse cx="32" cy="50" rx="30" ry="12" fill="url(#cf-glow)" className={`transition-opacity duration-700 ${lit ? "cf-glow opacity-100" : "opacity-0"}`} />
        {/* flames */}
        <g className={`origin-[32px_48px] transition-all duration-500 ${lit ? "scale-100 opacity-100" : "scale-y-0 opacity-0"}`}>
          <path className="cf-flame cf-a" d="M32 14 C 24 26, 20 32, 22 40 C 23.5 46, 28 49, 32 49 C 36 49, 40.5 46, 42 40 C 44 32, 38 26, 36 20 C 35 25, 33 27, 31.5 26 C 33 22, 33 18, 32 14 Z" fill="url(#cf-outer)" />
          <path className="cf-flame cf-b" d="M32 26 C 27 33, 26.5 38, 27.5 42 C 28.5 46, 30.5 47.5, 32 47.5 C 34 47.5, 36 46, 36.6 42 C 37.4 37, 35 33, 32 26 Z" fill="url(#cf-inner)" />
          <circle className="cf-ember cf-e1" cx="30" cy="22" r="0.9" fill="#ffd25a" />
          <circle className="cf-ember cf-e2" cx="35" cy="18" r="0.7" fill="#ffb02e" />
          <circle className="cf-ember cf-e3" cx="28" cy="16" r="0.6" fill="#fff4c4" />
        </g>
        {/* smoke when it's out */}
        <path
          d="M32 42 C 29 36, 35 32, 31 26 C 28 21, 33 18, 31 13"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          className={`cf-smoke text-ink-3 transition-opacity duration-500 ${lit ? "opacity-0" : "opacity-40"}`}
        />
        {/* logs */}
        <g>
          <rect x="14" y="45" width="36" height="6" rx="3" fill="#6b4329" transform="rotate(-14 32 48)" />
          <rect x="14" y="45" width="36" height="6" rx="3" fill="#8a5735" transform="rotate(14 32 48)" />
          <circle cx="15.5" cy="52" r="2.6" fill="#c08a58" />
          <circle cx="48.5" cy="52" r="2.6" fill="#c08a58" />
        </g>
        {/* stones */}
        {[
          [9, 56, 4.2],
          [18, 58.5, 3.8],
          [28, 59.5, 4],
          [38, 59.5, 3.9],
          [47, 58.5, 3.7],
          [55, 56, 4],
        ].map(([cx, cy, r]) => (
          <ellipse key={cx} cx={cx} cy={cy} rx={r} ry={r * 0.72} fill="#8d93a6" stroke="#5f6577" strokeWidth="0.6" />
        ))}
      </svg>
      <span className="font-mono text-[11px] text-ink-3 transition group-hover:text-ink">{lit ? "warm. stay a while" : "light the fire?"}</span>
    </button>
  );
}
