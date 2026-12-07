/**
 * Visitor satellites around the footer planet: no free text and no identity,
 * only which of 4 fixed craft, which of 6 beacon colours, and the orbit
 * (all normalised numbers, so every row is well-formed and nothing needs moderating).
 */
export type Satellite = {
  id: string;
  created_at: string;
  kind: number;
  color: number;
  /** Orbit inclination, -1..1 (times 70 degrees). */
  inc: number;
  /** Longitude of the ascending node, 0..1 of a turn. */
  node: number;
  /** Height band, 0..1 (low orbit to just under the moon). */
  alt: number;
  /** Where on the orbit it started, 0..1 of a turn. */
  phase: number;
};

export const SAT_KINDS = [
  { name: "CubeSat", blurb: "small, gold, does its best" },
  { name: "Relay dish", blurb: "listens for hellos" },
  { name: "Probe", blurb: "one long arm, very curious" },
  { name: "Mini station", blurb: "four wings, room for a cat" },
] as const;

export const SAT_COLORS = [
  { name: "pink", hex: "#ff5c8a" },
  { name: "amber", hex: "#ffb547" },
  { name: "mint", hex: "#3ddc97" },
  { name: "sky", hex: "#4cc3ff" },
  { name: "violet", hex: "#a78bfa" },
  { name: "white", hex: "#f5f7ff" },
] as const;

export const MAX_SATELLITES = 160;

const unit = (n: unknown, lo: number, hi: number) => typeof n === "number" && Number.isFinite(n) && n >= lo && n <= hi;

export const validSatellite = (s: Satellite | null | undefined): s is Satellite =>
  Boolean(s) &&
  typeof s!.id === "string" &&
  Number.isInteger(s!.kind) &&
  s!.kind >= 0 &&
  s!.kind < SAT_KINDS.length &&
  Number.isInteger(s!.color) &&
  s!.color >= 0 &&
  s!.color < SAT_COLORS.length &&
  unit(s!.inc, -1, 1) &&
  unit(s!.node, 0, 1) &&
  unit(s!.alt, 0, 1) &&
  unit(s!.phase, 0, 1);

/** A fresh random orbit (the visitor picks the craft and colour; the sky picks the rest). */
export const randomOrbit = () => ({
  inc: Math.round((Math.random() * 2 - 1) * 1000) / 1000,
  node: Math.round(Math.random() * 1000) / 1000,
  alt: Math.round(Math.random() * 1000) / 1000,
  phase: Math.round(Math.random() * 1000) / 1000,
});
