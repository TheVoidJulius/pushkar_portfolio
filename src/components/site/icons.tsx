import {
  Brain,
  Code,
  Cpu,
  Database,
  Globe,
  LayoutTemplate,
  Link as LinkIcon,
  Mail,
  Palette,
  Server,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { FaDribbble, FaGithub, FaInstagram, FaLinkedin, FaXTwitter, FaYoutube } from "react-icons/fa6";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  code: Code,
  layout: LayoutTemplate,
  server: Server,
  brain: Brain,
  wrench: Wrench,
  sparkles: Sparkles,
  palette: Palette,
  database: Database,
  cpu: Cpu,
  globe: Globe,
};
export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}

// Real brand marks for social platforms (lucide no longer ships brand logos)
type Glyph = (p: { className?: string }) => React.ReactElement;
const GLYPHS: Record<string, Glyph> = {
  github: (p) => <FaGithub {...p} aria-hidden />,
  linkedin: (p) => <FaLinkedin {...p} aria-hidden />,
  x: (p) => <FaXTwitter {...p} aria-hidden />,
  twitter: (p) => <FaXTwitter {...p} aria-hidden />,
  dribbble: (p) => <FaDribbble {...p} aria-hidden />,
  instagram: (p) => <FaInstagram {...p} aria-hidden />,
  youtube: (p) => <FaYoutube {...p} aria-hidden />,
  email: (p) => <Mail {...p} aria-hidden />,
  website: (p) => <Globe {...p} aria-hidden />,
};

export const SOCIAL_PLATFORMS = ["github", "linkedin", "x", "dribbble", "instagram", "youtube", "website", "other"];

export function SocialIcon({ platform, className }: { platform: string; className?: string }) {
  const Glyph = GLYPHS[platform.toLowerCase()];
  if (Glyph) return <Glyph className={className} />;
  return <LinkIcon className={className} aria-hidden />;
}
