"use client";

import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import type { SponsorClaimInput } from "@/lib/validation";

const inputCls =
  "w-full rounded-xl border border-transparent bg-bg px-3.5 py-2.5 text-[15px] text-ink outline-none transition placeholder:text-ink-3 focus:border-ink/40 aria-[invalid=true]:border-accent";

type Key = "name" | "url" | "logo_url" | "note" | "contact";
const empty: Required<Omit<SponsorClaimInput, "plan">> = { name: "", url: "", logo_url: "", note: "", contact: "", website: "" };

/** "Already paid? Claim your seat": name, link, logo; arrives as a draft for the owner. */
export function SponsorClaim({
  onName,
  onSent,
  contactLabel,
  plan,
}: { onName?: (name: string) => void; onSent?: () => void; contactLabel?: string; plan?: "india" | "intl" } = {}) {
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [serverError, setServerError] = useState("");
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
    if (k === "name") onName?.(e.target.value);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { SponsorClaimSchema } = await import("@/lib/validation");
    const parsed = SponsorClaimSchema.safeParse({ ...v, plan });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ name: f.name?.[0], url: f.url?.[0], logo_url: f.logo_url?.[0], note: f.note?.[0], contact: f.contact?.[0] });
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/sponsor/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setStatus("sent");
      setV(empty);
      onSent?.();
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
          <p className="font-medium">Seat claimed. Thank you!</p>
          <p className="mt-1 text-[14.5px] text-ink-3">Once I&apos;ve matched it to the payment, your name goes up on the site.</p>
        </div>
      </div>
    );
  }

  const field = (k: Key, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`sc-${k}`} className="mb-1.5 block text-[14px]">
        {label}
      </label>
      <input id={`sc-${k}`} value={v[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} className={inputCls} {...props} />
      {errors[k] && (
        <p role="alert" className="mt-1 text-[13px] text-accent-text">
          {errors[k]}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="relative space-y-4" aria-label="Claim your seat">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Name to show", { autoComplete: "name", placeholder: "Jamie Rivera" })}
        {field("url", "Your link (optional)", { type: "url", placeholder: "https://" })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("logo_url", "Logo or avatar image link (optional)", { type: "url", placeholder: "https://…/logo.png" })}
        {field(
          "contact",
          contactLabel ?? "UPI transaction ID (UTR) or the email you paid with",
          plan === "india"
            ? { inputMode: "numeric", autoComplete: "off", maxLength: 16, placeholder: "12 digits, e.g. 412345678901" }
            : { placeholder: "Only I see this" },
        )}
      </div>
      {field("note", "A short note (optional)", { maxLength: 300, placeholder: "Shown when someone hovers your seat" })}
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="sc-website">Website</label>
        <input id="sc-website" tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} />
      </div>
      {status === "error" && (
        <p role="alert" className="rounded-2xl bg-accent-soft px-4 py-3 text-[14px] text-accent-text">
          {serverError}
        </p>
      )}
      <button type="submit" disabled={status === "sending"} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90 disabled:opacity-60">
        {status === "sending" && <Loader2 className="size-4 animate-spin" />} Claim my seat
      </button>
    </form>
  );
}
