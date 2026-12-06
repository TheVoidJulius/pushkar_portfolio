"use client";

import { Bot, Check, FileText } from "lucide-react";
import { useState } from "react";
import { CopyCommand } from "@/registry/ui/copy-command";
import { Demo } from "@/registry/demos";

export { CopyCommand, Demo };

/** A framed live preview. */
export function Preview({ name, tall = false }: { name: string; tall?: boolean }) {
  return (
    <div
      className={`grid place-items-center rounded-[20px] bg-surface p-6 [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:16px_16px] ${
        tall ? "min-h-[360px]" : "min-h-[240px]"
      }`}
    >
      <Demo name={name} />
    </div>
  );
}

/** "Copy prompt for your agent" and "Open Markdown docs". */
export function AgentButtons({ docsHref }: { docsHref: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const md = await fetch(docsHref).then((r) => r.text());
    await navigator.clipboard.writeText(`Add this component to my project. Follow these docs exactly:\n\n${md}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={copy} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-medium text-bg transition hover:opacity-90">
        {copied ? <Check className="size-4" /> : <Bot className="size-4" />} {copied ? "Prompt copied" : "Copy prompt for your AI agent"}
      </button>
      <a href={docsHref} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[14px] transition hover:bg-surface-2">
        <FileText className="size-4" /> Markdown docs
      </a>
    </div>
  );
}
