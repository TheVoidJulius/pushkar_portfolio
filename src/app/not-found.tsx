import type { Metadata } from "next";
import Link from "next/link";
import { LostMikuro } from "@/components/site/LostMikuro";
import { Scribble } from "@/components/site/Scribble";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="container-page flex min-h-dvh flex-col items-center justify-center gap-8 py-16 text-center">
      <LostMikuro />
      <div className="flex flex-col items-center gap-3">
        <p className="font-mono text-[12.5px] tracking-[0.2em] text-ink-3">ERROR 404</p>
        <h1 className="text-balance text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-tight tracking-tight text-ink">
          This page wandered <Scribble variant="double">off</Scribble>.
        </h1>
        <p className="max-w-md text-[15px] text-ink-3">The link may be old, or the page moved. Mikuro looked everywhere. Try one of these instead.</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="rounded-full bg-ink px-5 py-2.5 text-[14px] font-medium text-bg transition hover:opacity-85">
          Take me home
        </Link>
        <Link href="/resume" className="rounded-full border border-line px-5 py-2.5 text-[14px] text-ink-2 transition hover:border-ink-3 hover:text-ink">
          See the résumé
        </Link>
      </div>
    </main>
  );
}
