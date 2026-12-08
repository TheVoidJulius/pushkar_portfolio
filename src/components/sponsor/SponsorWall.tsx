"use client";
/* eslint-disable @next/next/no-img-element -- sponsor logos from storage */

/**
 * The wall of people who took a seat: square tiles that hop when you point at
 * them, one tooltip that glides between them, and a tile for taking a seat.
 * Inspired by the sponsor tiles on Aditya Ojha's site (MIT, see THIRD_PARTY_NOTICES.md).
 */

import { Heart, Plus } from "lucide-react";
import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import type { Sponsor } from "@/lib/types";

const TINTS = ["bg-accent-soft text-accent-text", "bg-lavender-soft text-lavender", "bg-mint-soft text-mint", "bg-surface-2 text-ink-2"];

type Tip = { id: string; label: string; note?: string; x: number };

/** The "take a seat" tile either runs `onTakeSeat` or links to `seatHref` (a page on this site). */
export function SponsorWall({
  sponsors,
  onTakeSeat,
  seatHref,
  seatNote,
}: {
  sponsors: Sponsor[];
  onTakeSeat?: () => void;
  seatHref?: string;
  /** The prices, shown under "Take a seat" */
  seatNote?: string;
}) {
  const wallRef = useRef<HTMLUListElement>(null);
  const tipId = useId();
  const [tip, setTip] = useState<Tip | null>(null);

  const show = useCallback((id: string, label: string, el: HTMLElement, note?: string) => {
    const wall = wallRef.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (wall) setTip({ id, label, note, x: r.left - wall.left + r.width / 2 });
  }, []);
  const hide = useCallback(() => setTip(null), []);

  return (
    <div className="relative">
      <div
        id={tipId}
        role="tooltip"
        className={`pointer-events-none absolute -top-3 left-0 z-10 max-w-60 -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-center text-[13px] text-bg shadow-[var(--shadow-md)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${tip ? "opacity-100" : "opacity-0"}`}
        style={{ transform: `translateX(${tip?.x ?? 0}px) translate(-50%, -100%)` }}
      >
        <span className="block font-medium">{tip?.label}</span>
        {tip?.note && <span className="mt-0.5 block text-[12px] opacity-70">{tip.note}</span>}
      </div>

      <ul ref={wallRef} className="flex flex-wrap gap-3" onPointerLeave={hide}>
        {sponsors.map((s, i) => (
          <Tile key={s.id} id={s.id} label={s.name} note={s.note || undefined} href={s.url ?? undefined} onShow={show} onHide={hide} describedBy={tip?.id === s.id ? tipId : undefined}>
            <span className={`grid size-full place-items-center overflow-hidden rounded-2xl text-[20px] font-semibold ring-1 ring-line ${TINTS[i % TINTS.length]}`}>
              {s.logo_url ? <img src={s.logo_url} alt="" loading="lazy" className="size-full object-cover" /> : s.name.slice(0, 1).toUpperCase()}
            </span>
          </Tile>
        ))}
        <Tile id="take-a-seat" label="Take a seat" note={seatNote} href={seatHref} internal onClick={onTakeSeat} onShow={show} onHide={hide} describedBy={tip?.id === "take-a-seat" ? tipId : undefined}>
          <span className="relative grid size-full place-items-center rounded-2xl border-2 border-dashed border-line-strong text-ink-3">
            <Plus className="size-6" />
            <span className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-accent text-accent-ink shadow-[var(--shadow-sm)]">
              <Heart className="size-3 fill-current" />
            </span>
          </span>
        </Tile>
      </ul>
    </div>
  );
}

function Tile({
  id,
  label,
  note,
  href,
  internal,
  onClick,
  onShow,
  onHide,
  describedBy,
  children,
}: {
  id: string;
  label: string;
  note?: string;
  href?: string;
  /** A link within the site: same tab */
  internal?: boolean;
  onClick?: () => void;
  onShow: (id: string, label: string, el: HTMLElement, note?: string) => void;
  onHide: () => void;
  describedBy?: string;
  children: ReactNode;
}) {
  const [active, setActive] = useState(false);
  const [pressed, setPressed] = useState(false);
  const motion = pressed
    ? "motion-safe:scale-95 motion-safe:rotate-3"
    : active
      ? "motion-safe:-translate-y-1.5 motion-safe:scale-110 motion-safe:-rotate-6"
      : "";
  const events = {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === "touch") return;
      setActive(true);
      onShow(id, label, e.currentTarget, note);
    },
    onPointerLeave: () => {
      setActive(false);
      setPressed(false);
    },
    onPointerDown: () => setPressed(true),
    onPointerUp: () => setPressed(false),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      setActive(true);
      onShow(id, label, e.currentTarget, note);
    },
    onBlur: () => {
      setActive(false);
      onHide();
    },
  };
  const inner = <span className={`block size-full transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] motion-reduce:transition-none ${motion}`}>{children}</span>;
  const cls = "block size-16 rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  return (
    <li className="shrink-0">
      {href ? (
        <a href={href} {...(internal ? {} : { target: "_blank", rel: "noreferrer" })} aria-label={internal ? `${label}: ${note ?? ""}` : label} aria-describedby={describedBy} className={cls} {...events}>
          {inner}
        </a>
      ) : onClick ? (
        <button type="button" aria-label={`${label}: ${note ?? ""}`} aria-describedby={describedBy} className={cls} onClick={onClick} {...events}>
          {inner}
        </button>
      ) : (
        <span role="img" tabIndex={0} aria-label={label} aria-describedby={describedBy} className={cls} {...events}>
          {inner}
        </span>
      )}
    </li>
  );
}
