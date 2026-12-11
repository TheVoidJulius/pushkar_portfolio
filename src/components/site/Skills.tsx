"use client";

import { useReducedMotion } from "motion/react";
import { useMemo } from "react";
import type { SkillCategoryWithSkills } from "@/lib/types";
import { MomoLine } from "../momo/MomoLine";
import { FadeUp, SectionPill } from "./Chrome";
import { CircularSplitRoll, type RollGroup, type RollItem } from "./skills/CircularSplitRoll";
import { LevelPips, SkillCard, SkillLogoArt } from "./skills/SkillCard";

const short = (name: string) => name.replace(/Machine Learning/i, "ML");

export function Skills({ categories, showAssistant }: { categories: SkillCategoryWithSkills[]; showAssistant: boolean }) {
  const cats = useMemo(() => categories.filter((c) => c.skills.length), [categories]);
  const reduce = useReducedMotion();

  const { items, groups } = useMemo(() => {
    const items: RollItem[] = [];
    const groups: RollGroup[] = [];
    for (const c of cats) {
      groups.push({ label: short(c.name), start: items.length });
      for (const s of c.skills) {
        items.push({
          id: s.id,
          title: s.name,
          card: <SkillCard name={s.name} category={short(c.name)} level={s.level} />,
          meta: (
            <p className="flex items-center gap-2.5 whitespace-nowrap font-mono text-[13px] text-ink-3">
              {short(c.name)} · {s.level}
              <LevelPips level={s.level} className="text-accent" />
            </p>
          ),
        });
      }
    }
    return { items, groups };
  }, [cats]);

  return (
    <section id="skills" aria-labelledby="skills-title" className="pt-28 md:pt-40">
      <div className="container-page flex flex-col items-center gap-14 text-center">
        {showAssistant && <MomoLine id="skills" size={100} className="text-left" />}
        <FadeUp>
          <h2 id="skills-title">
            <SectionPill n={4}>Skills</SectionPill>
          </h2>
        </FadeUp>
        <FadeUp delay={0.05}>
          <p className="max-w-md text-ink-3">
            <span className="text-ink">What I build with.</span> Grouped by craft, with how deep each one goes.
          </p>
        </FadeUp>
      </div>

      {cats.length === 0 ? (
        <p className="container-page mt-10 pb-28 text-center text-ink-3">Skills will appear here soon.</p>
      ) : (
        <>
          {!reduce && <CircularSplitRoll items={items} groups={groups} radius={500} cardSize={205} textSideScale={0.68} textSideOpacity={0.18} className="max-lg:hidden" />}
          {/* phones, tablets and reduced motion: every skill at a glance */}
          <div className={`container-page mt-14 pb-28 md:pb-40 ${reduce ? "" : "lg:sr-only"}`}>
            <div className="mx-auto flex max-w-5xl flex-col gap-12">
              {cats.map((c) => (
                <div key={c.id}>
                  <h3 className="mb-5 font-mono text-[12px] uppercase tracking-[0.14em] text-ink-3">{c.name}</h3>
                  <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 md:grid-cols-6">
                    {c.skills.map((s) => (
                      <li key={s.id} className="flex flex-col items-center gap-2.5 text-center">
                        <div className="relative aspect-square w-full overflow-hidden rounded-[22%] bg-[#f5f2eb] shadow-[0_14px_30px_rgba(0,0,0,0.18)] ring-1 ring-black/5">
                          <SkillLogoArt name={s.name} className="absolute inset-0" />
                        </div>
                        <span className="text-[13px] font-medium leading-tight text-ink">{s.name}</span>
                        <LevelPips level={s.level} className="text-accent" />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
