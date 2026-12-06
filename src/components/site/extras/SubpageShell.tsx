"use client";

import { ArrowLeft, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Social } from "@/lib/types";
import { CommandPalette, openCommandPalette } from "../CommandPalette";
import { ThemePicker } from "../ThemeToggle";

const LINKS = [
  { href: "/components", label: "Components" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/sponsor", label: "Sponsor" },
];

/** Calm frame for the plain pages (components, testimonials, sponsor). */
export function SubpageShell({
  name,
  email,
  socials,
  current,
  children,
}: {
  name: string;
  email?: string;
  socials?: Social[];
  current: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center gap-3">
          <Link href="/" className="flex items-center gap-2 rounded-full py-1.5 pr-3 text-[14.5px] text-ink-2 transition hover:text-ink">
            <ArrowLeft className="size-4" /> <span className="max-sm:hidden">{name}</span>
            <span className="sm:hidden">Home</span>
          </Link>
          <nav aria-label="Pages" className="ml-auto flex items-center gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={current === l.href ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-[14px] transition max-sm:hidden ${current === l.href ? "bg-surface-2 text-ink" : "text-ink-3 hover:text-ink"}`}
              >
                {l.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={openCommandPalette}
              className="ml-1 flex h-9 items-center gap-2 rounded-full border border-line px-3 text-[13px] text-ink-3 transition hover:text-ink"
              aria-label="Search (Ctrl K)"
            >
              <Search className="size-3.5" />
              <kbd className="font-mono text-[11px] max-sm:hidden">Ctrl K</kbd>
            </button>
          </nav>
        </div>
      </header>
      <main className="container-page min-h-[70dvh] py-16 md:py-24">{children}</main>
      <footer className="border-t border-line">
        <div className="container-page flex flex-wrap items-center justify-between gap-4 py-8 text-[13.5px] text-ink-3">
          <p>
            © {new Date().getFullYear()} {name}
          </p>
          <ThemePicker />
        </div>
      </footer>
      <CommandPalette email={email} socials={socials} />
    </>
  );
}
