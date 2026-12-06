"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  AtSign,
  Blocks,
  Clock,
  Copy,
  FileText,
  Heart,
  Home,
  type LucideIcon,
  MessageSquareQuote,
  Monitor,
  Moon,
  Search,
  Sun,
  Volume2,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { lockScroll, scrollToSection } from "@/lib/scroll";
import type { Social } from "@/lib/types";
import { setThemePreference, setUiSound, useFollowSystemTheme, useTheme } from "./ThemeToggle";

/**
 * Ctrl/Cmd + K (or "/") command palette: jump to a section or page, switch
 * theme, copy the email, open a social profile. Remembers recent actions.
 */

const OPEN_EVENT = "command-palette:open";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

type Item = { id: string; group: string; label: string; hint?: string; keywords?: string; icon: LucideIcon; run: () => void };

const HOME_SECTIONS: [string, string][] = [
  ["hero", "Home"],
  ["work", "Projects"],
  ["skills", "Skills"],
  ["experience", "Experience"],
  ["github", "GitHub activity"],
  ["about", "About"],
  ["testimonials", "Testimonials"],
  ["shelf", "Shelf: books, bookmarks, certificates"],
  ["contact", "Contact"],
];

const RECENT_KEY = "palette-recent";
const readRecent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
  } catch {
    return [];
  }
};

export function CommandPalette({ email, socials = [] }: { email?: string; socials?: Social[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const theme = useTheme();
  useFollowSystemTheme();

  const show = useCallback(() => {
    setQuery("");
    setActive(0);
    setRecent(readRecent());
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) setOpen(false);
        else show();
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, [open, show]);

  useEffect(() => {
    lockScroll(open);
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const onHome = pathname === "/";
    const go = (href: string) => () => router.push(href);
    const section = (id: string) => () => {
      if (onHome && document.getElementById(id)) scrollToSection(id);
      else router.push(id === "hero" ? "/" : `/#${id}`);
    };
    const list: Item[] = [
      ...HOME_SECTIONS.map(([id, label]) => ({
        id: `section:${id}`,
        group: "Jump to",
        label,
        hint: onHome ? "Section" : "Home page",
        icon: id === "hero" ? Home : ArrowRight,
        run: section(id),
      })),
      { id: "page:components", group: "Pages", label: "Components", hint: "/components", keywords: "ui library shadcn registry", icon: Blocks, run: go("/components") },
      { id: "page:testimonials", group: "Pages", label: "Testimonials", hint: "/testimonials", keywords: "reviews quotes", icon: MessageSquareQuote, run: go("/testimonials") },
      { id: "page:sponsor", group: "Pages", label: "Sponsor", hint: "/sponsor", keywords: "support donate seat coffee", icon: Heart, run: go("/sponsor") },
      { id: "page:resume", group: "Pages", label: "Résumé (recruiter mode)", hint: "/resume", keywords: "cv resume", icon: FileText, run: go("/resume") },
      { id: "theme:light", group: "Theme", label: "Light theme", icon: Sun, run: () => setThemePreference("light") },
      { id: "theme:dark", group: "Theme", label: "Dark theme", icon: Moon, run: () => setThemePreference("dark") },
      { id: "theme:system", group: "Theme", label: "Match system theme", keywords: "auto os", icon: Monitor, run: () => setThemePreference("system") },
      {
        id: "sound:toggle",
        group: "Theme",
        label: "Turn switch sound on / off",
        keywords: "click audio mute",
        icon: Volume2,
        run: () => {
          const on = (() => {
            try {
              return localStorage.getItem("ui-sound") === "off";
            } catch {
              return true;
            }
          })();
          setUiSound(on);
          toast(on ? "Switch sound on" : "Switch sound off");
        },
      },
    ];
    if (email)
      list.push({
        id: "copy:email",
        group: "Contact",
        label: "Copy email address",
        hint: email,
        keywords: "mail",
        icon: Copy,
        run: () => {
          void navigator.clipboard.writeText(email).then(
            () => toast.success("Email copied"),
            () => toast.error("Couldn't copy"),
          );
        },
      });
    for (const s of socials)
      list.push({
        id: `social:${s.url}`,
        group: "Contact",
        label: `Open ${s.label}`,
        hint: s.url.replace(/^https?:\/\/(www\.)?/, ""),
        keywords: s.platform,
        icon: AtSign,
        run: () => window.open(s.url, "_blank", "noopener,noreferrer"),
      });
    return list;
  }, [email, socials, pathname, router]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const rec = recent.map((id) => items.find((i) => i.id === id)).filter(Boolean) as Item[];
      return [...rec.map((i) => ({ ...i, group: "Recent", icon: Clock })), ...items];
    }
    const words = q.split(/\s+/);
    return items.filter((i) => {
      const hay = `${i.label} ${i.hint ?? ""} ${i.keywords ?? ""} ${i.group}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [query, items, recent]);

  const run = (item: Item) => {
    setOpen(false);
    try {
      const next = [item.id, ...readRecent().filter((x) => x !== item.id)].slice(0, 3);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    // Let the dialog close (and scrolling unlock) before acting
    requestAnimationFrame(() => item.run());
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (results.length ? (a + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[active];
      if (item) run(item);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  let lastGroup = "";
  return (
    <>
    <Toaster theme={theme ?? "light"} position="bottom-center" />
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[95] flex items-start justify-center bg-black/30 px-4 pt-[12vh] backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="w-full max-w-[560px] overflow-hidden rounded-[22px] border border-line bg-bg-elevated shadow-[var(--shadow-lg)]"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[18px] shrink-0 text-ink-3" aria-hidden />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Search sections, pages and actions…"
                aria-label="Search commands"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={results[active] ? `palette-${active}` : undefined}
                // The dialog itself shows focus; the site's global focus ring would box the text
                style={{ outline: "none" }}
                className="h-14 flex-1 bg-transparent text-[15.5px] placeholder:text-ink-3"
              />
              <kbd className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-3">Esc</kbd>
            </div>
            <ul ref={listRef} id="palette-list" role="listbox" aria-label="Commands" className="max-h-[min(420px,60vh)] overflow-y-auto p-2">
              {results.length === 0 && <li className="px-3 py-8 text-center text-ink-3">Nothing matches “{query}”.</li>}
              {results.map((item, i) => {
                const heading = item.group !== lastGroup ? item.group : null;
                lastGroup = item.group;
                const Icon = item.icon;
                return (
                  <li key={`${item.group}-${item.id}`} role="presentation">
                    {heading && <p className="px-3 pt-3 pb-1.5 text-[11.5px] font-medium tracking-wide text-ink-3 uppercase">{heading}</p>}
                    <div
                      id={`palette-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => run(item)}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] ${i === active ? "bg-surface-2 text-ink" : "text-ink-2"}`}
                    >
                      <Icon className="size-4 shrink-0 text-ink-3" aria-hidden />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.hint && <span className="max-w-[45%] truncate text-[12.5px] text-ink-3">{item.hint}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[12px] text-ink-3">
              <span>
                <kbd className="font-mono">↑↓</kbd> move
              </span>
              <span>
                <kbd className="font-mono">↵</kbd> open
              </span>
              <span className="ml-auto">
                <kbd className="font-mono">Ctrl K</kbd> or <kbd className="font-mono">/</kbd> anywhere
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
