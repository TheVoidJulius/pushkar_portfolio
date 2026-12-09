"use client";

import type { Sponsor, SupportSettings } from "@/lib/types";
import { SeatTicket } from "../../sponsor/SeatTicket";
import { SponsorWall } from "../../sponsor/SponsorWall";
import { FadeUp, SectionPill } from "../Chrome";

/** The sponsor wall on the home page. Paying and claiming a seat happen on /sponsor. */
export function SponsorSection({ sponsors, support, n }: { sponsors: Sponsor[]; support: SupportSettings; n: number }) {
  if (!support.enabled) return null;
  const inr = support.inr_amount ?? 299;
  const abroad = support.price_label.split("·")[0].trim() || "$5";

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
        <div className="sp-paper relative rounded-[28px] bg-surface p-6 ring-1 ring-line md:p-8">
          <span aria-hidden className="sp-wall-dots pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            <span className="absolute -top-24 -right-20 size-64 rounded-full bg-accent/15 blur-3xl" />
            <span className="absolute -bottom-28 -left-16 size-56 rounded-full bg-lavender/15 blur-3xl" />
          </span>
          <div className="relative flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-semibold tracking-tight">The wall</h3>
            <p className="text-[14px] text-ink-3">
              {sponsors.length ? `Kept alive by ${sponsors.length} ${sponsors.length === 1 ? "person" : "people"}` : "Every seat is open. Be the first name up here."}
            </p>
          </div>
          <div className="relative mt-8">
            <SponsorWall sponsors={sponsors} seatHref="/sponsor" seatNote={`₹${inr} in India · ${abroad} elsewhere`} />
          </div>
        </div>

        <SeatTicket inr={inr} abroad={abroad} className="mt-4" />
      </FadeUp>
    </section>
  );
}
