import { z } from "zod";

/** Shared by the contact form (client) and /api/contact (server). */
export const ContactSchema = z.object({
  name: z.string().trim().min(1, "Please tell me your name.").max(120, "That name is a bit long."),
  email: z.string().trim().email("That email doesn't look quite right.").max(200),
  subject: z.string().trim().max(200, "Keep the subject under 200 characters.").optional().default(""),
  message: z
    .string()
    .trim()
    .min(10, "A little more detail, please (10+ characters).")
    .max(5000, "Messages are limited to 5,000 characters."),
  // Honeypot — real people leave this empty
  website: z.string().max(0).optional().default(""),
});

export type ContactInput = z.input<typeof ContactSchema>;

const optionalLink = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/\S+\.\S+/.test(v), "Use a full link starting with https://")
  .optional()
  .default("");

/** Shared by the sponsor claim form (client) and /api/sponsor/claim (server). */
export const SponsorClaimSchema = z.object({
  name: z.string().trim().min(1, "What name should go up?").max(120, "Keep it under 120 characters."),
  url: optionalLink,
  logo_url: optionalLink,
  note: z.string().trim().max(300, "Keep the note under 300 characters.").optional().default(""),
  contact: z
    .string()
    .trim()
    .min(3, "Add the UPI transaction ID or the email you paid with, so I can match it.")
    .max(200),
  // Which seat: a UPI payment always has a 12-digit UTR, so that one is checked
  plan: z.enum(["india", "intl"]).optional(),
  // Honeypot — real people leave this empty
  website: z.string().max(0).optional().default(""),
}).superRefine((d, ctx) => {
  if (d.plan === "india" && !/^\d{12}$/.test(d.contact.replace(/\s/g, ""))) {
    ctx.addIssue({
      code: "custom",
      path: ["contact"],
      message: "Add the 12-digit UPI transaction ID (UTR / UPI Ref No.) from your payment app.",
    });
  }
});

export type SponsorClaimInput = z.input<typeof SponsorClaimSchema>;

/** "Write a testimonial", shared by the form (client) and /api/testimonials/submit (server). */
export const TestimonialSubmitSchema = z.object({
  quote: z
    .string()
    .trim()
    .min(20, "A sentence or two, please (20+ characters).")
    .max(1200, "Keep it under 1,200 characters."),
  name: z.string().trim().min(1, "Who's saying it?").max(120, "Keep it under 120 characters."),
  role: z.string().trim().max(160, "Keep it under 160 characters.").optional().default(""),
  source_url: optionalLink,
  contact: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^\S+@\S+\.\S+$/.test(v), "That email doesn't look quite right.")
    .optional()
    .default(""),
  // Honeypot — real people leave this empty
  website: z.string().max(0).optional().default(""),
});

export type TestimonialSubmitInput = z.input<typeof TestimonialSubmitSchema>;

/** A label for where a profile link points, shown on the card ("LinkedIn ↗"). */
export function sourceLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const known: Record<string, string> = {
      "linkedin.com": "LinkedIn",
      "x.com": "X",
      "twitter.com": "X",
      "github.com": "GitHub",
      "instagram.com": "Instagram",
      "reddit.com": "Reddit",
    };
    return known[host] ?? Object.entries(known).find(([h]) => host.endsWith(`.${h}`))?.[1] ?? "Profile";
  } catch {
    return "";
  }
}
