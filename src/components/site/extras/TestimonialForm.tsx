"use client";

import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import type { TestimonialSubmitInput } from "@/lib/validation";

const inputCls =
  "w-full rounded-xl border border-transparent bg-bg px-3.5 py-2.5 text-[15px] text-ink outline-none transition placeholder:text-ink-3 focus:border-ink/40 aria-[invalid=true]:border-accent";

type Key = "quote" | "name" | "role" | "source_url" | "contact";
const empty: Required<TestimonialSubmitInput> = { quote: "", name: "", role: "", source_url: "", contact: "", website: "" };
const MAX = 1200;

/** "Worked with me? Write a testimonial": it arrives as a draft the owner reviews before it goes up. */
export function TestimonialForm() {
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [serverError, setServerError] = useState("");
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { TestimonialSubmitSchema } = await import("@/lib/validation");
    const parsed = TestimonialSubmitSchema.safeParse(v);
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ quote: f.quote?.[0], name: f.name?.[0], role: f.role?.[0], source_url: f.source_url?.[0], contact: f.contact?.[0] });
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/testimonials/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setStatus("sent");
      setV(empty);
    } catch (err) {
      setStatus("error");
      setServerError(err instanceof Error ? err.message : "Something went wrong.");
    }
  };

  if (status === "sent") {
    return (
      <div role="status" className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint text-bg">
          <Check className="size-5" />
        </span>
        <div>
          <p className="font-medium">Thank you, that means a lot.</p>
          <p className="mt-1 text-[14.5px] text-ink-3">I read every one. Yours goes up here once I&apos;ve seen it.</p>
        </div>
      </div>
    );
  }

  const error = (k: Key) =>
    errors[k] && (
      <p role="alert" className="mt-1 text-[13px] text-accent-text">
        {errors[k]}
      </p>
    );

  const field = (k: Exclude<Key, "quote">, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`tf-${k}`} className="mb-1.5 block text-[14px]">
        {label}
      </label>
      <input id={`tf-${k}`} value={v[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} className={inputCls} {...props} />
      {error(k)}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="relative space-y-4 text-left" aria-label="Write a testimonial">
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="tf-quote" className="text-[14px]">
            What was it like working with me?
          </label>
          <span className={`font-mono text-[12px] ${v.quote.length > MAX ? "text-accent-text" : "text-ink-3"}`}>
            {v.quote.length}/{MAX}
          </span>
        </div>
        <textarea
          id="tf-quote"
          rows={4}
          value={v.quote}
          onChange={set("quote")}
          aria-invalid={Boolean(errors.quote)}
          className={`${inputCls} resize-y`}
          placeholder="The project, what I did, how it went…"
        />
        {error("quote")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Your name", { autoComplete: "name", placeholder: "Jamie Rivera" })}
        {field("role", "Role (optional)", { autoComplete: "organization-title", placeholder: "Teammate at HackIIITD" })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("source_url", "LinkedIn or profile link (optional)", { type: "url", placeholder: "https://linkedin.com/in/…" })}
        {field("contact", "Email (optional, only I see it)", { type: "email", autoComplete: "email", placeholder: "So I can say thanks" })}
      </div>
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="tf-website">Website</label>
        <input id="tf-website" tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} />
      </div>
      {status === "error" && (
        <p role="alert" className="rounded-2xl bg-accent-soft px-4 py-3 text-[14px] text-accent-text">
          {serverError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" disabled={status === "sending"} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90 disabled:opacity-60">
          {status === "sending" && <Loader2 className="size-4 animate-spin" />} Send it
        </button>
        <p className="text-[13px] text-ink-3">It shows up here after I&apos;ve read it.</p>
      </div>
    </form>
  );
}
