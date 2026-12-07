"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A handwritten sign-off: the name is traced in ink first, then filled in,
 * like a pen going over it. Set in the site's handwriting face (Caveat).
 * The idea comes from Aditya Ojha's portfolio (MIT); the drawing is ours.
 */
export function Signature({ name, className = "" }: { name: string; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setDrawn(true));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setDrawn(true);
        io.disconnect();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <svg ref={ref} viewBox="0 0 220 70" className={`h-[54px] w-auto overflow-visible text-ink ${className}`} role="img" aria-label={`Signed, ${name}`}>
      <text
        x="6"
        y="46"
        className="font-hand"
        style={{
          fontSize: 50,
          fill: "currentColor",
          fillOpacity: drawn ? 1 : 0,
          stroke: "currentColor",
          strokeWidth: 1.1,
          strokeLinejoin: "round",
          strokeDasharray: 520,
          strokeDashoffset: drawn ? 0 : 520,
          transition: "stroke-dashoffset 2.2s cubic-bezier(0.45, 0, 0.25, 1), fill-opacity 0.9s ease 1.7s",
          transform: "rotate(-4deg)",
          transformOrigin: "40px 40px",
        }}
      >
        {name}
      </text>
      {/* the flourish under the name */}
      <path
        d="M10 58 C 60 50, 120 66, 200 52"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={drawn ? 0 : 1}
        style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1) 2s", opacity: 0.7 }}
      />
    </svg>
  );
}
