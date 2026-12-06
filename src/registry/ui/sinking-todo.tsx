"use client";

import { motion } from "motion/react";
import { Check, Plus } from "lucide-react";
import { useState } from "react";

type Todo = { id: number; text: string; done: boolean };

const START: Todo[] = [
  { id: 1, text: "Write the README", done: false },
  { id: 2, text: "Record the demo video", done: false },
  { id: 3, text: "Ship v1", done: false },
  { id: 4, text: "Buy the domain", done: true },
];

/** A todo list where finished items sink smoothly to the bottom. */
export function SinkingTodo({ initial = START }: { initial?: Todo[] }) {
  const [todos, setTodos] = useState(initial);
  const [draft, setDraft] = useState("");
  // Open items first, done items after, each keeping their own order
  const ordered = [...todos.filter((t) => !t.done), ...todos.filter((t) => t.done)];
  const left = todos.filter((t) => !t.done).length;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setTodos((ts) => [{ id: Date.now(), text, done: false }, ...ts]);
    setDraft("");
  };

  return (
    <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">Today</p>
        <p className="text-xs text-zinc-500 tabular-nums">{left} left</p>
      </div>
      <ul className="space-y-1">
        {ordered.map((t) => (
          <motion.li key={t.id} layout transition={{ type: "spring", stiffness: 420, damping: 34 }}>
            <button
              type="button"
              onClick={() => setTodos((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              aria-pressed={t.done}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition hover:bg-zinc-50 dark:hover:bg-zinc-900"
            >
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-md border transition-colors ${
                  t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 dark:border-zinc-700"
                }`}
              >
                {t.done && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={`relative transition-colors ${t.done ? "text-zinc-400" : "text-zinc-800 dark:text-zinc-200"}`}>
                {t.text}
                <motion.span
                  className="absolute top-1/2 left-0 h-px bg-current"
                  initial={false}
                  animate={{ width: t.done ? "100%" : "0%" }}
                  transition={{ duration: 0.25 }}
                />
              </span>
            </button>
          </motion.li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex items-center gap-2 rounded-xl bg-zinc-50 px-3 dark:bg-zinc-900">
        <Plus className="size-4 text-zinc-400" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a task"
          aria-label="New task"
          className="h-10 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
        />
      </form>
    </div>
  );
}
