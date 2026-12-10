import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import "./sponsor.css";

const WAVE = "M0 10 Q 12.5 4 25 10 T 50 10 T 75 10 T 100 10 V 40 H 0 Z";

/**
 * The way from the home page to /sponsor: a ticket with two little Mikuro passes
 * that fan out when you point at it, a perforated stub and a ring of colour that
 * runs round the edge.
 */
export function SeatTicket({
  inr,
  abroad,
  className = "",
}: {
  inr: number;
  abroad: string;
  className?: string;
}) {
  return (
    <Link
      href="/sponsor"
      style={{ "--sp-paper": "#fff6e6" } as CSSProperties}
      className={`seat-ticket sp-paper group relative isolate flex items-stretch rounded-[24px] bg-surface ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <span aria-hidden className="seat-ring" />

      {/* The stub, with the two passes */}
      <span
        aria-hidden
        className="relative grid w-[88px] shrink-0 place-items-center py-6 min-[360px]:w-[96px] sm:w-[168px]"
      >
        <span className="relative h-[46px] w-[72px] sm:h-[68px] sm:w-[108px]">
          <MiniPass
            amount={abroad}
            paper="#f6f4ff"
            water="#9e8cff"
            className="is-back"
          />
          <MiniPass
            amount={`₹${inr}`}
            paper="#fff8ec"
            water="#ff8fb1"
            className="is-front"
          />
        </span>
      </span>

      {/* Perforation: notches top and bottom and a dashed line between */}
      <span
        aria-hidden
        className="sp-perf relative w-0 shrink-0 border-l-2 border-dashed border-line-strong"
      >
        <span className="sp-notch absolute -top-[11px] left-0 size-5 -translate-x-1/2 rounded-full bg-bg ring-1 ring-line [clip-path:inset(50%_0_0_0)]" />
        <span className="sp-notch absolute -bottom-[11px] left-0 size-5 -translate-x-1/2 rounded-full bg-bg ring-1 ring-line [clip-path:inset(0_0_50%_0)]" />
      </span>

      <span className="flex min-w-0 flex-1 items-center justify-between gap-2.5 py-5 pr-3 pl-3.5 sm:gap-4 sm:pr-5 sm:pl-7">
        <span className="min-w-0">
          <span className="block text-[11px] font-medium tracking-[0.12em] whitespace-nowrap text-ink-3 uppercase sm:text-[11.5px] sm:tracking-[0.14em]">
            Admit one<span className="hidden sm:inline"> · forever</span>
          </span>
          <span className="mt-1 block font-display text-[21px] leading-tight tracking-tight whitespace-nowrap min-[360px]:text-[24px] sm:text-[28px]">
            Take a seat
          </span>
          {/* On phones the two prices take a line each instead of wrapping mid-way */}
          <span className="mt-1 block text-[13px] leading-snug text-ink-3 min-[360px]:text-[13.5px] sm:text-[14px] sm:leading-normal">
            <span className="block whitespace-nowrap sm:inline">₹{inr} in India</span>
            <span className="hidden sm:inline"> · </span>
            <span className="block whitespace-nowrap sm:inline">{abroad} elsewhere</span>
            <span className="hidden sm:inline"> · one time</span>
          </span>
        </span>
        <span className="seat-go grid size-9 shrink-0 place-items-center rounded-full bg-ink text-bg group-hover:bg-accent group-hover:text-accent-ink sm:size-12">
          <ArrowRight className="size-[18px] sm:size-5" />
        </span>
      </span>
    </Link>
  );
}

function MiniPass({
  amount,
  paper,
  water,
  className,
}: {
  amount: string;
  paper: string;
  water: string;
  className: string;
}) {
  return (
    <span
      className={`mini-pass absolute inset-0 overflow-hidden rounded-[10px] border-2 border-[#161615] font-mono text-[#161615] shadow-[3px_3px_0_#161615] ${className}`}
      style={{ background: paper }}
    >
      <span className="mini-water absolute inset-x-0 bottom-0 h-[46%] overflow-hidden">
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="block">
          <path
            d={WAVE}
            fill={water}
            stroke="#161615"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </span>
      <span className="absolute top-[10%] left-[10%] flex items-center gap-1 text-[7px] font-bold tracking-[0.1em] uppercase sm:text-[8px]">
        <svg viewBox="0 0 24 16" width="12" height="8" fill="#161615">
          <path d="M2 15 4 2l6 6h4l6-6 2 13Z" />
        </svg>
        Mikuro
      </span>
      <span className="absolute bottom-[10%] left-[12%] text-[11px] leading-none font-bold sm:left-[10%] sm:text-[15px]">
        {amount}
      </span>
    </span>
  );
}
