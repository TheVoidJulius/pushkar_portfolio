"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Coffee, Heart, IndianRupee, Loader2, Receipt, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import type { Sponsor, SupportSettings } from "@/lib/types";
import { SponsorClaim } from "../site/extras/SponsorClaim";
import { UpiPay } from "../site/extras/UpiPay";
import { SponsorWall } from "./SponsorWall";
import { WaterPass, type PassVariant, type WaterPassHandle } from "./WaterPass";

type Stage = "pay" | "claim" | "done";
type Upi = { id: string; name: string; amount: number };

const PERKS = ["Your name (and logo) on the wall, for good", "Keeps the site ad-free", "Pays for hosting, the domain and Mikuro's voice", "Funds the next experiment"];

/** How wide the pass can be: it's drawn on a canvas, so it needs a number. */
function usePassWidth(max: number) {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("resize", cb);
      return () => window.removeEventListener("resize", cb);
    },
    () => Math.max(260, Math.min(max, window.innerWidth - 56)),
    () => max,
  );
}

export function SponsorPage({
  sponsors,
  support,
  region,
  owner,
}: {
  sponsors: Sponsor[];
  support: SupportSettings;
  /** From the visitor's IP: "in", "intl", or null when unknown. Only decides the order. */
  region: "in" | "intl" | null;
  owner: string;
}) {
  const inr = support.inr_amount ?? 299;
  const abroad = support.price_label.split("·")[0].trim() || "$5";
  const india = Boolean(support.upi_enabled);
  const world = Boolean(support.coffee_url || support.checkout_url);
  const worldUrl = support.coffee_url || support.checkout_url || "";

  const [plan, setPlan] = useState<PassVariant | null>(null);
  const [stage, setStage] = useState<Stage>("pay");
  const [holder, setHolder] = useState("");
  const [upi, setUpi] = useState<Upi | null>(null);
  const [upiState, setUpiState] = useState<"idle" | "loading" | "error">("idle");
  const [upiError, setUpiError] = useState("");
  const [opened, setOpened] = useState(false);
  const passRef = useRef<WaterPassHandle>(null);
  const checkoutRef = useRef<HTMLElement>(null);
  const heroW = usePassWidth(380);
  const passW = usePassWidth(360);

  const order: PassVariant[] = region === "intl" ? ["intl", "india"] : ["india", "intl"];
  const amountOf = (v: PassVariant) => (v === "india" ? `₹${inr}` : abroad);

  const choose = (v: PassVariant) => {
    setPlan(v);
    setStage("pay");
    setOpened(false);
    requestAnimationFrame(() => checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    setTimeout(() => passRef.current?.splash(1), 500);
  };

  const showUpi = async () => {
    setUpiState("loading");
    try {
      const res = await fetch("/api/sponsor/upi", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't load the QR code.");
      setUpi(data as Upi);
      setUpiState("idle");
      passRef.current?.splash(0.8);
    } catch (e) {
      setUpiState("error");
      setUpiError(e instanceof Error ? e.message : "Couldn't load the QR code.");
    }
  };

  const level = stage === "done" ? 0.93 : stage === "claim" ? 0.72 : (plan === "india" && upi) || (plan === "intl" && opened) ? 0.52 : 0.32;

  return (
    <main className="min-h-dvh overflow-x-clip">
      <header className="container-page flex items-center justify-between py-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-[14.5px] text-ink-3 transition hover:text-ink">
          <ArrowLeft className="size-4" /> {owner}
        </Link>
        <span className="font-mono text-[12px] tracking-[0.14em] text-ink-3 uppercase">Sponsor</span>
      </header>

      {/* Hero */}
      <section className="container-page grid items-center gap-14 pt-10 pb-20 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <p className="section-pill w-fit">
            <span>♥</span>
            <span>Sponsor</span>
          </p>
          <h1 className="mt-6 font-display text-[44px] leading-[1.02] tracking-tight md:text-[64px]">{support.headline}</h1>
          {support.blurb && <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-ink-3">{support.blurb}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#plans" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90">
              <Heart className="size-4" /> Take a seat
            </a>
            <span className="text-[14px] text-ink-3">
              ₹{inr} in India · {abroad} elsewhere · one time
            </span>
          </div>
        </div>
        <div className="flex justify-center md:justify-end">
          <WaterPass variant={region === "intl" ? "intl" : "india"} amount={region === "intl" ? abroad : `₹${inr}`} holder="" width={heroW} level={0.42} />
        </div>
      </section>

      {/* The wall */}
      <section className="container-page border-t border-dashed border-line-strong py-16">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[22px] font-semibold tracking-tight">The wall</h2>
          <p className="text-[14px] text-ink-3">{sponsors.length ? `Kept alive by ${sponsors.length} ${sponsors.length === 1 ? "person" : "people"}` : "Every seat is open. Be the first name up here."}</p>
        </div>
        <div className="mt-8">
          <SponsorWall sponsors={sponsors} onTakeSeat={() => document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" })} />
        </div>
      </section>

      {/* The two seats */}
      <section id="plans" className="container-page scroll-mt-6 border-t border-dashed border-line-strong py-16">
        <h2 className="text-[22px] font-semibold tracking-tight">Pick your seat</h2>
        <p className="mt-2 text-[14.5px] text-ink-3">Same seat, two ways to pay. {region && "We've put the one for where you are first."}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {order.map((v) => {
            const open = v === "india" ? india : world;
            const mine = region !== null && ((v === "india" && region === "in") || (v === "intl" && region === "intl"));
            return (
              <article
                key={v}
                className={`relative flex flex-col rounded-[24px] bg-surface p-6 ring-1 transition md:p-7 ${plan === v ? "ring-2 ring-accent" : "ring-line"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="inline-flex items-center gap-2 text-[15px] font-medium">
                    {v === "india" ? <IndianRupee className="size-4" /> : <Coffee className="size-4" />}
                    {v === "india" ? "In India" : "Everywhere else"}
                  </p>
                  {mine && <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent-text">For you</span>}
                </div>
                <p className="mt-5 text-[40px] leading-none font-semibold tracking-tight">{amountOf(v)}</p>
                <p className="mt-2 text-[14px] text-ink-3">{v === "india" ? "UPI · GPay, PhonePe, Paytm, FamPay" : support.coffee_url ? "Card or PayPal, through Buy Me a Coffee" : "Card, through a secure checkout"}</p>
                <ul className="mt-6 grid gap-2">
                  {PERKS.map((p) => (
                    <li key={p} className="flex items-center gap-2 text-[14.5px] text-ink-2">
                      <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden /> {p}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => choose(v)}
                  className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90 disabled:bg-surface-2 disabled:text-ink-3"
                >
                  {open ? (
                    <>
                      Choose this seat <ArrowRight className="size-4" />
                    </>
                  ) : (
                    "Opens soon"
                  )}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Checkout */}
      {plan && (
        <section ref={checkoutRef} id="checkout" className="container-page scroll-mt-6 border-t border-dashed border-line-strong py-16">
          <div className="grid items-center gap-12 lg:grid-cols-[auto_1fr]">
            <div className="flex justify-center">
              <WaterPass ref={passRef} variant={plan} amount={amountOf(plan)} holder={holder} level={level} done={stage === "done"} width={passW} />
            </div>

            <div className="relative isolate overflow-hidden rounded-[28px] bg-surface/80 p-6 ring-1 ring-line backdrop-blur md:p-8">
              <span aria-hidden className="pointer-events-none absolute -top-24 -right-20 -z-10 size-64 rounded-full bg-accent/20 blur-3xl" />
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[12px] font-medium tracking-[0.1em] text-ink-3 uppercase">Pay to</p>
                  <p className="text-[15px] font-medium">{owner}</p>
                </div>
                <p className="text-[32px] leading-none font-semibold tracking-tight">{amountOf(plan)}</p>
              </div>

              <ol className="mt-6 flex gap-2 text-[13px]" aria-label="Steps">
                {(["pay", "claim"] as const).map((s, i) => {
                  const doneStep = (s === "pay" && stage !== "pay") || stage === "done";
                  const current = stage === s;
                  return (
                    <li key={s} className={`flex-1 rounded-full px-3 py-1.5 text-center ${current ? "bg-ink text-bg" : doneStep ? "bg-mint-soft text-mint" : "bg-surface-2 text-ink-3"}`} aria-current={current ? "step" : undefined}>
                      {i + 1}. {s === "pay" ? "Pay" : "Claim your seat"}
                    </li>
                  );
                })}
              </ol>

              <div className="mt-6">
                {stage === "pay" && plan === "india" && (
                  <div className="space-y-5">
                    {upi ? (
                      <UpiPay id={upi.id} name={upi.name} amount={upi.amount} />
                    ) : (
                      <div>
                        <button
                          type="button"
                          onClick={showUpi}
                          disabled={upiState === "loading"}
                          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-bg transition hover:opacity-90 disabled:opacity-60"
                        >
                          {upiState === "loading" ? <Loader2 className="size-4 animate-spin" /> : <IndianRupee className="size-4" />} Pay ₹{inr} with UPI
                        </button>
                        {upiState === "error" && (
                          <p role="alert" className="mt-3 rounded-2xl bg-accent-soft px-4 py-3 text-[14px] text-accent-text">
                            {upiError}
                          </p>
                        )}
                      </div>
                    )}
                    <PaidButton enabled={Boolean(upi)} onClick={() => setStage("claim")} />
                  </div>
                )}

                {stage === "pay" && plan === "intl" && (
                  <div className="space-y-5">
                    <a
                      href={worldUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        setOpened(true);
                        passRef.current?.splash(0.8);
                      }}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-bg transition hover:opacity-90"
                    >
                      <Coffee className="size-4" /> Pay {abroad} {support.coffee_url ? "on Buy Me a Coffee" : ""} <ArrowUpRight className="size-4" />
                    </a>
                    <p className="text-[13.5px] text-ink-3">It opens in a new tab. Come back here once you&apos;ve paid.</p>
                    <PaidButton enabled={opened} onClick={() => setStage("claim")} />
                  </div>
                )}

                {stage !== "pay" &&
                  (support.claim_enabled ? (
                    <div>
                      {stage === "claim" && <p className="mb-5 text-[14px] text-ink-3">Add the name, link and logo you want on the wall. It goes up once I&apos;ve matched the payment.</p>}
                      <SponsorClaim
                        onName={setHolder}
                        onSent={() => setStage("done")}
                        contactLabel={plan === "india" ? "UPI transaction ID (UTR) from your app" : "The name or email you used to pay"}
                      />
                    </div>
                  ) : (
                    <p className="text-[14.5px] text-ink-3">Thank you! Send me a DM with the name you want on the wall and I&apos;ll put it up.</p>
                  ))}

                {stage !== "done" && (
                  <button type="button" onClick={() => setPlan(null)} className="mt-6 inline-flex items-center gap-1 text-[13.5px] text-ink-3 underline-offset-4 hover:text-ink hover:underline">
                    <ArrowLeft className="size-3.5" /> Pick the other seat
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Why and how */}
      <section className="container-page grid gap-12 border-t border-dashed border-line-strong py-16 md:grid-cols-2">
        <Numbered
          heading="Why sponsor"
          items={[
            { icon: Heart, label: "Keep it independent", text: "No ads, no trackers selling you anything. Just the work." },
            { icon: Receipt, label: "Pay the real bills", text: "Hosting, the domain, the AI and voice APIs behind Mikuro." },
            { icon: Sparkles, label: "Fund the next experiment", text: "Every seat buys a little more time to build weird, useful things." },
          ]}
        />
        <Numbered
          heading="How it works"
          items={[
            { icon: IndianRupee, label: "Pick a seat and pay", text: `UPI in India (₹${inr}), Buy Me a Coffee everywhere else (${abroad}). Once, never again.` },
            { icon: Receipt, label: "Claim it", text: "Tell me the name, link and logo you want, plus the payment reference so I can match it." },
            { icon: Sparkles, label: "You're on the wall", text: "Usually within a day. For as long as the site is up." },
          ]}
        />
      </section>

      <footer className="container-page border-t border-dashed border-line-strong py-10 text-[13px] text-ink-3">
        <Link href="/" className="inline-flex items-center gap-1.5 transition hover:text-ink">
          <ArrowLeft className="size-3.5" /> Back to the portfolio
        </Link>
      </footer>
    </main>
  );
}

function PaidButton({ enabled, onClick }: { enabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!enabled}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line px-5 text-[14.5px] transition hover:bg-surface-2 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      I&apos;ve paid, claim my seat <ArrowRight className="size-4" />
    </button>
  );
}

function Numbered({ heading, items }: { heading: string; items: { icon: typeof Heart; label: string; text: string }[] }) {
  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-tight">{heading}</h2>
      <ol className="mt-6 flex flex-col gap-5">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-start gap-4">
            <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-ink ring-1 ring-line ${i % 2 ? "rotate-6" : "-rotate-6"}`}>
              <it.icon className="size-5" />
            </span>
            <div className="pt-0.5">
              <p className="flex items-baseline gap-2 text-[15px] font-medium">
                <span className="font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                {it.label}
              </p>
              <p className="mt-1 max-w-md text-[14px] leading-relaxed text-ink-3">{it.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
