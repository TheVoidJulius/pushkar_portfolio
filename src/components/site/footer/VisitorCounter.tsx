"use client";

/*
 * Odometer adapted from VisitorCounterOdometer by Aditya Ojha
 * (github.com/AdityaKodez/adityaojha), MIT License. See THIRD_PARTY_NOTICES.md.
 * Changes: loads the all-time total itself once the footer is near, waits
 * until it is on screen to roll, and staggers the digits.
 */

import { useEffect, useRef, useState } from "react";
import { loadVisitors } from "../social/visitors/useVisitorCities";
import { SectionSticker } from "../Stickers";

const CELL = 22; // px, one digit's height

function Digit({ digit, rolled, delay }: { digit: number; rolled: boolean; delay: number }) {
  return (
    <span className="inline-block overflow-hidden" style={{ height: CELL }}>
      <span
        className="flex flex-col transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1.08,0.36,1)] motion-reduce:transition-none"
        style={{ transform: `translateY(${rolled ? -digit * CELL : 0}px)`, transitionDelay: `${delay}ms` }}
      >
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n} className="flex items-center justify-center leading-none" style={{ height: CELL }}>
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}

/** "+1,284 visits and counting", with the digits rolling into place. */
export function VisitorCounter() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [rolled, setRolled] = useState(false);

  // Fetch when the footer gets close, roll when the counter is actually visible
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        void loadVisitors().then((d) => !cancelled && setTotal(d.total));
      },
      { rootMargin: "600px 0px" },
    );
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        requestAnimationFrame(() => !cancelled && setRolled(true));
      },
      { threshold: 0.6 },
    );
    near.observe(el);
    seen.observe(el);
    return () => {
      cancelled = true;
      near.disconnect();
      seen.disconnect();
    };
  }, []);

  const text = total?.toLocaleString("en-US") ?? "";
  const chars = text.split("");
  return (
    <p
      ref={ref}
      className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/70 px-4 py-1.5 font-mono text-[11.5px] tracking-[0.08em] text-ink-3 backdrop-blur-sm transition-opacity duration-500 ${
        total ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {total !== null && (
        <>
          <span aria-hidden className="flex items-center gap-1.5">
            <SectionSticker label="Home" size={18} />
            <span className="flex items-center gap-[0.08em] text-[13px] font-medium tracking-normal text-ink">
              <span className="leading-none">+</span>
              {chars.map((c, i) =>
                c >= "0" && c <= "9" ? (
                  <Digit key={`${chars.length}-${i}`} digit={Number(c)} rolled={rolled} delay={i * 70} />
                ) : (
                  <span key={i} className="leading-none">
                    {c}
                  </span>
                ),
              )}
            </span>
            <span>visits and counting</span>
          </span>
          <span className="sr-only">{text} visits and counting</span>
        </>
      )}
    </p>
  );
}
