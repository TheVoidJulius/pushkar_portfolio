import type { Metadata } from "next";
import Link from "next/link";
import { SubpageShell } from "@/components/site/extras/SubpageShell";
import { TestimonialCard } from "@/components/site/extras/Testimonials";
import { getPortfolioContent } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = (await getPortfolioContent()).content;
  const title = `What people said · ${profile.name}`;
  return { title, description: `Testimonials from people who worked with ${profile.name}.`, alternates: { canonical: "/testimonials" }, openGraph: { title, url: "/testimonials" } };
}

export default async function TestimonialsPage() {
  const { content } = await getPortfolioContent();
  const { testimonials, profile, contact } = content;

  return (
    <SubpageShell name={profile.name} email={contact.email} socials={contact.socials} current="/testimonials">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-[40px] leading-tight tracking-tight md:text-[56px]">what people said.</h1>
        <p className="mt-3 max-w-xl text-ink-3">
          {testimonials.length
            ? `${testimonials.length} kind word${testimonials.length === 1 ? "" : "s"} from people I've built with, for, or next to.`
            : "Nothing here yet."}
        </p>

        {testimonials.length === 0 ? (
          <div className="mt-12 rounded-[24px] border border-dashed border-line-strong p-10 text-center">
            <p className="text-[17px]">No testimonials yet.</p>
            <p className="mx-auto mt-1 max-w-sm text-ink-3">
              Worked with me?{" "}
              <Link href="/#contact" className="underline underline-offset-4 hover:text-ink">
                Tell me how it went
              </Link>
              .
            </p>
          </div>
        ) : (
          // Masonry via CSS columns: quotes of any length pack neatly
          <ul className="mt-12 gap-3 [column-fill:_balance] sm:columns-2 lg:columns-3">
            {testimonials.map((t) => (
              <li key={t.id} className="mb-3 break-inside-avoid">
                <TestimonialCard t={t} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </SubpageShell>
  );
}
