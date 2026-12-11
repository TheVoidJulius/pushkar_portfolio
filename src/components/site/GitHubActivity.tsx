"use client";

import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { SiLeetcode } from "react-icons/si";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GitHubActivity as Activity } from "@/lib/github";
import { useAssistant } from "../momo/AssistantProvider";
import { MomoLine } from "../momo/MomoLine";
import { FadeUp, SectionPill } from "./Chrome";
import { Scribble } from "./Scribble";
import { CommitBonsai } from "./github/CommitBonsai";
import { BLOSSOMS, useBonsai } from "./github/useBonsai";
import { SOCIAL_LINES } from "./social/lines";
import { useFestival } from "./useFestival";
import { SocialIcon } from "./icons";

type Tree = Pick<Activity, "user" | "profileUrl" | "contributions" | "updatedAt">;
type State = { status: "idle" | "loading" } | { status: "ready"; data: Tree } | { status: "error" };
type Source = "github" | "leetcode";

const SOURCES: Record<Source, { label: string; api: string; unit: { one: string; pads: string }; bloom?: readonly string[]; fallback: string }> = {
  github: { label: "GitHub", api: "/api/github", unit: { one: "contribution", pads: "commits" }, fallback: "https://github.com/TheVoidJulius" },
  leetcode: {
    label: "LeetCode",
    api: "/api/leetcode",
    unit: { one: "submission", pads: "solves" },
    // LeetCode's amber and orange in the blossoms
    bloom: ["#ffd27a", "#ffa116", "#fff1cf"],
    fallback: "https://leetcode.com/u/pushkar02panwar/",
  },
};

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - +new Date(iso)) / 60_000);
  if (!Number.isFinite(mins) || mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  return `${Math.round(h / 24)} days ago`;
};

/**
 * "GitHub activity": the owner's real contribution history, grown into a
 * pixel bonsai. Data loads only as the section approaches the viewport.
 */
export function GitHubActivity({ showAssistant }: { showAssistant: boolean }) {
  const festival = useFestival();
  const ref = useRef<HTMLElement>(null);
  const [source, setSource] = useState<Source>("github");
  const [near, setNear] = useState(false);
  const [trees, setTrees] = useState<Record<Source, State>>({ github: { status: "idle" }, leetcode: { status: "idle" } });
  const state = trees[source];

  // Data loads only as the section approaches
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setNear(true);
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Each tree's history, fetched the first time it is shown
  const want = near && trees[source].status === "idle";
  useEffect(() => {
    if (!want) return;
    const src = source;
    let cancelled = false;
    fetch(SOURCES[src].api)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Tree) => !cancelled && setTrees((t) => ({ ...t, [src]: { status: "ready", data } })))
      .catch(() => !cancelled && setTrees((t) => ({ ...t, [src]: { status: "error" } })));
    return () => {
      cancelled = true;
    };
  }, [want, source]);

  const data = state.status === "ready" ? state.data : null;
  const meta = SOURCES[source];

  /* water the tree */
  const bonsai = useBonsai(near);
  const { showQuip } = useAssistant();
  const [picking, setPicking] = useState(false);
  const [pour, setPour] = useState(0);
  const [note, setNote] = useState("");
  const [localOnly, setLocalOnly] = useState(false);
  const water = useCallback(
    async (b: number) => {
      setPicking(false);
      setPour((k) => k + 1);
      const res = await bonsai.water(b);
      if (res === "rate_limited") {
        setNote("The tree has had plenty for now. Try again in a few minutes.");
        return;
      }
      setNote("");
      setLocalOnly(res === "local");
      const line = res === "local" ? SOCIAL_LINES.bonsaiLocal : SOCIAL_LINES.bonsaiWatered;
      showQuip({ id: res === "local" ? "bonsaiLocal" : "bonsaiWatered", ...line });
    },
    [bonsai, showQuip],
  );
  const everLocal = localOnly || (!bonsai.configured && bonsai.items.length > 0);
  // The last 52 weeks only, so the tree and the numbers agree
  const year = useMemo(() => {
    if (!data) return null;
    const active = data.contributions.filter((d) => d.count > 0).length;
    const busiest = data.contributions.reduce((a, d) => (d.count > a.count ? d : a), { date: "", count: 0 });
    const perDay = data.contributions.reduce((n, d) => n + d.count, 0) / Math.max(1, data.contributions.length);
    return { active, busiest, perDay };
  }, [data]);

  return (
    <section id="github" ref={ref} aria-labelledby="github-title" className="container-page py-28 md:py-40">
      <div className="grid items-center gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,560px)] md:gap-16">
        <div>
          {showAssistant && <MomoLine id="github" size={96} className="-ml-2 mb-10" />}
          <FadeUp>
            <h2 id="github-title">
              <SectionPill n={5}>GitHub</SectionPill>
            </h2>
            <p className="mt-6 max-w-md text-[22px] leading-snug font-medium tracking-[-0.02em] text-ink md:text-[26px]">
              A year of {source === "github" ? "commits" : "LeetCode"}, grown into a <Scribble>bonsai.</Scribble>
            </p>
            <p className="mt-4 max-w-md text-ink-3">
              {source === "github"
                ? "Every branch tip is a week, oldest on the left. Commits grow the leaves, a commit every day of the week makes it blossom, and quiet weeks stay bare."
                : "The same tree, grown from LeetCode instead: every branch tip is a week of submissions, a solve every day of the week makes it blossom, and quiet weeks stay bare."}{" "}
              The season follows the calendar. Hover or tap the tree to read a week.
            </p>

            {/* Shown (with dashes) while loading too, so the page below doesn't
                jump when the numbers arrive after the reader has scrolled past */}
            {state.status !== "error" && (
              <dl className="mt-8 grid max-w-md grid-cols-3 gap-3" aria-busy={!year}>
                {[
                  // The bonsai card already shows totals and streaks; these add to it
                  [year ? String(year.active) : "–", "active days this year"],
                  [year ? String(year.busiest.count) : "–", "on the busiest day"],
                  [year ? year.perDay.toFixed(1) : "–", "a day, on average"],
                ].map(([v, k]) => (
                  <div key={k} className="flex flex-col-reverse justify-end rounded-2xl bg-surface px-4 py-3">
                    <dt className="mt-0.5 text-[12.5px] leading-tight text-ink-3">{k}</dt>
                    <dd className="font-mono text-[20px] font-medium text-ink tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href={data?.profileUrl ?? meta.fallback}
                target="_blank"
                rel="noreferrer me"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14.5px] font-medium text-bg transition hover:opacity-90"
              >
                {source === "github" ? <SocialIcon platform="github" className="size-[17px]" /> : <SiLeetcode className="size-[17px]" aria-hidden />}
                {data ? `@${data.user}` : meta.label}
                <ArrowUpRight className="size-4" />
              </a>
              {data && <span className="font-mono text-[12px] text-ink-3">updated {ago(data.updatedAt)}</span>}
            </div>

            {state.status !== "error" && (
              <div className="mt-6 max-w-md">
                {/* On phones the pill always takes its own line, loading or not */}
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    disabled={!data}
                    data-track="github: water the tree"
                    onClick={() => setPicking((v) => !v)}
                    aria-expanded={picking}
                    aria-controls="bonsai-blossoms"
                    className="chrome-btn text-[14.5px] font-medium disabled:cursor-wait disabled:opacity-60"
                  >
                    Water the tree <span aria-hidden className="ml-1.5">💧</span>
                  </button>
                  <span className="chip chip-mono" role="status">
                    {!data ? (
                      "Loading…"
                    ) : bonsai.total === 0 ? (
                      "Not watered yet"
                    ) : (
                      <>
                        Watered {bonsai.total} time{bonsai.total === 1 ? "" : "s"}
                        {bonsai.last && (
                          // Shorter on phones, so the pill stays on one line
                          <>
                            {" "}· last<span className="hidden sm:inline"> by a visitor</span> {ago(bonsai.last)}
                          </>
                        )}
                      </>
                    )}
                  </span>
                </div>
                {picking && (
                  <div id="bonsai-blossoms" role="group" aria-label="Pick a blossom to grow" className="mt-3 flex flex-wrap gap-2">
                    {BLOSSOMS.map((e, i) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => water(i)}
                        aria-label={`Water and grow blossom ${i + 1} of ${BLOSSOMS.length}`}
                        className="float-btn text-[20px] transition hover:-translate-y-0.5"
                      >
                        <span aria-hidden>{e}</span>
                      </button>
                    ))}
                  </div>
                )}
                {(note || everLocal) && (
                  <p className="mt-2 text-[12px] text-ink-3" aria-live="polite">
                    {note || "Saved on this device"}
                  </p>
                )}
              </div>
            )}
          </FadeUp>
        </div>

        <FadeUp className="flex flex-col items-center gap-3 md:items-end">
          <div role="tablist" aria-label="Which tree" className="flex w-full max-w-[560px] gap-1 rounded-full bg-surface p-1 ring-1 ring-line">
            {(Object.keys(SOURCES) as Source[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={source === k}
                onClick={() => setSource(k)}
                className="relative flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-[14px] transition"
              >
                {source === k && (
                  <motion.span layoutId="bonsai-source" className="absolute inset-0 rounded-full bg-bg shadow-[var(--shadow-sm)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
                )}
                <span className={`relative flex items-center gap-2 ${source === k ? "text-ink" : "text-ink-3"}`}>
                  {k === "github" ? <SocialIcon platform="github" className="size-4" /> : <SiLeetcode className="size-4" style={{ color: source === k ? "#ffa116" : undefined }} aria-hidden />}
                  {SOURCES[k].label} tree
                </span>
              </button>
            ))}
          </div>
          {data ? (
            <CommitBonsai
              key={source}
              contributions={data.contributions}
              seed={data.user}
              weeks={52}
              label={`${data.user}'s ${meta.label} bonsai`}
              waterings={bonsai.items}
              freshId={bonsai.fresh}
              pourKey={pour}
              bloomTint={festival?.bloom ?? meta.bloom}
              unit={meta.unit}
            />
          ) : (
            <div
              className="relative w-full max-w-[560px] rounded-[22px] border border-line bg-bg-elevated text-center text-ink-3 shadow-soft"
              aria-live="polite"
            >
              {/* The loaded card is ~78% of its width tall plus a fixed 182px
                  (header, stats, legend): the placeholder matches it */}
              <div aria-hidden className="h-[182px]" />
              <div aria-hidden className="aspect-[560/435]" />
              <div className="absolute inset-0 grid place-items-center p-6">
              {state.status === "error" ? (
                <p>
                  The bonsai couldn&apos;t reach {meta.label} just now.
                  <br />
                  The full history is on the profile.
                </p>
              ) : (
                <p className="font-mono text-[12.5px] tracking-[0.12em] uppercase">Planting the seed…</p>
              )}
              </div>
            </div>
          )}
        </FadeUp>
      </div>
    </section>
  );
}
