import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { SponsorPage } from "@/components/sponsor/SponsorPage";
import { getPortfolioContent } from "@/lib/content/queries";
import { SHARE_IMAGE } from "@/lib/share-image";

// Per request: edits in /admin show up at once, and the seat order follows the visitor's country.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { profile, support } = (await getPortfolioContent()).content;
  const title = `Sponsor · ${profile.name}`;
  const description = support.blurb || "Take a seat: one small, one-time payment keeps the site running.";
  return {
    title,
    description,
    alternates: { canonical: "/sponsor" },
    openGraph: { title, description, url: "/sponsor", type: "website", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", images: [SHARE_IMAGE] },
  };
}

export default async function Sponsor({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ content }, h, params] = await Promise.all([getPortfolioContent(), headers(), searchParams]);
  const { support, sponsors, profile } = content;

  if (!support.enabled) {
    return (
      <main className="container-page grid min-h-dvh place-items-center text-center">
        <div>
          <p className="text-[22px] font-semibold tracking-tight">Sponsoring opens soon.</p>
          <Link href="/" className="mt-4 inline-block text-ink-3 underline-offset-4 hover:text-ink hover:underline">
            Back to the portfolio
          </Link>
        </div>
      </main>
    );
  }

  // Vercel tells us the visitor's country from their IP. It only decides which seat is shown
  // first: UPI needs an Indian UPI account anyway, so a VPN can't make the ₹ seat cheaper.
  // ?region=in|intl overrides it, for checking both layouts.
  const forced = params.region === "in" || params.region === "intl" ? params.region : null;
  const country = h.get("x-vercel-ip-country");
  const region = forced ?? (country ? (country.toUpperCase() === "IN" ? "in" : "intl") : null);

  return <SponsorPage sponsors={sponsors} support={support} region={region} owner={profile.name} />;
}
