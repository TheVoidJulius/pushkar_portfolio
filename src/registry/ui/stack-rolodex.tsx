"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * "I build with ___": a pill that rolls through a list like a rolodex,
 * with depth, blur and a soft edge fade. Pauses on hover.
 */
export function StackRolodex({
  prefix = "I build with",
  items = ["Next.js", "TypeScript", "Three.js", "Supabase", "Tailwind", "Claude"],
  interval = 1600,
}: {
  prefix?: string;
  items?: string[];
  interval?: number;
}) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (paused || items.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % items.length), interval);
    return () => clearInterval(id);
  }, [paused, items.length, interval]);

  return (
    <p
      className="flex flex-wrap items-center gap-2 text-lg text-zinc-600 dark:text-zinc-400"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {prefix}
      <span
        className="relative inline-grid h-10 min-w-32 overflow-hidden rounded-full border border-zinc-200 bg-white px-4 shadow-sm [perspective:400px] dark:border-zinc-800 dark:bg-zinc-900"
        style={{ maskImage: "linear-gradient(to bottom, transparent, black 30%, black 70%, transparent)" }}
        aria-live="polite"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={items[i]}
            className="col-start-1 row-start-1 grid place-items-center font-medium text-zinc-900 dark:text-white"
            initial={reduce ? { opacity: 0 } : { rotateX: -90, y: 22, opacity: 0, filter: "blur(3px)" }}
            animate={{ rotateX: 0, y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={reduce ? { opacity: 0 } : { rotateX: 90, y: -22, opacity: 0, filter: "blur(3px)" }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
          >
            {items[i]}
          </motion.span>
        </AnimatePresence>
      </span>
    </p>
  );
}
