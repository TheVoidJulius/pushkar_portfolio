import type { Metadata } from "next";
import { SHARE_IMAGE } from "@/lib/share-image";
import { PublicSite } from "@/components/site/PublicSite";
import { getPortfolioContent } from "@/lib/content/queries";
import { withLiveStats } from "@/lib/live-stats";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAdminSession } from "@/lib/supabase/server";

// Rendered per request so edits made in /admin appear immediately — no redeploy.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { content } = await getPortfolioContent();
  const { site, profile } = content;
  return {
    title: site.site_title || profile.name,
    description: site.meta_description || profile.introduction,
    // One address for search engines, whichever Vercel URL someone arrived on
    alternates: { canonical: "/" },
    openGraph: {
      title: site.site_title || profile.name,
      description: site.meta_description || profile.introduction,
      type: "website",
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", images: [SHARE_IMAGE] },
  };
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const wantsPreview = params.preview === "1" && isSupabaseConfigured;
  const isAdmin = wantsPreview ? (await getAdminSession()).isAdmin : false;
  const { content: stored } = await getPortfolioContent({ includeDrafts: isAdmin });
  const content = await withLiveStats(stored);

  // Tells search engines this page is about a person: name, role, where, and
  // the profiles that belong to them (no email, to keep it out of scrapers)
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const { profile, contact } = content;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: profile.designation,
    description: content.site.meta_description || profile.introduction,
    url: base,
    ...(profile.profile_image_url ? { image: new URL(profile.profile_image_url, base).toString() } : {}),
    ...(profile.location ? { address: { "@type": "PostalAddress", addressLocality: profile.location } } : {}),
    sameAs: contact.socials.map((s) => s.url).filter((u) => /^https:\/\//.test(u)),
  };

  return (
    <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <PublicSite
      content={content}
      previewBanner={
        isAdmin ? (
          <div className="fixed inset-x-0 bottom-0 z-[45] flex justify-center p-2 sm:bottom-auto sm:top-20">
            <p className="rounded-full bg-amber px-4 py-1.5 text-[13px] font-medium text-black shadow-soft">
              Preview mode — showing drafts too ·{" "}
              <a href="/admin" className="underline">
                Back to dashboard
              </a>
            </p>
          </div>
        ) : null
      }
    />
    </>
  );
}
