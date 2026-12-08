"use client";

/**
 * The seat pass: a cartoon stand-in for a payment card (it isn't one), drawn like
 * a sticker with chunky ink outlines and water sloshing inside. It tilts toward
 * the cursor, the water stays level and sloshes back, a click splashes it, and it
 * fills up as the sponsor moves through checkout.
 * The water-in-a-tilting-card idea comes from "Tidepool" by Guglielmo Giannattasio
 * (see THIRD_PARTY_NOTICES.md); this is a toon-shaded rewrite.
 */

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import "./sponsor.css";

export type PassVariant = "india" | "intl";

const INK = [0.086, 0.086, 0.082];
const VARIANTS: Record<PassVariant, { water: number[]; light: number[]; paper: string; label: string }> = {
  india: { water: [1, 0.56, 0.69], light: [1, 0.79, 0.85], paper: "#fff8ec", label: "UPI · India" },
  intl: { water: [0.62, 0.55, 1], light: [0.83, 0.8, 1], paper: "#f6f4ff", label: "Worldwide" },
};

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform float uTime;uniform float uLevel;uniform float uSlope;uniform float uWave;
uniform vec3 uWater;uniform vec3 uLight;uniform vec3 uInk;uniform vec4 uRip[3];uniform float uBub;
float h(float n){return fract(sin(n)*43758.5453);}
float surf(float x){
 float r=0.;
 for(int i=0;i<3;i++){vec4 R=uRip[i];if(R.w>0.){float d=abs(x-R.x)-R.z*200.;r+=R.w*exp(-R.z*2.)*sin(d*.12)*exp(-d*d/900.);}}
 return uRes.y*(1.-uLevel)+uSlope*(x-uRes.x*.5)+uWave*sin(x*.035+uTime*2.4)+1.3*sin(x*.09-uTime*1.7)+r*6.;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
 float d=p.y-surf(p.x);
 if(d<-3.){gl_FragColor=vec4(0.);return;}
 float a=smoothstep(-.6,.6,d);
 vec3 col=mix(uLight,uWater,smoothstep(9.,10.5,d));
 float st=step(.9,fract((p.x*.9+p.y*.5)/64.-uTime*.025))*smoothstep(10.5,12.,d);
 col=mix(col,uLight,st*.55);
 for(int i=0;i<6;i++){
  float fi=float(i);float r=2.5+3.*h(fi*7.1);
  float bx=uRes.x*(.1+.8*h(fi*3.3))+sin(uTime*2.+fi)*4.;
  float by=uRes.y+r-mod(uTime*(26.+30.*h(fi*5.7))+h(fi*1.9)*uRes.y,uRes.y*1.3);
  float bd=length(p-vec2(bx,by))-r;
  float inWater=step(surf(bx)+r+2.,by)*uBub;
  col=mix(col,uLight+.08,smoothstep(.8,-.8,bd)*inWater);
  col=mix(col,uInk,(1.-smoothstep(.9,1.9,abs(bd)))*inWater);
 }
 float line=1.-smoothstep(1.3,2.3,abs(d));
 col=mix(col,uInk,line);
 a=max(a,line);
 gl_FragColor=vec4(col*a,a);
}`;

type GLState = { gl: WebGLRenderingContext; u: Record<string, WebGLUniformLocation | null> };

function initGL(canvas: HTMLCanvasElement): GLState | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (t: number, src: string) => {
    const s = gl.createShader(t);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of ["uRes", "uDpr", "uTime", "uLevel", "uSlope", "uWave", "uWater", "uLight", "uInk", "uRip", "uBub"]) u[n] = gl.getUniformLocation(prog, n);
  return { gl, u };
}

export type WaterPassHandle = { splash: (amp?: number) => void };

export function WaterPass({
  variant,
  amount,
  holder,
  level = 0.32,
  done = false,
  width = 340,
  seat,
  ref,
}: {
  variant: PassVariant;
  amount: string;
  holder: string;
  /** 0..1, how full the pass is */
  level?: number;
  done?: boolean;
  width?: number;
  /** The seat number printed on the pass */
  seat?: number;
  ref?: Ref<WaterPassHandle>;
}) {
  const V = VARIANTS[variant];
  const W = width;
  const H = Math.round(width / 1.586);
  const sceneRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [glOn, setGlOn] = useState(true);
  const live = useRef({ level, V, done });
  useEffect(() => {
    live.current = { level, V, done };
  });
  const st = useRef({
    tilt: { x: 0, y: 0, vx: 0, vy: 0 },
    aim: { x: 0, y: 0, on: false },
    slope: { s: 0, v: 0 },
    lvl: { l: level, v: 0 },
    rips: [] as { x: number; age: number; amp: number }[],
    time: 0,
    raf: 0,
    visible: true,
    reduce: false,
    glc: null as GLState | null,
  });

  const draw = useCallback(() => {
    const s = st.current;
    const card = cardRef.current;
    if (card) {
      card.style.transform = `rotateX(${(-s.tilt.y * 12).toFixed(2)}deg) rotateY(${(s.tilt.x * 15).toFixed(2)}deg) rotateZ(${(s.tilt.x * 2).toFixed(2)}deg)`;
      // the foil and glare follow the tilt, and the hard shadow falls away from the light
      card.style.setProperty("--rx", s.tilt.x.toFixed(3));
      card.style.setProperty("--ry", s.tilt.y.toFixed(3));
      card.style.boxShadow = `${(0.32 - s.tilt.x * 0.22).toFixed(3)}em ${(0.38 - s.tilt.y * 0.22).toFixed(3)}em 0 #161615`;
    }
    const g = s.glc;
    if (!g) return;
    const { gl, u } = g;
    const P = live.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uTime, s.time);
    gl.uniform1f(u.uLevel, s.lvl.l);
    gl.uniform1f(u.uSlope, s.slope.s);
    gl.uniform1f(u.uWave, s.reduce ? 0 : Math.min(1.6 + Math.abs(s.slope.v) * 8 + Math.abs(s.lvl.v) * 40, 7));
    gl.uniform3fv(u.uWater, P.V.water);
    gl.uniform3fv(u.uLight, P.V.light);
    gl.uniform3fv(u.uInk, INK);
    gl.uniform1f(u.uBub, s.reduce ? 0 : 1);
    const rips = new Float32Array(12);
    s.rips.slice(-3).forEach((r, i) => rips.set([r.x, 0, r.age, r.amp], i * 4));
    gl.uniform4fv(u.uRip, rips);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }, [W, H]);

  const step = useCallback((dt: number) => {
    const s = st.current;
    const P = live.current;
    s.time += dt;
    const ax = s.aim.on ? s.aim.x : s.reduce ? 0 : Math.sin(s.time * 0.7) * 0.2;
    const ay = s.aim.on ? s.aim.y : s.reduce ? 0 : Math.sin(s.time * 0.53 + 1) * 0.14;
    if (s.reduce) {
      s.tilt.x = ax;
      s.tilt.y = ay;
      s.slope.s = -ax * 0.08;
      s.lvl.l = P.level;
    } else {
      s.tilt.vx += (60 * (ax - s.tilt.x) - 11 * s.tilt.vx) * dt;
      s.tilt.vy += (60 * (ay - s.tilt.y) - 11 * s.tilt.vy) * dt;
      s.tilt.x += s.tilt.vx * dt;
      s.tilt.y += s.tilt.vy * dt;
      // the water stays level in the world, so it slopes against the card's roll and sloshes back
      s.slope.v += (26 * (-s.tilt.x * 0.08 - s.slope.s) - 1.6 * s.slope.v) * dt;
      s.slope.s = Math.max(-0.35, Math.min(0.35, s.slope.s + s.slope.v * dt));
      s.lvl.v += (14 * (P.level - s.lvl.l) - 5 * s.lvl.v) * dt;
      s.lvl.l += s.lvl.v * dt;
    }
    s.rips.forEach((r) => (r.age += dt));
    s.rips = s.rips.filter((r) => r.age < 2);
  }, []);

  const loop = useCallback(() => {
    const s = st.current;
    if (s.raf) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      step(dt);
      draw();
      s.raf = s.visible && !s.reduce ? requestAnimationFrame(tick) : 0;
    };
    s.raf = requestAnimationFrame(tick);
  }, [draw, step]);

  const splash = useCallback(
    (amp = 1, x?: number) => {
      const s = st.current;
      if (s.reduce) return;
      s.rips.push({ x: x ?? W / 2, age: 0, amp });
      s.lvl.v += 0.25 * amp;
      loop();
    },
    [W, loop],
  );
  useImperativeHandle(ref, () => ({ splash: (amp?: number) => splash(amp) }), [splash]);

  useEffect(() => {
    const s = st.current;
    s.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cv = canvasRef.current;
    s.glc = cv ? initGL(cv) : null;
    // WebGL unavailable: the CSS water underneath takes over
    if (!s.glc) queueMicrotask(() => setGlOn(false));
    const lost = (e: Event) => {
      e.preventDefault();
      s.glc = null;
      setGlOn(false);
    };
    cv?.addEventListener("webglcontextlost", lost);
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) loop();
    });
    if (sceneRef.current) io.observe(sceneRef.current);
    return () => {
      cv?.removeEventListener("webglcontextlost", lost);
      io.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [loop]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (cv) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    draw();
    loop();
  }, [W, H, draw, loop]);

  // A redraw for reduced motion, where the loop doesn't run on its own
  useEffect(() => {
    if (st.current.reduce) {
      step(0);
      draw();
    }
  }, [level, variant, done, step, draw]);

  // Finishing splashes the water
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current) splash(1.4);
    wasDone.current = done;
  }, [done, splash]);

  return (
    <div
      ref={sceneRef}
      className="pass-scene relative isolate shrink-0 [perspective:1000px]"
      style={{ width: W, height: H, fontSize: W * 0.042, "--aura": (0.25 + level * 0.45).toFixed(2) } as CSSProperties}
      onPointerMove={(e) => {
        if (e.pointerType === "touch") return;
        const r = sceneRef.current?.getBoundingClientRect();
        if (!r) return;
        const s = st.current;
        s.aim = { x: Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2)), y: Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2)), on: true };
        loop();
      }}
      onPointerLeave={() => {
        st.current.aim.on = false;
        loop();
      }}
      onPointerDown={(e) => {
        const r = sceneRef.current?.getBoundingClientRect();
        if (r) splash(0.8, e.clientX - r.left);
      }}
      aria-hidden
    >
      <span className="pass-aura" />
      {SPARKS.map((p, i) => (
        <Spark key={i} {...p} />
      ))}

      <div
        ref={cardRef}
        className="relative size-full rounded-[1.4em] border-[3px] border-[#161615] will-change-transform [transform-style:preserve-3d]"
        style={{ background: V.paper, boxShadow: "0.32em 0.38em 0 #161615" }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-[calc(1.4em-3px)]">
          {/* CSS water, shown only without WebGL */}
          {!glOn && (
            <div
              className="absolute inset-x-0 bottom-0 border-t-[3px] border-[#161615] transition-[height] duration-700"
              style={{ height: `${Math.round(level * 100)}%`, background: `rgb(${V.water.map((c) => Math.round(c * 255)).join(",")})` }}
            />
          )}
          <canvas ref={canvasRef} className="absolute inset-0 size-full" style={{ display: glOn ? "block" : "none" }} />
          <span className="pass-foil" />
          <span className="pass-glare" />
          {/* cartoon shine, swept across now and then */}
          <span className="pass-shine">
            <span className="absolute top-0 left-[48%] h-full w-[9%] rotate-[24deg] bg-white/45" />
            <span className="absolute top-0 left-[60%] h-full w-[3%] rotate-[24deg] bg-white/35" />
          </span>
        </div>

        {/* The print floats a little above the water */}
        <div className="absolute inset-0 flex flex-col p-[7%] font-mono text-[#161615] [transform:translateZ(22px)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-[0.4em] text-[0.95em] font-bold tracking-[0.12em] uppercase">
              <CatEars /> Mikuro pass
            </span>
            <span className="rounded-full border-2 border-[#161615] bg-white px-[0.6em] py-[0.1em] text-[0.62em] font-bold tracking-[0.08em] uppercase">{V.label}</span>
          </div>
          <div className="mt-[7%] flex items-center gap-[0.5em]">
            <SmileChip />
            <Contactless />
          </div>
          <p className="mt-auto text-[2.1em] leading-none font-bold tracking-tight [text-shadow:0.04em_0.05em_0_rgb(255_255_255/0.7)]">{amount}</p>
          <div className="mt-[4%] flex items-end justify-between gap-[1em]">
            <div className="min-w-0">
              <p className="text-[0.55em] font-bold tracking-[0.12em] uppercase opacity-60">Seat holder</p>
              <p className="truncate text-[0.85em] font-bold tracking-[0.04em] uppercase">{holder || "Your name"}</p>
            </div>
            <p className="shrink-0 text-right text-[0.62em] font-bold tracking-[0.1em] uppercase opacity-70">
              {seat ? <span className="block">Seat №{String(seat).padStart(3, "0")}</span> : null}
              one seat · forever
            </p>
          </div>
        </div>

        {done && (
          <span className="pass-stamp absolute top-[34%] right-[7%] rounded-[0.4em] border-[3px] border-[#161615] bg-[#5ee0b0] px-[0.7em] py-[0.2em] font-mono text-[1.05em] font-bold tracking-[0.14em] text-[#161615] uppercase shadow-[0.15em_0.18em_0_#161615] [transform:translateZ(30px)]">
            Claimed ✓
          </span>
        )}
      </div>
    </div>
  );
}

/** Where the sparkles sit around the card (as fractions of its size), how big and when they twinkle */
const SPARKS = [
  { x: -0.05, y: 0.08, s: 0.07, d: 0, c: "#ffc25c" },
  { x: 1.02, y: 0.22, s: 0.05, d: 0.9, c: "#ff8fb1" },
  { x: 0.92, y: -0.08, s: 0.04, d: 1.7, c: "#9e8cff" },
  { x: 0.04, y: 0.98, s: 0.045, d: 1.2, c: "#7ee0b8" },
  { x: 1.04, y: 0.86, s: 0.06, d: 0.4, c: "#ffc25c" },
];

function Spark({ x, y, s, d, c }: { x: number; y: number; s: number; d: number; c: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="pass-spark"
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${s * 100}%`, animationDelay: `${d}s` }}
    >
      <path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" fill={c} stroke="#161615" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function Contactless() {
  return (
    <svg viewBox="0 0 20 24" className="w-[5.5%]" fill="none" stroke="#161615" strokeWidth="2.6" strokeLinecap="round">
      <path className="pass-wave" d="M4 8q3 4 0 8" />
      <path className="pass-wave" d="M9 5q5 7 0 14" />
      <path className="pass-wave" d="M14 2q7 10 0 20" />
    </svg>
  );
}

function CatEars() {
  return (
    <svg viewBox="0 0 24 16" width="1.5em" height="1em" fill="#161615" className="pass-ears" aria-hidden>
      <path d="M2 15 4 2l6 6h4l6-6 2 13Z" />
    </svg>
  );
}

/** The "chip": a little smiling face instead of a real card chip. */
function SmileChip() {
  return (
    <svg viewBox="0 0 44 32" className="w-[14%]" aria-hidden>
      <rect x="1.5" y="1.5" width="41" height="29" rx="8" fill="#ffc25c" stroke="#161615" strokeWidth="3" />
      <g className="pass-eyes">
        <circle cx="15" cy="13" r="2.6" fill="#161615" />
        <circle cx="29" cy="13" r="2.6" fill="#161615" />
      </g>
      <path d="M15 20q7 6 14 0" fill="none" stroke="#161615" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}
