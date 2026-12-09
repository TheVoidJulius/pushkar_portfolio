"use client";

/**
 * One of the two ways to take a seat. The card leans toward the pointer with a
 * light that follows it, a ring of colour runs round its edge, water rises at its
 * foot, the price counts up the first time it's seen and the perks come in one by one.
 */

import { ArrowRight, Check } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import type { PassVariant } from "./WaterPass";
import "./sponsor.css";

const WAVE = "M0 20 Q 25 8 50 20 T 100 20 T 150 20 T 200 20 V 60 H 0 Z";

export function SeatCard({
  variant,
  amount,
  method,
  perks,
  open,
  mine,
  picked,
  onChoose,
}: {
  variant: PassVariant;
  amount: string;
  method: string;
  perks: string[];
  open: boolean;
  /** The visitor's own region */
  mine: boolean;
  picked: boolean;
  onChoose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const priceRef = useRef<HTMLSpanElement>(null);

  // Count the price up and bring the perks in, once, when the card first scrolls into view
  useEffect(() => {
    const el = ref.current;
    const price = priceRef.current;
    if (!el || !price || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * 0.9) return; // already on screen: leave it as rendered
    const [, pre, num] = amount.match(/^(\D*)(\d+)/) ?? [];
    const target = Number(num);
    el.dataset.reveal = "wait";
    if (target) price.textContent = `${pre}0`;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        el.dataset.reveal = "in";
        if (!target) return;
        const t0 = performance.now();
        const tick = (now: number) => {
          const k = Math.min(1, (now - t0) / 900);
          price.textContent = `${pre}${Math.round(target * (1 - Math.pow(1 - k, 3)))}`;
          if (k < 1) raf = requestAnimationFrame(tick);
          else price.textContent = amount;
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      price.textContent = amount;
    };
  }, [amount]);

  const lean = (e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el || !open || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--x", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--y", `${(y * 100).toFixed(1)}%`);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 5).toFixed(2)}deg) rotateY(${((x - 0.5) * 6).toFixed(2)}deg) translateY(-4px)`;
    }
  };

  const seat = variant === "india" ? "var(--accent)" : "var(--lavender)";

  return (
    <article
      ref={ref}
      onPointerMove={lean}
      onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
      className={`seat-card sp-paper relative isolate flex flex-col overflow-hidden rounded-[24px] bg-surface p-6 ring-1 ring-line md:p-7 ${open ? "is-open" : "opacity-80"} ${picked ? "is-picked" : ""}`}
      style={{ "--seat": seat, "--sp-paper": variant === "india" ? "#fff0f4" : "#f3f0ff" } as CSSProperties}
    >
      <span aria-hidden className="seat-spot -z-10" />
      <span aria-hidden className="seat-water -z-10">
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" style={{ color: seat }}>
          <path d={WAVE} fill="currentColor" opacity="0.22" />
        </svg>
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" style={{ color: seat }}>
          <path d={WAVE} fill="currentColor" opacity="0.3" transform="translate(0 6)" />
        </svg>
      </span>
      <span aria-hidden className="seat-ring" />

      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2.5 text-[15px] font-medium">
          {variant === "india" ? <Coin /> : <Cup />}
          {variant === "india" ? "In India" : "Everywhere else"}
        </p>
        {picked ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[12px] font-medium text-bg">
            <Check className="size-3.5" /> Picked
          </span>
        ) : (
          mine && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent-text">
              <span className="seat-dot size-1.5 rounded-full bg-accent" /> For you
            </span>
          )
        )}
      </div>

      <p className="mt-5 text-[44px] leading-none font-semibold tracking-tight tabular-nums">
        <span ref={priceRef}>{amount}</span>
        <span className="ml-2 align-middle text-[14px] font-normal tracking-normal text-ink-3">one time</span>
      </p>
      <p className="mt-2 text-[14px] text-ink-3">{method}</p>

      <ul className="mt-6 grid gap-2.5">
        {perks.map((p, i) => (
          <li key={p} className="seat-perk flex items-center gap-2.5 text-[14.5px] text-ink-2" style={{ "--i": i } as CSSProperties}>
            <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full text-white" style={{ background: seat }}>
              <Check className="size-3" strokeWidth={3} />
            </span>
            {p}
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={!open}
        onClick={onChoose}
        className="seat-btn mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-bg transition active:scale-[0.98] disabled:bg-surface-2 disabled:text-ink-3"
      >
        {open ? (
          <>
            {picked ? "Picked, see below" : "Choose this seat"} <ArrowRight className="seat-arrow size-4" />
          </>
        ) : (
          "Opens soon"
        )}
      </button>
    </article>
  );
}

/** A little gold rupee coin that flips over */
function Coin() {
  return (
    <span aria-hidden className="[perspective:200px]">
      <span className="seat-coin grid size-8 place-items-center rounded-full border-2 border-ink bg-[#ffc25c] text-[15px] font-bold text-[#161615] shadow-[2px_2px_0_var(--color-ink)]">
        ₹
      </span>
    </span>
  );
}

/** A coffee cup with steam coming off it */
function Cup() {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className="size-8 text-ink">
      <g className="seat-steam" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 9q-2-2.5 0-5" />
        <path d="M18 9q-2-2.5 0-5" />
      </g>
      <path d="M6 12h18v7a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7Z" fill="var(--lavender)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 14h1.5a3 3 0 0 1 0 6H24" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
