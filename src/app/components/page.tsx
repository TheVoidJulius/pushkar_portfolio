import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CopyCommand, Preview } from "@/components/site/library/LibraryClient";
import { SubpageShell } from "@/components/site/extras/SubpageShell";
import { getPortfolioContent } from "@/lib/content/queries";
import { siteOrigin } from "@/lib/origin";
import { REGISTRY, installCommand } from "@/registry";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Components",
  description: "Small, animated React components. Live demos, one-command install with the shadcn CLI, editable source and docs for your AI agent.",
  alternates: { canonical: "/components" },
};

const PITCH = ["Interactive live demos", "Install with the shadcn CLI", "Plain, editable source files", "Markdown docs or a prompt for your AI agent"];

export default async function ComponentsPage() {
  const [{ content }, origin] = await Promise.all([getPortfolioContent(), siteOrigin()]);
  const { profile, contact } = content;

  return (
    <SubpageShell name={profile.name} email={contact.email} socials={contact.socials} current="/components">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-[40px] leading-tight tracking-tight md:text-[56px]">drop in. customise. ship.</h1>
        <p className="mt-3 max-w-xl text-[17px] text-ink-2">Little React components I built for my own projects, free to copy.</p>
        <ul className="mt-6 grid max-w-xl gap-1.5 sm:grid-cols-2">
          {PITCH.map((p) => (
            <li key={p} className="flex items-center gap-2 text-[15px] text-ink-3">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden /> {p}
            </li>
          ))}
        </ul>
        <div className="mt-8 max-w-xl">
          <CopyCommand command={installCommand(origin, REGISTRY[0].name)} />
          <p className="mt-2 text-[13px] text-ink-3">
            Needs React, Tailwind CSS and a project set up with <code className="font-mono">shadcn init</code>. Every component is one file.
          </p>
        </div>

        <ul className="mt-16 grid gap-4 md:grid-cols-2">
          {REGISTRY.map((item) => (
            <li key={item.name} className="flex flex-col">
              <Preview name={item.name} />
              <Link href={`/components/${item.name}`} className="group mt-3 flex items-start justify-between gap-3 rounded-2xl px-1 py-1">
                <span>
                  <span className="flex items-center gap-2 text-[16px] font-medium">
                    {item.title}
                    {item.isNew && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] text-accent-text">New</span>}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-ink-3">{item.description}</span>
                </span>
                <ArrowUpRight className="mt-1 size-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-16 text-[14px] text-ink-3">
          The whole registry as JSON:{" "}
          <a href="/r/registry.json" className="font-mono underline underline-offset-4 hover:text-ink">
            /r/registry.json
          </a>
        </p>
      </div>
    </SubpageShell>
  );
}
