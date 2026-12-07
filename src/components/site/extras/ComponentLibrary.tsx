"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Code2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { lockScroll } from "@/lib/scroll";
import data from "@/registry/registry.json";
import { AgentButtons, CopyCommand, Preview } from "../library/LibraryClient";
import { CodeBlock } from "../library/CodeBlock";
import { FadeUp, SectionPill } from "../Chrome";
import { Scribble } from "../Scribble";

type Item = { name: string; title: string; description: string; dependencies: string[]; tags: string[]; isNew?: boolean };
const ITEMS = data.items as Item[];
const install = (origin: string, name: string) => `npx shadcn@latest add ${origin}/r/${name}.json`;

/** Source files are only needed once a drawer opens, so they load on demand. */
function useSource(name: string | null) {
  const [sources, setSources] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (name && !sources) import("@/registry/sources.generated").then((m) => setSources(m.SOURCES));
  }, [name, sources]);
  return name && sources ? (sources[name] ?? "") : null;
}

function Drawer({ item, origin, onClose }: { item: Item; origin: string; onClose: () => void }) {
  const source = useSource(item.name);
  const exp = source?.match(/export function (\w+)/)?.[1] ?? "Component";

  useEffect(() => {
    lockScroll(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      lockScroll(false);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <motion.div className="fixed inset-0 z-[60] flex justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="component-drawer-title"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 36 }}
        data-lenis-prevent
        className="relative h-full w-full max-w-2xl overflow-y-auto overscroll-contain bg-bg p-6 shadow-[var(--shadow-lg)] md:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="component-drawer-title" className="font-display text-[32px] leading-tight tracking-tight">
              {item.title}
            </h3>
            <p className="mt-2 text-[15.5px] text-ink-2">{item.description}</p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-full bg-surface transition hover:bg-surface-2">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-6">
          <Preview name={item.name} tall />
        </div>

        <h4 className="mt-10 text-[17px] font-semibold tracking-tight">Install</h4>
        <div className="mt-3">
          <CopyCommand command={install(origin, item.name)} />
        </div>
        <p className="mt-3 text-[14px] text-ink-3">
          Or copy the source into <code className="font-mono">components/ui/{item.name}.tsx</code> and install{" "}
          <code className="font-mono">{item.dependencies.join(" ")}</code>.
        </p>
        <div className="mt-5">
          <AgentButtons docsHref={`/components/${item.name}/docs.md`} />
        </div>

        <h4 className="mt-10 text-[17px] font-semibold tracking-tight">Usage</h4>
        <div className="mt-3">
          <CodeBlock filename="example.tsx" code={`import { ${exp} } from "@/components/ui/${item.name}";\n\nexport default function Example() {\n  return <${exp} />;\n}\n`} />
        </div>

        <h4 className="mt-10 text-[17px] font-semibold tracking-tight">Source</h4>
        <div className="mt-3">
          {source === null ? (
            <div className="h-40 animate-pulse rounded-[20px] bg-surface" />
          ) : (
            <CodeBlock filename={`components/ui/${item.name}.tsx`} code={source} />
          )}
        </div>
      </motion.aside>
    </motion.div>
  );
}

/** Free React components with live demos; details open in a drawer, not a new page. */
export function ComponentLibrary({ origin, n }: { origin: string; n: number }) {
  const [open, setOpen] = useState<Item | null>(null);

  // Deep link: /#components/<name> opens that component
  useEffect(() => {
    const fromHash = () => {
      const name = location.hash.match(/^#components\/([\w-]+)/)?.[1];
      const hit = name && ITEMS.find((i) => i.name === name);
      if (hit) {
        setOpen(hit);
        document.getElementById("components")?.scrollIntoView();
      }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const show = useCallback((item: Item | null) => {
    setOpen(item);
    history.replaceState(null, "", item ? `#components/${item.name}` : "#components");
  }, []);
  const close = useCallback(() => show(null), [show]);

  return (
    <section id="components" aria-labelledby="components-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-5 text-center">
        <h2 id="components-title">
          <SectionPill n={n}>Components</SectionPill>
        </h2>
        <p className="font-display text-[34px] leading-tight tracking-tight md:text-[44px]">drop in. customise. <Scribble>ship.</Scribble></p>
        <p className="max-w-lg text-ink-3">Little React components I built for my own projects. Live demos, one-command install with the shadcn CLI, and docs your AI agent can follow.</p>
        <div className="w-full max-w-lg text-left">
          <CopyCommand command={install(origin, ITEMS[0].name)} />
        </div>
      </FadeUp>

      <ul className="mx-auto mt-14 grid max-w-5xl gap-4 md:grid-cols-2">
        {ITEMS.map((item, i) => (
          <li key={item.name}>
            <FadeUp delay={(i % 2) * 0.06} className="flex h-full flex-col">
              <Preview name={item.name} />
              <button type="button" onClick={() => show(item)} className="group mt-3 flex items-start justify-between gap-3 rounded-2xl px-1 py-1 text-left">
                <span>
                  <span className="flex items-center gap-2 text-[16px] font-medium">
                    {item.title}
                    {item.isNew && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] text-accent-text">New</span>}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-ink-3">{item.description}</span>
                </span>
                <span className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-[13px] text-ink-2 transition group-hover:bg-surface-2 group-hover:text-ink">
                  <Code2 className="size-3.5" /> Code
                </span>
              </button>
            </FadeUp>
          </li>
        ))}
      </ul>
      <p className="mt-10 text-center text-[14px] text-ink-3">
        The whole registry as JSON:{" "}
        <a href="/r/registry.json" target="_blank" className="inline-flex items-center gap-0.5 font-mono underline underline-offset-4 hover:text-ink">
          /r/registry.json <ArrowUpRight className="size-3.5" />
        </a>
      </p>

      <AnimatePresence>{open && <Drawer key={open.name} item={open} origin={origin} onClose={close} />}</AnimatePresence>
    </section>
  );
}
