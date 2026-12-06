import { ArrowUpRight, Coffee, Heart } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SponsorClaim } from "@/components/site/extras/SponsorClaim";
import { SponsorAvatar } from "@/components/site/extras/SponsorStrip";
import { SubpageShell } from "@/components/site/extras/SubpageShell";
import { getPortfolioContent } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { profile, support } = (await getPortfolioContent()).content;
  const title = `Sponsor · ${profile.name}`;
  return { title, description: support.blurb.slice(0, 300), alternates: { canonical: "/sponsor" }, openGraph: { title, url: "/sponsor" } };
}

const USES = ["Keeps the site ad-free", "Pays for hosting and the domain", "Pays for the AI and voice APIs", "Funds the next experiment"];

export default async function SponsorPage() {
  const { content } = await getPortfolioContent();
  const { support, sponsors, profile, contact } = content;
  if (!support.enabled) notFound();
  const dm = contact.socials.find((s) => s.platform === "x") ?? contact.socials[0];

  return (
    <SubpageShell name={profile.name} email={contact.email} socials={contact.socials} current="/sponsor">
      <div className="mx-auto max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-[13px] text-accent-text">
          <Heart className="size-3.5" /> Sponsor
        </p>
        <h1 className="mt-5 font-display text-[40px] leading-tight tracking-tight md:text-[56px]">{support.headline}</h1>
        {support.blurb && <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink-2">{support.blurb}</p>}

        <div className="mt-10 rounded-[24px] bg-surface p-6 md:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[13px] tracking-wide text-ink-3 uppercase">One seat</p>
              <p className="mt-1 text-[32px] font-semibold tracking-tight">{support.price_label}</p>
              <p className="text-[14px] text-ink-3">No subscription. No account.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {support.checkout_url ? (
                <a href={support.checkout_url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90">
                  Take a seat <ArrowUpRight className="size-4" />
                </a>
              ) : (
                <span className="inline-flex h-11 items-center rounded-full bg-surface-2 px-5 text-[14.5px] text-ink-3">Payments open soon</span>
              )}
              {support.coffee_url && (
                <a href={support.coffee_url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-[14.5px] transition hover:bg-surface-2">
                  <Coffee className="size-4" /> Buy me a coffee
                </a>
              )}
            </div>
          </div>
          <ul className="mt-8 grid gap-2 sm:grid-cols-2">
            {USES.map((u) => (
              <li key={u} className="flex items-center gap-2 text-[15px] text-ink-2">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden /> {u}
              </li>
            ))}
          </ul>
        </div>

        <section aria-labelledby="seats-title" className="mt-14">
          <h2 id="seats-title" className="text-[20px] font-semibold tracking-tight">
            {sponsors.length ? `${sponsors.length} seat${sponsors.length === 1 ? "" : "s"} taken` : "Every seat is open"}
          </h2>
          {sponsors.length > 0 ? (
            <ul className="mt-5 flex flex-wrap gap-3">
              {sponsors.map((s) => (
                <li key={s.id} className="flex items-center gap-2.5 rounded-full bg-surface py-1.5 pr-4 pl-1.5">
                  <SponsorAvatar s={s} size={32} />
                  <span className="text-[14.5px]">{s.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-ink-3">Be the first name up here.</p>
          )}
        </section>

        {support.claim_enabled && (
          <section aria-labelledby="claim-title" className="mt-14 rounded-[24px] border border-line p-6 md:p-8">
            <h2 id="claim-title" className="text-[20px] font-semibold tracking-tight">
              Already paid? Claim your seat.
            </h2>
            <p className="mt-1 mb-6 text-ink-3">Add the name, link and logo you want shown. It goes up after the next check.</p>
            <SponsorClaim />
          </section>
        )}

        {dm && (
          <p className="mt-10 text-[14.5px] text-ink-3">
            Questions?{" "}
            <a href={dm.url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
              Message me on {dm.label}
            </a>
            .
          </p>
        )}
      </div>
    </SubpageShell>
  );
}
