import type { Mood } from "./protocol";

/** Fixed lines from scripted scenes (the terminal wake-up and the planet in the footer). Pre-recorded by `npm run voice:bake`. */
export const SCENE_LINES = {
  wakeYawn: { mood: "gentle", text: "Mmh… five more minutes." },
  wakeUp: { mood: "excited", text: "I'm up! I'm up." },
  planetHello: { mood: "excited", text: "Welcome to the bottom of the site. It's a whole planet down here. Launch a satellite, it will orbit for everyone." },
  planetAgain: { mood: "happy", text: "Back in orbit? Give the planet a spin, it doesn't mind." },
} satisfies Record<string, { mood: Mood; text: string }>;
