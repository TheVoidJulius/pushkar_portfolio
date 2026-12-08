import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ComponentLibrary } from "@/components/site/extras/ComponentLibrary";
import { getPortfolioContent } from "@/lib/content/queries";
import { siteOrigin } from "@/lib/origin";
import { SHARE_IMAGE } from "@/lib/share-image";

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = (await getPortfolioContent()).content;
  const title = `Components · ${profile.name}`;
  const description = "Free React components with live demos, one-command install with the shadcn CLI, and docs your AI agent can follow.";
  return {
    title,
    description,
    alternates: { canonical: "/components" },
    openGraph: { title, description, url: "/components", type: "website", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", images: [SHARE_IMAGE] },
  };
}

export default async function Components() {
  const [{ content }, origin] = await Promise.all([getPortfolioContent(), siteOrigin()]);
  return (
    <main className="min-h-dvh overflow-x-clip">
      <header className="container-page flex items-center justify-between py-6">
        <Link href="/#components" className="inline-flex items-center gap-1.5 text-[14.5px] text-ink-3 transition hover:text-ink">
          <ArrowLeft className="size-4" /> {content.profile.name}
        </Link>
        <span className="font-mono text-[12px] tracking-[0.14em] text-ink-3 uppercase">Components</span>
      </header>
      <ComponentLibrary origin={origin} />
      <footer className="container-page border-t border-dashed border-line-strong py-10 text-[13px] text-ink-3">
        <Link href="/" className="inline-flex items-center gap-1.5 transition hover:text-ink">
          <ArrowLeft className="size-3.5" /> Back to the portfolio
        </Link>
      </footer>
    </main>
  );
}
