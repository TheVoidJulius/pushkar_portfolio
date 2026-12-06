"use client";

/*
 * Hand-drawn crayon stickers from trazo-stickers (MIT, by Aditya Ojha,
 * trazo.akoder.xyz). Only the package's original artwork is used here.
 */

import type { ComponentType } from "react";
import {
  BookStack,
  CrayonBox,
  CrtMonitor,
  CurlyArrow,
  HeartCat,
  IcedCoffee,
  MapPin,
  MechanicalKeyboard,
  PaperPlane,
  Rocket,
  SpeechBubble,
  Trophy,
  TinyPaperclip,
  type NamedStickerProps,
} from "trazo-stickers";

type Sticker = ComponentType<NamedStickerProps>;

/** One sticker per section, keyed by the section's label. */
const BY_LABEL: Record<string, Sticker> = {
  Home: MapPin,
  Projects: CrtMonitor,
  Work: CrtMonitor,
  Skills: MechanicalKeyboard,
  Experience: Rocket,
  GitHub: Trophy,
  About: HeartCat,
  "What people said": SpeechBubble,
  Testimonials: SpeechBubble,
  Shelf: BookStack,
  Components: CrayonBox,
  Sponsor: IcedCoffee,
  Contact: PaperPlane,
};

/** Shelf tabs and other small spots. */
export const STICKERS = { Trophy, BookStack, TinyPaperclip, MapPin, HeartCat, PaperPlane } satisfies Record<string, Sticker>;

/** The little drawing next to a section's title; tilts on hover. */
export function SectionSticker({ label, size = 26 }: { label: string; size?: number }) {
  const S = BY_LABEL[label];
  if (!S) return null;
  return (
    <span className="inline-grid -my-2 place-items-center transition-transform duration-300 ease-out hover:-rotate-12 hover:scale-110">
      <S size={size} />
    </span>
  );
}

/**
 * A handwritten note in the margin with a crayon arrow pointing at the
 * section, like a sticky comment. Wide screens only, where there is room.
 */
export function MarginNote({ children, side = "right", className = "" }: { children: React.ReactNode; side?: "left" | "right"; className?: string }) {
  const right = side === "right";
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute top-10 hidden w-44 flex-col gap-1 xl:flex ${right ? "right-[4%] items-end text-right" : "left-[4%] items-start text-left"} ${className}`}
    >
      <p className="font-hand text-[22px] leading-[1.05] text-ink-2 -rotate-3">{children}</p>
      <CurlyArrow size={46} color="currentColor" className="text-ink-3" rotate={right ? 100 : -100} style={right ? undefined : { transform: "scaleX(-1)" }} />
    </div>
  );
}/** Handwritten asides, one per section, in Pushkar’s own voice. */
const NOTES: Record<string, string> = {
  Projects: "things I actually shipped",
  Skills: "the toolbox",
  Experience: "where I’ve been",
  GitHub: "every green square = a day I showed up",
  About: "hi, that’s me!",
  "What people said": "kind words I keep",
  Shelf: "go on, pull a book out",
  Components: "free to copy, go wild",
  Sponsor: "keeps the lights on",
};

/**
 * A handwritten aside beside a section’s title, with a crayon arrow curling
 * back at it, like a note scribbled in the margin. Wide screens only.
 */
export function PillNote({ label }: { label: string }) {
  const text = NOTES[label];
  if (!text) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute top-1/2 left-full ml-2 hidden -translate-y-[85%] items-end gap-1 whitespace-nowrap text-ink-3 lg:flex">
      <CurlyArrow size={40} color="currentColor" rotate={-150} />
      <span className="font-hand -mb-1 -rotate-6 text-[22px] leading-none text-ink-2">{text}</span>
    </span>
  );
}
