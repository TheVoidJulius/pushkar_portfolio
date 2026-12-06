"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2 } from "lucide-react";
import { type ButtonHTMLAttributes, useState } from "react";

type State = "idle" | "loading" | "done";

export type PressButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children"> & {
  /** Runs on press. The button shows a spinner until it resolves. */
  onPress?: () => Promise<unknown> | unknown;
  label?: string;
  doneLabel?: string;
  /** How long the confirmation stays before resetting (ms). */
  resetAfter?: number;
};

/** A beveled button that flips from label, to spinner, to a confirmation. */
export function PressButton({ onPress, label = "Deploy", doneLabel = "Deployed", resetAfter = 1800, className = "", disabled, ...props }: PressButtonProps) {
  const [state, setState] = useState<State>("idle");

  const press = async () => {
    if (state !== "idle") return;
    setState("loading");
    try {
      await onPress?.();
      setState("done");
      setTimeout(() => setState("idle"), resetAfter);
    } catch {
      setState("idle");
    }
  };

  return (
    <button
      type="button"
      onClick={press}
      disabled={disabled || state === "loading"}
      aria-live="polite"
      className={`relative inline-flex h-11 min-w-36 items-center justify-center overflow-hidden rounded-xl border border-zinc-900 bg-gradient-to-b from-zinc-700 to-zinc-900 px-5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_0_#18181b,0_4px_10px_-2px_rgba(0,0,0,0.4)] transition-[transform,box-shadow] active:translate-y-[2px] active:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_0_0_#18181b,0_1px_4px_-1px_rgba(0,0,0,0.4)] disabled:cursor-wait dark:border-zinc-300 dark:from-white dark:to-zinc-200 dark:text-zinc-900 dark:shadow-[inset_0_1px_0_white,0_2px_0_#a1a1aa,0_4px_10px_-2px_rgba(0,0,0,0.6)] ${className}`}
      {...props}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          initial={{ y: 18, opacity: 0, filter: "blur(4px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: -18, opacity: 0, filter: "blur(4px)" }}
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className="flex items-center gap-2"
        >
          {state === "loading" && <Loader2 className="size-4 animate-spin" aria-label="Working" />}
          {state === "done" && (
            <>
              <Check className="size-4" /> {doneLabel}
            </>
          )}
          {state === "idle" && label}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
