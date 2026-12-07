import type { ReactNode } from "react";
import { FaAws, FaDev, FaGithub, FaLinkedin, FaMedium, FaXTwitter } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";
import { SiArxiv, SiCoursera, SiEa, SiMeta } from "react-icons/si";

/**
 * Real brand marks in their own colours, drawn on a plain tile. Single-colour
 * marks (EA, X, GitHub, AWS…) use the ink colour so they work in both themes.
 */
type Mark = (size: string) => ReactNode;

const MicrosoftMark: Mark = (size) => (
  <svg viewBox="0 0 23 23" className={size} aria-hidden>
    <path fill="#f25022" d="M1 1h10v10H1z" />
    <path fill="#7fba00" d="M12 1h10v10H12z" />
    <path fill="#00a4ef" d="M1 12h10v10H1z" />
    <path fill="#ffb900" d="M12 12h10v10H12z" />
  </svg>
);

const YouTubeMark: Mark = (size) => (
  <svg viewBox="0 0 24 24" className={size} aria-hidden>
    <path
      fill="#ff0033"
      d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8Z"
    />
    <path fill="#fff" d="m9.6 15.6 6.2-3.6-6.2-3.6v7.2Z" />
  </svg>
);

function ink(Icon: typeof FaGithub): Mark {
  return function InkMark(size) {
    return <Icon className={`${size} text-ink`} aria-hidden />;
  };
}
function tint(Icon: typeof FaGithub, color: string): Mark {
  return function TintMark(size) {
    return <Icon className={size} style={{ color }} aria-hidden />;
  };
}

/** Certificate issuers, matched on the issuer's name. */
const ISSUERS: [RegExp, Mark][] = [
  [/microsoft|azure/i, MicrosoftMark],
  [/electronic arts|\bea\b/i, ink(SiEa)],
  [/coursera/i, tint(SiCoursera, "#0056d2")],
  [/google/i, (size) => <FcGoogle className={size} aria-hidden />],
  [/aws|amazon/i, ink(FaAws)],
  [/meta|facebook/i, tint(SiMeta, "#0866ff")],
];

/** Bookmarked sites, matched on the host. */
const SITES: [RegExp, Mark][] = [
  [/(^|\.)(x|twitter)\.com$/, ink(FaXTwitter)],
  [/(^|\.)(youtube\.com|youtu\.be)$/, YouTubeMark],
  [/(^|\.)github\.com$/, ink(FaGithub)],
  [/(^|\.)linkedin\.com$/, tint(FaLinkedin, "#0a66c2")],
  [/(^|\.)arxiv\.org$/, tint(SiArxiv, "#b31b1b")],
  [/(^|\.)medium\.com$/, ink(FaMedium)],
  [/(^|\.)dev\.to$/, ink(FaDev)],
];

export const issuerMark = (name: string) => ISSUERS.find(([re]) => re.test(name))?.[1];
export const siteMark = (host: string) => SITES.find(([re]) => re.test(host))?.[1];

/**
 * The square tile a mark sits on: the picture if there is one, else the brand
 * mark, else a quiet monogram.
 */
export function LogoTile({ mark, image, text }: { mark?: Mark; image?: string | null; text: string }) {
  return (
    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-bg ring-1 ring-line">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- logos come from storage at any size
        <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : mark ? (
        mark("size-[22px]")
      ) : (
        <span className="text-[15px] font-semibold tracking-tight text-ink-2">{text}</span>
      )}
    </span>
  );
}
