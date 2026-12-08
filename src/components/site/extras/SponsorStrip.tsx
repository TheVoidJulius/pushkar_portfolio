"use client";
/* eslint-disable @next/next/no-img-element -- sponsor logos from storage */

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, ChevronDown, Coffee, Heart, IndianRupee } from "lucide-react";
import { useState } from "react";
import type { Sponsor, SupportSettings } from "@/lib/types";
import { FadeUp, SectionPill } from "../Chrome";
import { SponsorClaim } from "./SponsorClaim";
import { UpiPay } from "./UpiPay";

export function SponsorAvatar({ s, size = 40 }: { s: Sponsor; size?: number }) {
  const inner = s.logo_url ? (
    <img src={s.logo_url} alt="" loading="lazy" className="h-full w-full object-cover" />
  ) : (
    <span className="text-[14px] font-semibold text-ink-3">{s.name.slice(0, 1).toUpperCase()}</span>
  );
  const cls = "grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 ring-2 ring-bg transition hover:z-10 hover:-translate-y-1";
  const style = { width: size, height: size };
  const title = s.note ? `${s.name}: ${s.note}` : s.name;
  return s.url ? (
    <a href={s.url} target="_blank" rel="noreferrer" title={title} aria-label={title} className={cls} style={style}>
      {inner}
    </a>
  ) : (
    <span title={title} aria-label={title} role="img" className={cls} style={style}>
      {inner}
    </span>
  );
}

const USES = ["Keeps the site ad-free", "Pays for hosting and the domain", "Pays for the AI and voice APIs", "Funds the next experiment"];

/** The whole sponsor story on the home page: the pitch, the seats taken, and the claim form. */
export function SponsorSection({ sponsors, support, n }: { sponsors: Sponsor[]; support: SupportSettings; n: number }) {
  const [claiming, setClaiming] = useState(false);
  const [upi, setUpi] = useState(false);
  if (!support.enabled) return null;
  const inr = support.inr_amount ?? 300;
  const hasUpi = Boolean(support.upi_id);
  const abroad = support.price_label.split("·")[0].trim();
  const claimNow = () => {
    setClaiming(true);
    requestAnimationFrame(() => document.getElementById("sponsor-claim-toggle")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  return (
    <section id="sponsor" aria-labelledby="sponsor-title" className="container-page py-28 md:py-36">
      <FadeUp className="flex flex-col items-center gap-5 text-center">
        <h2 id="sponsor-title">
          <SectionPill n={n}>Sponsor</SectionPill>
        </h2>
        <p className="font-display text-[34px] leading-tight tracking-tight md:text-[44px]">{support.headline}</p>
        {support.blurb && <p className="max-w-xl text-ink-3">{support.blurb}</p>}
      </FadeUp>

      <FadeUp className="mx-auto mt-12 max-w-3xl">
        <div className="relative overflow-hidden rounded-[28px] bg-surface p-6 ring-1 ring-line md:p-8">
          <span aria-hidden className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-[12.5px] tracking-wide text-ink-3 uppercase">One seat</p>
              {hasUpi ? (
                <>
                  <p className="mt-1 text-[32px] font-semibold tracking-tight">
                    ₹{inr} <span className="text-[18px] font-normal text-ink-3">in India · {abroad} elsewhere</span>
                  </p>
                  <p className="text-[14px] text-ink-3">One time. No subscription, no account.</p>
                </>
              ) : (
                <>
                  <p className="mt-1 text-[32px] font-semibold tracking-tight">{support.price_label}</p>
                  <p className="text-[14px] text-ink-3">No subscription. No account.</p>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {hasUpi && (
                <button
                  type="button"
                  onClick={() => setUpi((x) => !x)}
                  aria-expanded={upi}
                  aria-controls="sponsor-upi"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90"
                >
                  <IndianRupee className="size-4" /> Pay ₹{inr} with UPI
                </button>
              )}
              {support.checkout_url ? (
                <a href={support.checkout_url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90">
                  <Heart className="size-4" /> Take a seat <ArrowUpRight className="size-4" />
                </a>
              ) : (
                !hasUpi &&
                !support.coffee_url && <span className="inline-flex h-11 items-center rounded-full bg-surface-2 px-5 text-[14.5px] text-ink-3">Payments open soon</span>
              )}
              {support.coffee_url && (
                <a href={support.coffee_url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-[14.5px] transition hover:bg-surface-2">
                  <Coffee className="size-4" /> {hasUpi ? `${abroad} · Buy me a coffee` : "Buy me a coffee"} <ArrowUpRight className="size-4" />
                </a>
              )}
            </div>
          </div>
          <AnimatePresence initial={false}>
            {hasUpi && upi && (
              <motion.div id="sponsor-upi" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="relative overflow-hidden">
                <div className="mt-6 rounded-[20px] bg-bg p-5">
                  <UpiPay id={support.upi_id!} name={support.upi_name ?? ""} amount={inr} onPaid={claimNow} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <ul className="relative mt-7 grid gap-2 sm:grid-cols-2">
            {USES.map((u) => (
              <li key={u} className="flex items-center gap-2 text-[15px] text-ink-2">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden /> {u}
              </li>
            ))}
          </ul>

          <div className="relative mt-8 border-t border-line pt-6">
            <p className="text-[14.5px] text-ink-3">{sponsors.length ? `Kept alive by ${sponsors.length} ${sponsors.length === 1 ? "person" : "people"}` : "Every seat is open. Be the first name up here."}</p>
            {sponsors.length > 0 && (
              <div className="mt-3 flex flex-wrap -space-x-2">
                {sponsors.map((s) => (
                  <SponsorAvatar key={s.id} s={s} />
                ))}
              </div>
            )}
          </div>

          {support.claim_enabled && (
            <div className="relative mt-6">
              <button
                id="sponsor-claim-toggle"
                type="button"
                onClick={() => setClaiming((c) => !c)}
                aria-expanded={claiming}
                aria-controls="sponsor-claim"
                className="inline-flex items-center gap-1.5 text-[14.5px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
              >
                Already paid? Claim your seat <ChevronDown className={`size-4 transition ${claiming ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence initial={false}>
                {claiming && (
                  <motion.div id="sponsor-claim" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <p className="mt-3 mb-5 text-[14px] text-ink-3">Add the name, link and logo you want shown. It goes up after the next check.</p>
                    <SponsorClaim />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </FadeUp>
    </section>
  );
}
