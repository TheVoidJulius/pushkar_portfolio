/**
 * Which official logo(s) each skill shows. The SVGs live in public/skills/
 * (colour marks from Devicon, MIT; mono marks from Simple Icons, CC0; each
 * logo is a trademark of its owner). Skills without an official mark get a
 * plain glyph instead of a made-up logo.
 */
export type SkillLogo = { files: string[] } | { glyph: "sparkles" | "search" | "database" | "letter" };

const FILES: Record<string, string[]> = {
  python: ["python"],
  typescript: ["typescript"],
  javascript: ["javascript"],
  java: ["java"],
  htmlcss: ["html5", "css3"],
  html: ["html5"],
  css: ["css3"],
  react: ["react"],
  nextjs: ["nextjs"],
  tailwindcss: ["tailwindcss"],
  tailwind: ["tailwindcss"],
  shadcnui: ["shadcn"],
  vite: ["vitejs"],
  threejs: ["threejs"],
  nodejs: ["nodejs"],
  express: ["express"],
  fastapi: ["fastapi"],
  flask: ["flask"],
  supabase: ["supabase"],
  postgresql: ["postgresql"],
  postgres: ["postgresql"],
  mysql: ["mysql"],
  mongodb: ["mongodb"],
  groqopenaiapis: ["openai"],
  openai: ["openai"],
  huggingfacetransformers: ["huggingface"],
  huggingface: ["huggingface"],
  pytorch: ["pytorch"],
  opencvmediapipe: ["opencv"],
  opencv: ["opencv"],
  pandasmatplotlib: ["pandas", "matplotlib"],
  pandas: ["pandas"],
  matplotlib: ["matplotlib"],
  gitgithub: ["git", "github"],
  git: ["git"],
  github: ["github"],
  githubactions: ["githubactions"],
  vscode: ["vscode"],
  vercel: ["vercel"],
  postman: ["postman"],
  linux: ["linux"],
};

const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export function logoFor(name: string): SkillLogo {
  const k = key(name);
  if (FILES[k]) return { files: FILES[k] };
  // names edited in the admin: fall back to the first known brand they mention
  const hit = Object.keys(FILES)
    .filter((f) => f.length > 3 && k.includes(f))
    .sort((a, b) => b.length - a.length)[0];
  if (hit) return { files: FILES[hit] };
  if (/sql|database/.test(k)) return { glyph: "database" };
  if (/rag|retrieval|search/.test(k)) return { glyph: "search" };
  if (/llm|prompt|agent|genai|ai/.test(k)) return { glyph: "sparkles" };
  return { glyph: "letter" };
}
