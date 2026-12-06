"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "lucide-react";
import { useEffect, useId, useState } from "react";

const MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const;
type Manager = (typeof MANAGERS)[number];
const STORAGE_KEY = "copy-command:pm";

/** Turns an `npx …` command into each package manager's equivalent. */
export function commandFor(pm: Manager, npx: string) {
  const rest = npx.replace(/^npx\s+/, "");
  return { npm: `npx ${rest}`, pnpm: `pnpm dlx ${rest}`, yarn: `yarn dlx ${rest}`, bun: `bunx --bun ${rest}` }[pm];
}

/**
 * An install command with npm / pnpm / yarn / bun tabs and one-click copy.
 * The chosen package manager is remembered (and shared between instances).
 */
export function CopyCommand({ command, className = "" }: { command: string; className?: string }) {
  const [pm, setPm] = useState<Manager>("npm");
  const [copied, setCopied] = useState(false);
  const tabId = useId(); // each instance animates its own underline

  useEffect(() => {
    const read = () => {
      const saved = localStorage.getItem(STORAGE_KEY) as Manager | null;
      if (saved && MANAGERS.includes(saved)) setPm(saved);
    };
    read();
    window.addEventListener("copy-command:pm", read);
    return () => window.removeEventListener("copy-command:pm", read);
  }, []);

  const choose = (m: Manager) => {
    setPm(m);
    localStorage.setItem(STORAGE_KEY, m);
    window.dispatchEvent(new Event("copy-command:pm"));
  };

  const text = commandFor(pm, command);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className={`overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 ${className}`}>
      <div role="tablist" aria-label="Package manager" className="flex gap-1 border-b border-zinc-200 px-2 pt-2 dark:border-zinc-800">
        {MANAGERS.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={pm === m}
            onClick={() => choose(m)}
            className={`relative px-3 pb-2 font-mono text-xs transition ${pm === m ? "text-zinc-900 dark:text-white" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"}`}
          >
            {m}
            {pm === m && <motion.span layoutId={`${tabId}-tab`} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-current" />}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <code className="flex-1 overflow-x-auto font-mono text-[13px] whitespace-nowrap text-zinc-800 dark:text-zinc-200">
          <span className="select-none text-zinc-400">$ </span>
          {text}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy command"}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(copied)} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.12 }}>
              {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </div>
  );
}
