"use client";

import { useEffect, useState } from "react";
import { MomoHead } from "../momo/MomoHead";
import type { Expression } from "../momo/three/MomoRenderer";

const LOOKS: Expression[] = ["confused", "thinking", "curious", "surprised"];
const LINES = ["hmm, this page isn't here.", "let me think...", "did it roll under the couch?", "oh! the home page is that way."];

/** Mikuro, puzzled, for the 404 page. Click her and she keeps looking. */
export function LostMikuro() {
  const [i, setI] = useState(0);
  // She wanders through her looks on her own too, slowly
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1) % LOOKS.length), 4200);
    return () => clearInterval(id);
  }, [i]);
  return (
    <button
      type="button"
      onClick={() => setI((n) => (n + 1) % LOOKS.length)}
      className="group flex flex-col items-center gap-3 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-accent"
      aria-label="Poke Mikuro"
    >
      <MomoHead expression={LOOKS[i]} className="size-56 sm:size-64" label="Mikuro, looking for the missing page" />
      <span aria-live="polite" className="font-hand text-[22px] text-ink-2 transition group-hover:text-ink">
        {LINES[i]}
      </span>
    </button>
  );
}
