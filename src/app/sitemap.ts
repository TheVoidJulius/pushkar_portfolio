import type { MetadataRoute } from "next";
import { getPortfolioContent } from "@/lib/content/queries";
import { siteOrigin } from "@/lib/origin";
import { REGISTRY } from "@/registry";

// Reads the content (sponsor page on/off) and the request host
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, { content }] = await Promise.all([siteOrigin(), getPortfolioContent()]);
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" = "monthly") => ({
    url: `${origin}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    page("", 1, "weekly"),
    page("/resume", 0.8),
    page("/components", 0.7, "weekly"),
    ...REGISTRY.map((i) => page(`/components/${i.name}`, 0.5)),
    page("/testimonials", 0.6),
    ...(content.support.enabled ? [page("/sponsor", 0.4)] : []),
  ];
}
