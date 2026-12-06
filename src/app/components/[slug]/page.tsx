import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodeBlock } from "@/components/site/library/CodeBlock";
import { AgentButtons, CopyCommand, Preview } from "@/components/site/library/LibraryClient";
import { SubpageShell } from "@/components/site/extras/SubpageShell";
import { getPortfolioContent } from "@/lib/content/queries";
import { siteOrigin } from "@/lib/origin";
import { REGISTRY, exportNameOf, getItem, installCommand, sourceOf } from "@/registry";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/components/[slug]">): Promise<Metadata> {
  const item = getItem((await params).slug);
  if (!item) return {};
  return { title: `${item.title} · Components`, description: item.description, alternates: { canonical: `/components/${item.name}` } };
}

export default async function ComponentPage({ params }: PageProps<"/components/[slug]">) {
  const { slug } = await params;
  const item = getItem(slug);
  if (!item) notFound();
  const [{ content }, origin] = await Promise.all([getPortfolioContent(), siteOrigin()]);
  const { profile, contact } = content;
  const exp = exportNameOf(item.name);
  const i = REGISTRY.indexOf(item);
  const prev = REGISTRY[i - 1];
  const next = REGISTRY[i + 1];

  return (
    <SubpageShell name={profile.name} email={contact.email} socials={contact.socials} current="/components">
      <div className="mx-auto max-w-4xl">
        <Link href="/components" className="inline-flex items-center gap-1.5 text-[14px] text-ink-3 hover:text-ink">
          <ArrowLeft className="size-4" /> All components
        </Link>
        <h1 className="mt-4 font-display text-[36px] leading-tight tracking-tight md:text-[48px]">{item.title}</h1>
        <p className="mt-2 max-w-2xl text-[17px] text-ink-2">{item.description}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {item.tags.map((t) => (
            <li key={t} className="chip">
              {t}
            </li>
          ))}
        </ul>

        <div className="mt-10">
          <Preview name={item.name} tall />
        </div>

        <h2 className="mt-14 text-[20px] font-semibold tracking-tight">Install</h2>
        <div className="mt-4">
          <CopyCommand command={installCommand(origin, item.name)} />
        </div>
        <p className="mt-3 text-[14px] text-ink-3">
          Or copy the source below into <code className="font-mono">components/ui/{item.name}.tsx</code> and install{" "}
          {item.dependencies.map((d, n) => (
            <span key={d}>
              <code className="font-mono">{d}</code>
              {n < item.dependencies.length - 1 ? " and " : "."}
            </span>
          ))}
        </p>
        <div className="mt-5">
          <AgentButtons docsHref={`/components/${item.name}/docs.md`} />
        </div>

        <h2 className="mt-14 text-[20px] font-semibold tracking-tight">Usage</h2>
        <div className="mt-4">
          <CodeBlock
            filename="example.tsx"
            code={`import { ${exp} } from "@/components/ui/${item.name}";\n\nexport default function Example() {\n  return <${exp} />;\n}\n`}
          />
        </div>

        <h2 className="mt-14 text-[20px] font-semibold tracking-tight">Source</h2>
        <div className="mt-4">
          <CodeBlock filename={`components/ui/${item.name}.tsx`} code={sourceOf(item.name)} />
        </div>

        <nav aria-label="More components" className="mt-16 flex justify-between gap-4 border-t border-line pt-6 text-[14.5px]">
          {prev ? (
            <Link href={`/components/${prev.name}`} className="text-ink-3 hover:text-ink">
              ← {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/components/${next.name}`} className="text-ink-3 hover:text-ink">
              {next.title} →
            </Link>
          )}
        </nav>
      </div>
    </SubpageShell>
  );
}
