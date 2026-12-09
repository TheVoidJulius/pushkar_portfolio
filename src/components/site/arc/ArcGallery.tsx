"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { onFrame } from "@/lib/frame";

export type ArcItem = {
  /** The picture (same-origin, or a server that allows CORS). Leave it out for a drawn placeholder. */
  image?: string | null;
  /** The name above the picture. */
  title: string;
  /** A line or two under the picture. */
  caption?: string;
};

type Props = {
  items: ArcItem[];
  /**
   * A tall element the gallery is pinned inside. Scrolling the page through
   * it walks the strip from the first panel to the last. Without it, only a
   * drag or a throw moves the strip.
   */
  trackRef?: RefObject<HTMLElement | null>;
  /** How far the strip swells when it moves fast. 0 keeps it flat. */
  curve?: number;
  /** How far the pictures split into colour at speed. 0 for none. */
  split?: number;
  /** The picture's width as a multiple of its height. */
  ratio?: number;
  /** How far the pictures drift inside their frames as they cross the screen. 0 for none; above 1 the
   *  pictures are cropped closer so the deeper drift never shows an edge. */
  parallax?: number;
  /** Font weight of the names. */
  titleWeight?: number;
  /** Font weight of the captions. */
  captionWeight?: number;
  /** The round button that follows the pointer over a panel. Leave it out for none. */
  cursor?: ReactNode;
  /** A panel was clicked or tapped. */
  onSelect?: (index: number) => void;
  /** The panel nearest the middle changed. */
  onCenter?: (index: number) => void;
  /** WebGL 2 is missing or the context was lost: show something else. */
  onFail?: () => void;
  /** Layers inside the screen, under the strip: a background, a heading. */
  children?: ReactNode;
  /** Layers over the strip (they should be pointer-events-none except their own controls). */
  overlay?: ReactNode;
  className?: string;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** How close the pictures are cropped for a parallax strength: 1 gives the original 1.18, 2.2 about 1.35. */
const zoomFor = (parallax: number) => 1.04 + 0.14 * Math.max(0, Math.min(3, parallax));

const VERT = `#version 300 es
in vec2 aPos;
uniform vec2 uView;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uBend;
uniform float uDist;
uniform float uReveal;
out vec2 vUv;
out float vBack;
void main() {
  // The panel in screen pixels, from the middle of the screen, y down. While it reveals it rises into place.
  vec2 p = uCenter + aPos * uSize + vec2(0.0, (1.0 - uReveal) * uSize.y * 0.22);
  // A swell in the middle of the screen: each panel swells through it as it passes the centre while the rest of
  // the strip sinks back a little. uBend follows the speed, so at rest the row is flat.
  float nx = p.x / (uView.x * 0.5);
  float g = exp(-pow(nx / 0.5, 2.0));
  float z = uBend * uDist * (0.2 * g - 0.1);
  float s = uDist / (uDist - z);
  gl_Position = vec4(p.x * s / (uView.x * 0.5), -p.y * s / (uView.y * 0.5), 0.0, 1.0);
  vUv = aPos + 0.5;
  vBack = clamp(-z / (uDist * 0.2), 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uText;
uniform sampler2D uPhoto;
uniform vec2 uSize;
uniform vec4 uImg;
uniform float uRadius;
uniform float uPhotoAspect;
uniform float uPar;
uniform float uZoom;
uniform float uSplit;
uniform float uReveal;
uniform float uFocus;
uniform vec3 uRim;
in vec2 vUv;
in float vBack;
out vec4 o;

// The photo, cropped to fill its frame with extra room, slid sideways by the parallax but never past that room.
vec2 photoUv(vec2 local) {
  float rect = uImg.z / uImg.w;
  vec2 fit = rect > uPhotoAspect ? vec2(1.0, uPhotoAspect / rect) : vec2(rect / uPhotoAspect, 1.0);
  // The panel in focus shows nearly all of its picture; off to the sides it zooms in and slides further.
  float par = clamp(uPar, -1.0, 1.0);
  fit /= mix(min(uZoom, 1.06), uZoom, abs(par));
  return (local - 0.5) * fit + 0.5 + vec2(par * (1.0 - fit.x) * 0.5, 0.0);
}

void main() {
  // The reveal wipes the panel in from the bottom up, with a soft edge.
  float edge = 1.0 - uReveal * 1.12;
  float shown = smoothstep(edge - 0.06, edge + 0.06, vUv.y);
  if (shown <= 0.0) discard;
  vec2 split = vec2(uSplit, 0.0);

  // The name and caption.
  vec4 tc = texture(uText, vUv);
  vec4 text = vec4(texture(uText, vUv + split).r, tc.g, texture(uText, vUv - split).b, tc.a);
  text.a = max(text.a, max(text.r, text.b));

  // The picture, inside its rounded frame, with a thin bright rim on the panel in focus.
  vec2 px = vUv * uSize;
  vec2 hs = uImg.zw * 0.5;
  vec2 q = abs(px - (uImg.xy + hs)) - hs + uRadius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float inside = 1.0 - smoothstep(-0.75, 0.75, d);
  float rim = (1.0 - smoothstep(0.0, 1.6, abs(d + 0.8))) * uFocus;
  vec2 local = (px - uImg.xy) / uImg.zw;
  vec2 puv = photoUv(local);
  vec3 photo = vec3(texture(uPhoto, puv + split * 1.4).r, texture(uPhoto, puv).g, texture(uPhoto, puv - split * 1.4).b);
  // A soft sheen across the top of the picture
  photo += vec3(0.06) * smoothstep(0.35, 0.0, local.y);

  vec4 col = vec4(photo, 1.0) * inside + text * (1.0 - inside);
  col.rgb = mix(col.rgb, uRim, rim * 0.85);
  col.a = max(col.a, rim * 0.85);
  // The far sides of the swell fall a little into shade, and panels away from the middle dim a touch.
  col.rgb *= (1.0 - vBack * 0.3) * mix(0.78, 1.0, uFocus);
  o = col * shown;
}`;

/** Reads a theme colour (CSS custom property) as a canvas colour string. */
function cssVar(el: Element, name: string, fallback: string) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}
/** A CSS colour as linear-ish 0..1 RGB, through a 1px canvas. */
function rgbOf(color: string): [number, number, number] {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
  return [r / 255, gg / 255, b / 255];
}

/**
 * An endless WebGL carousel that swells when it moves. A looping strip of
 * panels, each a picture with its name above and a line under it, glides
 * across a full-screen stage as the page scrolls through it (pinned), or as
 * you drag and throw it. The faster it goes, the more the panel passing the
 * middle swells toward you while the rest sink back, and the more the
 * pictures split into colour; stop, and it eases flat again.
 *
 * Adapted for this site from a component Pushkar supplied: scroll-driven
 * instead of capturing the wheel, theme-aware type, crisp vector pictures,
 * a focus rim, a progress custom property (--arc-progress) for overlays,
 * and it runs on the page's shared frame clock and sleeps when idle.
 */
export function ArcGallery({
  items,
  trackRef,
  curve = 1,
  split = 1,
  parallax = 1,
  ratio = 1.6,
  titleWeight = 600,
  captionWeight = 400,
  cursor,
  onSelect,
  onCenter,
  onFail,
  children,
  overlay,
  className = "",
}: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const settings = useRef({ curve, split, parallax });
  const handlers = useRef({ onSelect, onCenter, onFail });
  useEffect(() => {
    settings.current = { curve, split, parallax };
    handlers.current = { onSelect, onCenter, onFail };
  });

  useEffect(() => {
    const pane = panel.current!;
    const el = canvas.current!;
    const dot = pane.querySelector<HTMLDivElement>("[data-cursor]");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = el.getContext("webgl2", { premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" });
    if (!gl) {
      handlers.current.onFail?.();
      return;
    }
    const n = items.length;
    if (!n) return;

    // The program and one finely divided plane, shared by every panel, so it can bend smoothly.
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const vs = shader(gl.VERTEX_SHADER, VERT);
    const fs = shader(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "aPos"); // before linking, so the plane is always attribute 0
    gl.linkProgram(prog);
    // The link finishes on the GPU in the background where supported; asking for its status straight away would
    // make the page wait for it. Drawing starts once it reports done.
    const parallel = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
    let linked = false;
    const checkLink = () => {
      if (linked) return true;
      if (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn("ArcGallery shader:", gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
        handlers.current.onFail?.();
        return false;
      }
      linked = true;
      return true;
    };

    const SX = 48;
    const SY = 6;
    const verts: number[] = [];
    for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) verts.push(i / SX - 0.5, j / SY - 0.5);
    const idx: number[] = [];
    for (let j = 0; j < SY; j++)
      for (let i = 0; i < SX; i++) {
        const a = j * (SX + 1) + i;
        idx.push(a, a + 1, a + SX + 1, a + 1, a + SX + 2, a + SX + 1);
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    let U: Record<string, WebGLUniformLocation | null> | null = null;
    const uniforms = () => {
      const u = (name: string) => gl.getUniformLocation(prog, name);
      return {
        view: u("uView"), center: u("uCenter"), size: u("uSize"), bend: u("uBend"), dist: u("uDist"), split: u("uSplit"),
        reveal: u("uReveal"), text: u("uText"), photo: u("uPhoto"), img: u("uImg"), radius: u("uRadius"),
        aspect: u("uPhotoAspect"), par: u("uPar"), zoom: u("uZoom"), focus: u("uFocus"), rim: u("uRim"),
      };
    };

    // Each panel has two textures: its name and caption drawn on a canvas, and the photo, so the photo can drift
    // inside its frame while everything bends as one.
    const pictures = items.map((it) => {
      if (!it.image) return null;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.src = it.image;
      return img;
    });
    const aspects = items.map(() => ratio);
    const textures = items.map(() => gl.createTexture()!);
    const photos = items.map(() => gl.createTexture()!);
    let disposed = false;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let size = { w: 0, h: 0, img: 0, top: 0, name: 0, cap: 0, wrap: 0 };
    let gap = 0;
    let colors = { title: "#fff", ink: "rgba(255,255,255,0.7)", rim: [1, 1, 1] as [number, number, number], soft: "#333", accent: "#9db4ff" };
    const readColors = () => {
      colors = {
        title: cssVar(pane, "--ink", "#fff"),
        ink: cssVar(pane, "--ink-3", "rgba(255,255,255,0.7)"),
        accent: cssVar(pane, "--accent", "#9db4ff"),
        soft: cssVar(pane, "--surface-2", "#222"),
        rim: rgbOf(cssVar(pane, "--accent", "#9db4ff")),
      };
    };

    const setTex = (tex: WebGLTexture, src: TexImageSource, mip: boolean, premul: boolean) => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };

    // Pictures are drawn to a canvas at the size they are shown (plus the parallax room): a vector picture without
    // a width and height would otherwise rasterise at the browser's 300px default and look soft.
    const upload = (i: number) => {
      if (disposed || !size.w) return;
      const img = pictures[i];
      const tw = Math.min(2048, Math.round(size.w * dpr * Math.max(1.3, zoomFor(settings.current.parallax) * 1.05)));
      if (img && img.complete && img.naturalWidth) {
        aspects[i] = img.naturalWidth / img.naturalHeight;
        const th = Math.round(tw / aspects[i]);
        const c = document.createElement("canvas");
        c.width = tw;
        c.height = th;
        c.getContext("2d")!.drawImage(img, 0, 0, tw, th);
        setTex(photos[i], c, true, false);
        return;
      }
      // No picture: a soft tinted card with the project's initial
      const th = Math.round(tw / ratio);
      aspects[i] = ratio;
      const c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      const g = c.getContext("2d")!;
      const grad = g.createLinearGradient(0, 0, tw, th);
      grad.addColorStop(0, colors.soft);
      grad.addColorStop(1, colors.accent);
      g.fillStyle = grad;
      g.fillRect(0, 0, tw, th);
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.font = `600 ${Math.round(th * 0.42)}px ${getComputedStyle(pane).fontFamily}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(items[i].title[0] ?? "", tw / 2, th / 2);
      setTex(photos[i], c, true, false);
    };

    const paint = (i: number) => {
      if (disposed) return;
      const it = items[i];
      const cw = Math.round(size.w * dpr);
      const ch = Math.round(size.h * dpr);
      if (!cw || !ch) return;
      const family = getComputedStyle(pane).fontFamily;
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d")!;
      const name = size.name * dpr;
      g.font = `${titleWeight} ${name}px ${family}`;
      g.fillStyle = colors.title;
      g.textBaseline = "top";
      g.fillText(it.title, 0, 0);
      // the number, right-aligned on the same line
      g.font = `500 ${name * 0.72}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      g.fillStyle = colors.ink;
      g.textAlign = "right";
      g.fillText(String(i + 1).padStart(2, "0"), cw, name * 0.18);
      g.textAlign = "left";
      const top = size.top * dpr;
      const ih = size.img * dpr;
      if (it.caption) {
        const fsz = size.cap * dpr;
        g.font = `${captionWeight} ${fsz}px ${family}`;
        g.fillStyle = colors.ink;
        let line = "";
        let y = top + ih + fsz * 1.1;
        let lines = 0;
        for (const word of it.caption.split(" ")) {
          const test = line ? `${line} ${word}` : word;
          if (g.measureText(test).width > size.wrap * dpr && line) {
            if (lines === 2) {
              line += "…";
              break;
            }
            g.fillText(line, 0, y);
            lines++;
            line = word;
            y += fsz * 1.35;
          } else line = test;
        }
        if (line) g.fillText(line, 0, y);
      }
      setTex(textures[i], c, false, true);
    };
    const paintAll = () => items.forEach((_, i) => paint(i));
    const uploadAll = () => items.forEach((_, i) => upload(i));

    const layout = () => {
      W = pane.clientWidth;
      H = pane.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
      const phone = W < 640;
      // A tablet held upright gets the phone's large single panel, not a laptop's small row.
      const upright = !phone && W < 1024 && H > W;
      const w = phone
        ? Math.min(W * 0.78, 380)
        : upright
          ? Math.min(W * 0.62, 540)
          : Math.min(W * 0.34, 560, (H * 0.6) / (0.044 * 1.6 + 1 / ratio + 0.033 * 5.15));
      const name = Math.max(w * 0.046, 15);
      const cap = Math.max(w * 0.031, 13);
      const wrap = phone ? w * 0.94 : w * 0.8;
      const top = name * 1.7;
      const img = w / ratio;
      size = { w, h: top + img + cap * (1.1 + 1.35 * 3), img, top, name, cap, wrap };
      gap = phone ? 16 : upright ? 22 : 34;
      paintAll();
      uploadAll();
    };

    let then = performance.now();
    let started = false;
    const pos = { x: 0, v: 0 }; // where the strip is, in panels, on a soft spring
    const bend = { x: 0, v: 0 };
    // Dragging or swiping moves the strip too, with a throw that carries and slows.
    const drag = { off: 0, vel: 0, down: false, x: 0, t: 0, v: 0, moved: 0, id: -1 };
    let born = Infinity;
    const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, inside: false };
    let hovered = -1;
    let centred = -1;
    let lastProgress = -1;
    const hits: { x: number; i: number }[] = [];

    /** 0..1 through the pinned track. */
    const scrollProgress = () => {
      const track = trackRef?.current;
      if (!track) return 0;
      const r = track.getBoundingClientRect();
      const travel = r.height - window.innerHeight;
      return travel > 0 ? clamp(-r.top / travel) : 0;
    };

    let off: (() => void) | null = null;
    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - then) / 1000));
      then = now;
      if (!checkLink()) return; // still compiling: try next frame
      U ??= uniforms();
      const { curve, split, parallax } = settings.current;

      // The page scroll walks the strip through every panel; a drag or a throw adds to it, without end.
      const progress = scrollProgress();
      const stepPx = size.w + gap;
      if (!drag.down) {
        drag.off += drag.vel * dt;
        drag.vel *= Math.exp(-dt * 2.2);
      }
      const goal = progress * (n - 1) + drag.off;
      if (!started) {
        pos.x = goal;
        started = true;
      }
      const sub = Math.ceil(dt / 0.008) || 1;
      for (let q = 0; q < sub; q++) {
        const h = dt / sub;
        // Soft and nearly critically damped, so the strip glides after the scroll and lands without a bounce.
        pos.v += (34 * (goal - pos.x) - 2 * Math.sqrt(34) * 0.95 * pos.v) * h;
        pos.x += pos.v * h;
        const target = reduced ? 0 : Math.min(1.4, Math.abs(pos.v) * 0.55) * curve;
        bend.v += (28 * (target - bend.x) - 2 * Math.sqrt(28) * 0.8 * bend.v) * h;
        bend.x += bend.v * h;
      }
      if (reduced) pos.x = goal;
      const spl = reduced ? 0 : clamp(pos.v * 0.0022, -0.008, 0.008) * split;

      // Overlays read these without React renders
      const shown = ((((pos.x % n) + n) % n) / Math.max(1, n - 1));
      const pr = Math.round(clamp(shown) * 1000) / 1000;
      if (pr !== lastProgress) {
        lastProgress = pr;
        pane.style.setProperty("--arc-progress", String(pr));
      }
      const c = ((Math.round(pos.x) % n) + n) % n;
      if (c !== centred) {
        centred = c;
        handlers.current.onCenter?.(c);
      }

      gl.viewport(0, 0, el.width, el.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform2f(U.view, W, H);
      gl.uniform2f(U.size, size.w, size.h);
      gl.uniform1f(U.bend, bend.x);
      gl.uniform1f(U.dist, Math.max(900, W * 1.1));
      gl.uniform1f(U.split, spl);
      gl.uniform1i(U.text, 0);
      gl.uniform1i(U.photo, 1);
      gl.uniform4f(U.img, 0, size.top, size.w, size.img);
      gl.uniform1f(U.radius, 14);
      gl.uniform1f(U.zoom, reduced ? 1.04 : zoomFor(parallax));
      gl.uniform3f(U.rim, colors.rim[0], colors.rim[1], colors.rim[2]);
      const cy = -H * 0.02;
      hovered = -1;
      hits.length = 0;
      let cursorMoving = false;
      const since = reduced ? 99 : (performance.now() - born) / 1000;
      const base = Math.floor(pos.x);
      const reach = Math.ceil((W / 2 + size.w) / stepPx) + 1;
      for (let k = base - reach; k <= base + reach; k++) {
        const i = ((k % n) + n) % n;
        const x = (k - pos.x) * stepPx;
        if (Math.abs(x) > W / 2 + size.w) continue;
        // Panels reveal one after another from left to right, each wiping up from the bottom as it rises.
        const t = clamp((since - 0.15 - ((x + W / 2) / W) * 0.45) / 1.1);
        const rv = 1 - (1 - t) ** 3;
        if (rv <= 0) continue;
        gl.uniform1f(U.reveal, rv);
        // The drift eases to its full room by the time a panel is half a screen out.
        gl.uniform1f(U.par, reduced || !parallax ? 0 : Math.sin(clamp(x / (W * 0.5), -1, 1) * Math.PI * 0.5));
        gl.uniform1f(U.aspect, aspects[i]);
        gl.uniform1f(U.focus, clamp(1 - Math.abs(x) / stepPx));
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, photos[i]);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.uniform2f(U.center, x, cy);
        hits.push({ x, i });
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        const top = cy - size.h / 2 + size.top;
        if (ptr.inside && !drag.down && Math.abs(ptr.tx - x) < size.w / 2 && ptr.ty > top && ptr.ty < top + size.img) hovered = i;
      }

      // The round button eases after the pointer and grows in over a picture.
      if (dot) {
        const k = 1 - Math.exp(-dt * 10);
        ptr.x += (ptr.tx - ptr.x) * k;
        ptr.y += (ptr.ty - ptr.y) * k;
        const onGoal = hovered >= 0 && !reduced ? 1 : 0;
        if (Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 0.3 || Math.abs(onGoal - ptr.on) > 1e-3) cursorMoving = true;
        ptr.on += (onGoal - ptr.on) * (1 - Math.exp(-dt * 9));
        dot.style.transform = `translate3d(${(W / 2 + ptr.x).toFixed(1)}px, ${(H / 2 + ptr.y).toFixed(1)}px, 0) translate(-50%, -50%) scale(${ptr.on.toFixed(3)})`;
      }
      el.style.cursor = hovered >= 0 ? "none" : drag.down ? "grabbing" : "grab";

      // Rest once the reveal is done and everything has settled, or when off screen; scrolling, the pointer or a
      // resize wakes it.
      const moving =
        since < 2 || Math.abs(goal - pos.x) > 1e-4 || Math.abs(pos.v) > 1e-3 || bend.x > 1e-3 || Math.abs(bend.v) > 1e-3 || drag.down || Math.abs(drag.vel) > 1e-3 || cursorMoving;
      if (!visible || !moving) sleep();
    };

    let visible = false;
    const sleep = () => {
      off?.();
      off = null;
    };
    const wake = () => {
      if (off || !visible || disposed) return;
      then = performance.now();
      off = onFrame(frame, 14);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && stale) repaint();
        else if (visible) wake();
        else sleep();
      },
      { rootMargin: "200px" },
    );
    io.observe(pane);

    readColors();
    layout();
    // The reveal starts once the pictures and the type are ready, so nothing pops in half drawn.
    void Promise.all([document.fonts?.ready, ...pictures.map((img) => img?.decode().catch(() => undefined))]).then(() => {
      if (disposed) return;
      paintAll();
      uploadAll();
      born = performance.now();
      wake();
    });

    let timer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        layout();
        wake();
      }, 80);
    });
    ro.observe(pane);
    // Theme switch: the type and the rim follow. Repainting every card is real
    // work, so off screen it waits until the gallery is next seen (it would
    // otherwise run right as the switch starts and hold the reveal up).
    let stale = false;
    const repaint = () => {
      stale = false;
      readColors();
      paintAll();
      uploadAll();
      wake();
    };
    const mo = new MutationObserver(() => {
      if (visible) repaint();
      else stale = true;
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const onScroll = () => wake();
    window.addEventListener("scroll", onScroll, { passive: true });
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const b = pane.getBoundingClientRect();
      ptr.tx = e.clientX - b.left - b.width / 2;
      ptr.ty = e.clientY - b.top - b.height / 2;
      if (!ptr.inside) {
        ptr.x = ptr.tx;
        ptr.y = ptr.ty;
      }
      ptr.inside = true;
      wake();
    };
    const onLeave = () => {
      ptr.inside = false;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if (reduced || e.button !== 0) return;
      drag.down = true;
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.t = performance.now();
      drag.v = 0;
      drag.vel = 0;
      drag.moved = 0;
      wake();
    };
    const onDrag = (e: PointerEvent) => {
      if (!drag.down || e.pointerId !== drag.id) return;
      const now = performance.now();
      const dx = e.clientX - drag.x;
      drag.moved += Math.abs(dx);
      if (drag.moved > 6 && !pane.hasPointerCapture(e.pointerId)) pane.setPointerCapture(e.pointerId);
      const step = Math.max(1, size.w + gap);
      drag.off -= dx / step;
      const v = -dx / step / Math.max(0.008, (now - drag.t) / 1000);
      drag.v += (v - drag.v) * 0.35;
      drag.x = e.clientX;
      drag.t = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag.down || e.pointerId !== drag.id) return;
      drag.down = false;
      drag.vel = clamp(drag.v, -6, 6);
      wake();
    };
    // A click opens the panel under the cursor; a tap (no cursor on touch) opens the picture it landed on.
    const onClick = (e: MouseEvent) => {
      if (drag.moved > 6) return;
      let at = hovered;
      if (at < 0) {
        const b = pane.getBoundingClientRect();
        const tx = e.clientX - b.left - b.width / 2;
        const ty = e.clientY - b.top - b.height / 2;
        const top = -H * 0.02 - size.h / 2 + size.top;
        const hit = hits.find((h) => Math.abs(tx - h.x) < size.w / 2 && ty > top && ty < top + size.img);
        if (hit) at = hit.i;
      }
      if (at >= 0) handlers.current.onSelect?.(at);
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      handlers.current.onFail?.();
    };
    el.addEventListener("webglcontextlost", onLost);
    pane.addEventListener("pointermove", onMove);
    pane.addEventListener("pointerleave", onLeave);
    pane.addEventListener("pointerdown", onDown);
    pane.addEventListener("pointermove", onDrag);
    pane.addEventListener("pointerup", onUp);
    pane.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick);
    return () => {
      disposed = true;
      sleep();
      io.disconnect();
      clearTimeout(timer);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("webglcontextlost", onLost);
      pane.removeEventListener("pointermove", onMove);
      pane.removeEventListener("pointerleave", onLeave);
      pane.removeEventListener("pointerdown", onDown);
      pane.removeEventListener("pointermove", onDrag);
      pane.removeEventListener("pointerup", onUp);
      pane.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick);
      // Free what we made, but keep the context: React's dev double mount hands the same canvas back.
      textures.forEach((t) => gl.deleteTexture(t));
      photos.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ibo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [items, titleWeight, captionWeight, ratio, trackRef]);

  return (
    <div ref={panel} className={`relative h-svh touch-pan-y overflow-hidden select-none ${className}`}>
      {children}
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {overlay}
      {cursor && (
        <div data-cursor aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-10 will-change-transform" style={{ transform: "scale(0)" }}>
          {cursor}
        </div>
      )}
    </div>
  );
}
