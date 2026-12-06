"use client";

import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";

/**
 * Tiny TSX highlighter: comments, strings, keywords, JSX tags, numbers.
 * Good enough for docs; no dependency, runs once per render.
 */
const RULES: [RegExp, string][] = [
  [/^(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/, "text-ink-3 italic"],
  [/^("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)/, "text-[#0a7d5a] dark:text-[#7ee2b8]"],
  [/^<\/?[A-Za-z][\w.]*/, "text-[#b4237a] dark:text-[#ff8ad0]"],
  [/^\b(import|from|export|default|function|return|const|let|var|if|else|for|of|in|type|await|async|new|try|catch|throw|typeof|as|extends|null|undefined|true|false)\b/, "text-[#6d28d9] dark:text-[#c4a7ff]"],
  [/^\b\d[\d_.]*\b/, "text-[#c2410c] dark:text-[#ffb27a]"],
];

function tokenize(code: string) {
  const out: { t: string; c?: string }[] = [];
  let rest = code;
  let plain = "";
  outer: while (rest.length) {
    for (const [re, c] of RULES) {
      const m = re.exec(rest);
      if (m) {
        if (plain) out.push({ t: plain });
        plain = "";
        out.push({ t: m[0], c });
        rest = rest.slice(m[0].length);
        continue outer;
      }
    }
    // Consume a whole identifier at once so keywords inside names don't match
    const word = /^[A-Za-z_$][\w$]*/.exec(rest);
    const take = word ? word[0] : rest[0];
    plain += take;
    rest = rest.slice(take.length);
  }
  if (plain) out.push({ t: plain });
  return out;
}

export function CodeBlock({ code, filename, maxHeight = 520 }: { code: string; filename?: string; maxHeight?: number }) {
  const [copied, setCopied] = useState(false);
  const tokens = useMemo(() => tokenize(code), [code]);
  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <div className="overflow-hidden rounded-[20px] bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <span className="truncate font-mono text-[12.5px] text-ink-3">{filename}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] text-ink-3 transition hover:bg-surface-2 hover:text-ink"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? <Check className="size-3.5 text-mint" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-auto p-4 font-mono text-[12.5px] leading-[1.65]" style={{ maxHeight }}>
        <code>
          {tokens.map((tk, i) =>
            tk.c ? (
              <span key={i} className={tk.c}>
                {tk.t}
              </span>
            ) : (
              tk.t
            ),
          )}
        </code>
      </pre>
    </div>
  );
}
