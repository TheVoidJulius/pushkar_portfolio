import { TestimonialsEditor } from "@/components/admin/editors/ExtrasEditors";
import { getPortfolioContent } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export default async function TestimonialsPage() {
  const { content } = await getPortfolioContent({ includeDrafts: true });
  return <TestimonialsEditor initial={content.testimonials} />;
}
