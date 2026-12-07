import { Database, FileSearch, Sparkles } from "lucide-react";
import type { SkillLevel } from "@/lib/types";
import { logoFor } from "./skillLogos";

const LEVEL: Record<SkillLevel, number> = { familiar: 1, proficient: 2, expert: 3 };

export function LevelPips({ level, className = "" }: { level: SkillLevel; className?: string }) {
  const n = LEVEL[level] ?? 1;
  return (
    <span className={`inline-flex gap-1 ${className}`} aria-label={level}>
      {[1, 2, 3].map((i) => (
        <i key={i} className={`size-1.5 rounded-full ${i <= n ? "bg-current" : "bg-current opacity-20"}`} />
      ))}
    </span>
  );
}

/** The logo(s), centred. Composite skills ("Git & GitHub") show both marks. */
export function SkillLogoArt({ name, className = "" }: { name: string; className?: string }) {
  const logo = logoFor(name);
  if ("files" in logo) {
    const two = logo.files.length > 1;
    return (
      <span className={`flex items-center justify-center ${two ? "gap-[6%]" : ""} ${className}`}>
        {logo.files.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs, no optimisation needed
          <img
            key={f}
            src={`/skills/${f}.svg`}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            className={`${two ? "w-[40%]" : "w-[50%]"} aspect-square select-none object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.12)]`}
          />
        ))}
      </span>
    );
  }
  const Icon = logo.glyph === "database" ? Database : logo.glyph === "search" ? FileSearch : logo.glyph === "sparkles" ? Sparkles : null;
  return (
    <span className={`flex items-center justify-center text-[#2b2a27] ${className}`}>
      {Icon ? (
        <Icon className="w-[44%] h-auto" strokeWidth={1.6} />
      ) : (
        <span className="text-[clamp(28px,40%,72px)] font-semibold tracking-tight">{name.slice(0, 1)}</span>
      )}
    </span>
  );
}

/**
 * A cream app-icon card: official logos are drawn for light backgrounds, so
 * the card stays light in both themes.
 */
export function SkillCard({ name, category, level }: { name: string; category: string; level: SkillLevel }) {
  return (
    <div className="relative size-full overflow-hidden rounded-[22%] bg-[#f5f2eb] shadow-[0_30px_60px_rgba(0,0,0,0.28),0_8px_20px_rgba(0,0,0,0.16)] ring-1 ring-black/5">
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_10%,#ffffff_0%,rgba(255,255,255,0)_60%)]" />
      <SkillLogoArt name={name} className="absolute inset-0 pb-[8%]" />
      <div className="absolute inset-x-[9%] bottom-[8%] flex items-center justify-between font-mono text-[11px] lowercase text-[#77736b]">
        <span className="truncate">{category}</span>
        <LevelPips level={level} className="text-[#2b2a27]" />
      </div>
    </div>
  );
}
