import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/origin";

// Reads the request host. The portfolio is one page; /resume is the print view, /components the library, /sponsor the seats.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin();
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
    page("/components", 0.6),
    page("/sponsor", 0.5),
  ];
}
