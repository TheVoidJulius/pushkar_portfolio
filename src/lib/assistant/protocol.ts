// Moods and section ids shared by Mikuro's narration and its voice.

export const MOODS = ["happy", "excited", "curious", "gentle", "playful", "thinking", "confused", "surprised"] as const;
export type Mood = (typeof MOODS)[number];

export const SECTIONS = ["hero", "work", "experience", "skills", "github", "about", "contact"] as const;
export type SectionId = (typeof SECTIONS)[number];

export const SECTION_LABELS: Record<SectionId, string> = {
  hero: "Home",
  work: "Work",
  skills: "Skills",
  experience: "Experience",
  github: "GitHub",
  about: "About",
  contact: "Contact",
};

/** Removes any stray meta tags / markdown that shouldn't be read aloud. */
export function cleanForSpeech(text: string) {
  return text
    .replace(/\[\[[^\]]*\]\]/g, "")
    .replace(/\*\*?|__|`|#+\s/g, "")
    .replace(/https?:\/\/\S+/g, "the link")
    .replace(/\s+/g, " ")
    .trim();
}

const MAX_SPEECH_CHARS = 420;

/** Exactly what gets voiced: clean text, capped at a sentence to protect credits. */
export function speechText(text: string) {
  const clean = cleanForSpeech(text);
  if (clean.length <= MAX_SPEECH_CHARS) return clean;
  const cut = clean.slice(0, MAX_SPEECH_CHARS);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 80 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
