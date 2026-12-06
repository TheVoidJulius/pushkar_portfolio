"use client";

import { AnimatePresence, motion } from "motion/react";
import { SmilePlus } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";

const DEFAULT_EMOJIS = ["👍", "🔥", "😂", "🎉", "👀", "❤️"];

type Counts = Record<string, number>;

const CHANGE = "emoji-reactions:change";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE, cb);
  };
};

/**
 * GitHub-style reactions: pick from a popover, tap a pill to toggle yours.
 * Spring feedback on every change; your picks are saved per `storageKey`.
 */
export function EmojiReactions({
  storageKey = "reactions",
  initial = { "👍": 4, "🔥": 2 },
  emojis = DEFAULT_EMOJIS,
}: {
  storageKey?: string;
  initial?: Counts;
  emojis?: string[];
}) {
  const [open, setOpen] = useState(false);
  // The visitor's own picks live in localStorage (empty on the server)
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(storageKey) ?? "[]", () => "[]");
  const mine = useMemo<string[]>(() => {
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }, [raw]);

  const toggle = (e: string) => {
    const next = mine.includes(e) ? mine.filter((x) => x !== e) : [...mine, e];
    localStorage.setItem(storageKey, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE));
    setOpen(false);
  };

  const counts: Counts = { ...initial };
  for (const e of mine) counts[e] = (counts[e] ?? 0) + 1;
  const shown = emojis.filter((e) => counts[e]);

  return (
    <div className="relative flex flex-wrap items-center gap-1.5">
      <AnimatePresence initial={false}>
        {shown.map((e) => {
          const active = mine.includes(e);
          return (
            <motion.button
              key={e}
              layout
              type="button"
              onClick={() => toggle(e)}
              aria-pressed={active}
              aria-label={`${e} ${counts[e]}`}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              whileTap={{ scale: 0.88 }}
              transition={{ type: "spring", stiffness: 600, damping: 26 }}
              className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-sm transition-colors ${
                active
                  ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              <span>{e}</span>
              <motion.span key={counts[e]} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="tabular-nums text-xs">
                {counts[e]}
              </motion.span>
            </motion.button>
          );
        })}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Add reaction"
        aria-expanded={open}
        className="grid size-8 place-items-center rounded-full border border-dashed border-zinc-300 text-zinc-500 transition hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-white"
      >
        <SmilePlus className="size-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="absolute top-full left-0 z-10 mt-2 flex gap-0.5 rounded-full border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
          >
            {emojis.map((e, i) => (
              <motion.button
                key={e}
                type="button"
                role="menuitem"
                onClick={() => toggle(e)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.025 } }}
                whileHover={{ scale: 1.3, y: -3 }}
                className={`grid size-8 place-items-center rounded-full text-lg ${mine.includes(e) ? "bg-sky-100 dark:bg-sky-900" : ""}`}
                aria-label={`React with ${e}`}
              >
                {e}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
