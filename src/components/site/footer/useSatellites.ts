"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { MAX_SATELLITES, randomOrbit, validSatellite, type Satellite } from "./satellites";

const LOCAL_KEY = "satellites";
const readLocal = (): Satellite[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter(validSatellite).slice(0, 20) : [];
  } catch {
    return [];
  }
};
const writeLocal = (items: Satellite[]) => {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    /* storage blocked: it still flies for this visit */
  }
};

const MINE_KEY = "satellite-mine";
const readMine = () => {
  try {
    return localStorage.getItem(MINE_KEY);
  } catch {
    return null;
  }
};

const merge = (a: Satellite[], b: Satellite[]) => {
  const seen = new Set<string>();
  return [...a, ...b]
    .filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)))
    .sort((p, q) => +new Date(q.created_at) - +new Date(p.created_at))
    .slice(0, MAX_SATELLITES);
};

/** limit: this visitor has used all 4 launches. rate_limited: too many at once, try later. */
export type LaunchResult = "shared" | "local" | "rate_limited" | "limit";

/** Shared satellites (Supabase via /api/satellites, live over Realtime) with a per-device fallback. */
export function useSatellites(enabled: boolean) {
  const [items, setItems] = useState<Satellite[]>([]);
  const [count, setCount] = useState(0);
  const [configured, setConfigured] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  /** Launches this visitor has left (4 each), or null when the server doesn't say */
  const [left, setLeft] = useState<number | null>(null);
  const own = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (cancelled) return;
      const local = readLocal();
      if (local.length) setItems((cur) => merge(cur, local));
      setMine(readMine());
    }, 0);
    fetch("/api/satellites")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { configured: boolean; count: number; items: Satellite[]; left?: number | null } | null) => {
        if (cancelled || !d) return;
        setConfigured(Boolean(d.configured));
        if (typeof d.left === "number") setLeft(d.left);
        if (d.configured) {
          setCount(d.count);
          setItems((cur) => merge(d.items.filter(validSatellite), cur.filter((s) => s.id.startsWith("local-"))));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [enabled]);

  // Launches from other visitors, as they happen
  useEffect(() => {
    if (!enabled || !configured || !isSupabaseConfigured) return;
    let off = () => {};
    let dead = false;
    import("@/lib/supabase/client").then(({ getSupabaseBrowserClient }) => {
      if (dead) return;
      const sb = getSupabaseBrowserClient();
      const ch = sb
        .channel("satellites")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "satellites" }, (p) => {
          const row = p.new as Satellite;
          if (!validSatellite(row) || own.current.has(row.id)) return;
          setItems((cur) => (cur.some((s) => s.id === row.id) ? cur : merge([row], cur)));
          setCount((c) => c + 1);
        })
        .subscribe();
      off = () => void sb.removeChannel(ch);
    });
    return () => {
      dead = true;
      off();
    };
  }, [enabled, configured]);

  const launch = useCallback(
    async (kind: number, color: number): Promise<LaunchResult> => {
      const orbit = randomOrbit();
      const remember = (s: Satellite) => {
        own.current.add(s.id);
        setMine(s.id);
        try {
          localStorage.setItem(MINE_KEY, s.id);
        } catch {}
      };
      const addLocal = (): LaunchResult => {
        const s: Satellite = { id: `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, created_at: new Date().toISOString(), kind, color, ...orbit };
        writeLocal([s, ...readLocal()]);
        remember(s);
        setItems((cur) => merge([s], cur));
        return "local";
      };
      if (!configured) return addLocal();
      try {
        const r = await fetch("/api/satellites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, color, ...orbit }),
        });
        if (r.status === 429) {
          const why = (await r.json().catch(() => ({}))) as { error?: string };
          if (why.error === "limit") {
            setLeft(0);
            return "limit";
          }
          return "rate_limited";
        }
        if (!r.ok) return addLocal();
        const row = (await r.json()) as Satellite;
        remember(row);
        setItems((cur) => merge([row], cur));
        setCount((c) => c + 1);
        setLeft((n) => (n === null ? n : Math.max(0, n - 1)));
        return "shared";
      } catch {
        return addLocal();
      }
    },
    [configured],
  );

  const total = configured ? Math.max(count, items.length) : items.length;
  return { items, total, mine, left, launch };
}
