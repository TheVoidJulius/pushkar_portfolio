"use client";

/*
 * Adapted from WritingUnderline by Aditya Ojha
 * (github.com/AdityaKodez/adityaojha), MIT License. See THIRD_PARTY_NOTICES.md.
 * Changes: a wobblier hand-drawn stroke in the accent colour, a second
 * "double underline" variant, and reduced-motion support.
 */

import { motion, useReducedMotion } from "motion/react";

const PATHS = {
  line: ["M2 4.5 C 30 2, 70 6, 110 3.6 S 175 2.2, 198 4"],
  double: ["M2 3.2 C 40 1.6, 120 4.6, 198 2.6", "M6 6.4 C 60 5, 140 7.2, 194 5.6"],
};

/** Underlines its words with a quick crayon stroke when they scroll into view. */
export function Scribble({ children, delay = 0.35, variant = "line" }: { children: React.ReactNode; delay?: number; variant?: keyof typeof PATHS }) {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg aria-hidden className="pointer-events-none absolute -bottom-[0.14em] left-0 h-[0.32em] w-full overflow-visible text-accent" viewBox="0 0 200 8" preserveAspectRatio="none">
        {PATHS[variant].map((d, i) => (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 0.9 : 0 }}
            whileInView={{ pathLength: 1, opacity: 0.9 }}
            viewport={{ once: true, amount: 0.8 }}
            transition={{ duration: 0.5, delay: delay + i * 0.22, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </svg>
    </span>
  );
}
