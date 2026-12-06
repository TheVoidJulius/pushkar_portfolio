import { ShelfEditor } from "@/components/admin/editors/ExtrasEditors";
import { getPortfolioContent } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export default async function ShelfPage() {
  const { content } = await getPortfolioContent({ includeDrafts: true });
  return <ShelfEditor initial={content.shelf} />;
}
