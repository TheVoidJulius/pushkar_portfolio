import { SponsorsEditor } from "@/components/admin/editors/ExtrasEditors";
import { getPortfolioContent } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export default async function SponsorsPage() {
  const { content } = await getPortfolioContent({ includeDrafts: true });
  return <SponsorsEditor initial={content.sponsors} support={content.support} />;
}
