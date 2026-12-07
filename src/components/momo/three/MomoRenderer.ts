import * as THREE from "three";
import { onFrame } from "@/lib/frame";
import { onOutfitChange, readOutfit, type OutfitId } from "../wardrobe/outfits";
import { Wardrobe } from "../wardrobe/rig";

/**
 * Mikuro: a pearl-white mochi cat with a chrome-rimmed face screen, glowing
 * ears and starlit headphones, rendered with Three.js. Everything is built
 * from geometry (no model files), so it loads instantly.
 *
 * "2D face + 3D presence": the body, ears and headphones are real 3D, while
 * the face is drawn every frame onto a canvas that is wrapped onto the curved
 * face plate. That makes the face as expressive as a cartoon (squeezed > <
 * eyes, ^ ^ smiles, an LED visor) while the shell catches real reflections.
 *
 * All motion goes through frame-rate independent damping and springs, so it
 * stays smooth on 60 Hz, 120 Hz and slow devices alike.
 */

export const EXPRESSIONS = [
  "idle",
  "blinking",
  "happy",
  "excited",
  "curious",
  "thinking",
  "confused",
  "surprised",
  "sleeping",
  "talking",
  "listening",
  "coffee",
  "yawning",
  "stretching",
  "smug",
  "angry",
] as const;
export type Expression = (typeof EXPRESSIONS)[number];

type Fx = "bang" | "question" | "zzz" | "sparkle";

type Pose = {
  // face (drawn)
  open: number; // eyes: 1 open → 0 closed
  arc: number; // shape of closed eyes: +1 happy ^, −1 sleepy ‿
  squeeze: number; // > < eyes
  eyeScale: number;
  asym: number; // right eye squints (confused)
  brow: number; // angry brows
  w: number; // the ω mouth
  mouth: number; // open mouth
  round: number; // 0 wide D smile → 1 round o
  blush: number;
  visor: number; // LED shades
  gaze?: [number, number];
  // body
  tilt: number;
  pitch: number;
  earSpread: number;
  earFold: number;
  earAsym: number;
  glow: number; // headphones + ears
  ring: string; // headphone light colour
  bob: number; // bounce impulse on entering
  sway: number;
  hop: number; // keeps hopping (excited)
  fx: Fx[];
};

const BASE: Pose = {
  open: 1,
  arc: 1,
  squeeze: 0,
  eyeScale: 1,
  asym: 0,
  brow: 0,
  w: 1,
  mouth: 0,
  round: 0,
  blush: 0.2,
  visor: 0,
  tilt: 0,
  pitch: 0,
  earSpread: 0,
  earFold: 0,
  earAsym: 0,
  glow: 1,
  ring: "#5b7cff",
  bob: 0,
  sway: 1,
  hop: 0,
  fx: [],
};
const pose = (p: Partial<Pose>): Pose => ({ ...BASE, ...p });

const POSES: Record<Expression, Pose> = {
  idle: pose({}),
  blinking: pose({}),
  happy: pose({ open: 0, arc: 1, w: 0, mouth: 0.55, blush: 0.85, tilt: -0.08, pitch: -0.05, glow: 1.3, ring: "#8b7dff", bob: 0.5, sway: 1.5, fx: ["sparkle"] }),
  excited: pose({ squeeze: 1, w: 0, mouth: 0.75, round: 0.1, blush: 0.9, pitch: -0.08, earSpread: -0.12, earFold: -0.15, glow: 1.9, ring: "#7f8cff", bob: 1, sway: 1.4, hop: 1, fx: ["bang", "sparkle"] }),
  curious: pose({ eyeScale: 1.12, tilt: 0.24, pitch: -0.03, earSpread: -0.05, earFold: -0.1, earAsym: 0.18, glow: 1.3, ring: "#6f9bff", bob: 0.2, sway: 0.8 }),
  thinking: pose({ open: 0.88, w: 0.5, tilt: -0.16, pitch: -0.1, earSpread: 0.08, earAsym: -0.08, ring: "#5fd4ff", gaze: [-0.75, 0.85], sway: 0.5, fx: ["question"] }),
  confused: pose({ asym: 0.3, w: 0.35, mouth: 0.12, round: 1, tilt: 0.3, earSpread: 0.2, earFold: 0.25, earAsym: 0.4, ring: "#ffd84d", gaze: [0.4, 0.2], sway: 0.6, fx: ["question"] }),
  surprised: pose({ eyeScale: 1.2, w: 0, mouth: 0.45, round: 1, blush: 0.3, pitch: 0.05, earSpread: -0.2, earFold: -0.3, glow: 2, ring: "#9fc0ff", bob: 1.2, sway: 0.4, fx: ["bang"] }),
  sleeping: pose({ open: 0, arc: -1, w: 0.8, blush: 0.35, tilt: -0.14, pitch: 0.16, earSpread: 0.3, earFold: 0.4, glow: 0.25, ring: "#3d4a9e", sway: 0.35, fx: ["zzz"] }),
  talking: pose({ blush: 0.35, earSpread: -0.04, earFold: -0.05, glow: 1.4 }),
  listening: pose({ eyeScale: 1.08, tilt: 0.12, pitch: -0.02, earSpread: -0.22, earFold: -0.25, glow: 2.2, ring: "#39d0ff", gaze: [0, 0], sway: 0.6 }),
  coffee: pose({ open: 0.42, arc: 1, blush: 0.5, tilt: -0.07, pitch: 0.05, earSpread: 0.1, earFold: 0.1, glow: 0.9, ring: "#c89bff", gaze: [0.45, 0.55], sway: 0.5 }),
  yawning: pose({ open: 0, arc: -1, squeeze: 0.35, w: 0, mouth: 1, round: 0.85, tilt: 0.1, pitch: -0.2, earSpread: 0.16, earFold: 0.3, glow: 0.6, sway: 0.3 }),
  stretching: pose({ open: 0, arc: 1, squeeze: 0.25, blush: 0.45, pitch: -0.14, earSpread: -0.16, earFold: -0.22, glow: 0.9, bob: 0.3, sway: 0.2 }),
  smug: pose({ visor: 1, w: 1, tilt: 0.13, pitch: -0.04, earSpread: 0.04, earAsym: 0.1, glow: 1.5, ring: "#4f7bff", gaze: [0.6, -0.1], bob: 0.2, sway: 0.7, fx: ["sparkle"] }),
  angry: pose({ open: 0.82, brow: 1, w: 0.5, blush: 0.6, pitch: 0.12, earSpread: 0.42, earFold: 0.6, glow: 2.3, ring: "#ff4d6d", bob: 0.9, sway: 0.2 }),
};

const damp = (cur: number, target: number, lambda: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Damped spring for bouncy motion (bob, ear flicks, pops). */
class Spring {
  v = 0;
  x = 0;
  constructor(
    private k = 120,
    private c = 14,
  ) {}
  step(target: number, dt: number) {
    const a = -this.k * (this.x - target) - this.c * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
    return this.x;
  }
  kick(v: number) {
    this.v += v;
  }
}

// ---------------------------------------------------------------------------
// Proportions (shared with ../wardrobe/rig.ts)
// ---------------------------------------------------------------------------
export const BODY = { SX: 1.16, SY: 0.9, SZ: 0.96 } as const;
const { SX, SY, SZ } = BODY;
/** z of the body surface at (x, y), for placing things on the shell. */
const surfZ = (x: number, y: number) => SZ * Math.sqrt(Math.max(0, 1 - (x / SX) ** 2 - (y / SY) ** 2));
// The face plate: an ellipse on the front of the shell
const FA = 0.86; // half width
const FB = 0.66; // half height
const FY = -0.05; // centre height
// Her face never covers more than ~400 device px (the canvas tops out at 640),
// and a 1024 texture cost a 4 MB GPU upload on every expression change
const FACE_PX = 640;
// Feature layout on the face, in world units from the plate's centre
const EYE_X = 0.33;
const EYE_Y = 0.03;
const MOUTH_Y = -0.15;

// LED visor glyphs (5×3), drawn as pixels
const LED_HAPPY = ["..#..", ".#.#.", "#...#"];
const LED_BLINK = [".....", "#####", "....."];

/** A pearl shell with a soft blue fresnel rim, like the character sheet's glow. */
function addRim(material: THREE.MeshPhysicalMaterial, rim: { value: THREE.Color }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = rim;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRim;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          totalEmissiveRadiance += uRim * pow(1.0 - ndv, 2.6);
        }`,
      );
  };
  material.customProgramCacheKey = () => "mikuro-pearl-rim";
}

/** A small canvas texture for a floating effect sprite. */
function fxTexture(kind: Fx) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.strokeStyle = g.fillStyle = "#ffffff";
  g.lineCap = "round";
  g.lineJoin = "round";
  if (kind === "bang") {
    // three excited tick marks, like a manga "!!"
    g.lineWidth = 11;
    for (const [x0, y0, x1, y1] of [
      [30, 92, 44, 30],
      [62, 98, 70, 24],
      [94, 100, 100, 48],
    ]) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
  } else if (kind === "question") {
    g.lineWidth = 12;
    g.beginPath();
    g.arc(64, 44, 24, Math.PI * 1.05, Math.PI * 2.25);
    g.quadraticCurveTo(64, 66, 64, 80);
    g.stroke();
    g.beginPath();
    g.arc(64, 104, 7.5, 0, Math.PI * 2);
    g.fill();
  } else if (kind === "zzz") {
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(34, 38);
    g.lineTo(94, 38);
    g.lineTo(34, 94);
    g.lineTo(94, 94);
    g.stroke();
  } else {
    // four-point sparkle
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 58 : 12;
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A soft radial blob (the glow pooled under Mikuro). */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A rounded triangle (cat ear) as a 2D shape, base on y = 0. */
function earShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, 0);
  s.lineTo(w / 2 - r, 0);
  s.quadraticCurveTo(w / 2, 0, w / 2 - r * 0.35, r * 0.9);
  s.lineTo(r * 0.45, h - r * 0.8);
  s.quadraticCurveTo(0, h + r * 0.1, -r * 0.45, h - r * 0.8);
  s.lineTo(-w / 2 + r * 0.35, r * 0.9);
  s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
  return s;
}

/** A four-point star, for the headphone caps. */
function starShape(r: number, inner: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 === 0 ? r : inner;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return s;
}

export type RendererOptions = {
  /** Pixel size of the drawing buffer (CSS can scale it). */
  size?: number;
  dark?: boolean;
  reducedMotion?: boolean;
};

type FaceState = {
  open: number;
  arc: number;
  squeeze: number;
  eyeScale: number;
  asym: number;
  brow: number;
  w: number;
  mouth: number;
  round: number;
  blush: number;
  visor: number;
  gx: number;
  gy: number;
};

export class MomoRenderer {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  /**
   * The chrome glint: a soft band of light that sweeps across her every few
   * seconds, whatever she wears. Drawn as one quad after her, blended by the
   * canvas's own alpha (DstAlpha · src + dst), so it lights only her pixels
   * and leaves the transparent background alone.
   */
  private glint = (() => {
    const u = { uSweep: { value: -1 }, uDark: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.DstAlphaFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uSweep; uniform float uDark;
        void main() {
          // a diagonal band, bright core and a soft halo, travelling left to right
          float x = (vUv.x + (1.0 - vUv.y) * 0.55) * 0.66 - uSweep;
          float core = exp(-x * x / 0.0009);
          float halo = exp(-x * x / 0.012) * 0.35;
          vec3 tint = mix(vec3(0.92, 0.95, 1.0), vec3(0.78, 0.86, 1.0), uDark);
          gl_FragColor = vec4(tint * (core * 0.55 + halo * 0.3) * mix(0.75, 1.0, uDark), 1.0);
        }`,
    });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    return { scene, u, cam: new THREE.Camera(), next: 2.5, at: -1 };
  })();
  private root = new THREE.Group(); // flight lean, effects
  private head = new THREE.Group(); // the character
  private shell!: THREE.MeshPhysicalMaterial;
  private rim = { value: new THREE.Color("#3b55ff") };
  private earL!: THREE.Group;
  private earR!: THREE.Group;
  private earGlow!: THREE.MeshPhysicalMaterial;
  private phones: { group: THREE.Group; ring: THREE.Mesh; star: THREE.Mesh }[] = [];
  private ringMat!: THREE.MeshBasicMaterial;
  private starMat!: THREE.MeshBasicMaterial;
  private haloMat!: THREE.MeshBasicMaterial;
  private backGlow!: THREE.Sprite;
  private orbit!: THREE.Mesh;
  private orbitGroup!: THREE.Group;
  private orbitMat!: THREE.ShaderMaterial;
  private orbitU = { uColor: { value: new THREE.Color("#6f86ff") }, uOpacity: { value: 0.9 } };
  private orbitSpark!: THREE.Sprite;
  private pool!: THREE.Sprite;
  private fx: { kind: Fx; sprite: THREE.Sprite; mat: THREE.SpriteMaterial; phase: number; amt: number; pop: Spring }[] = [];

  // the face
  private faceCanvas!: HTMLCanvasElement;
  private faceCtx!: CanvasRenderingContext2D;
  private faceTex!: THREE.CanvasTexture;
  private glowCanvas!: HTMLCanvasElement;
  private glowCtx!: CanvasRenderingContext2D;
  private glowTex!: THREE.CanvasTexture;
  private faceKey = "";
  private glowLit = false;

  private envTargets: Partial<Record<"dark" | "light", THREE.WebGLRenderTarget>> = {};
  private pmrem: THREE.PMREMGenerator;
  private pmremWarm = false;
  private envBuilds: Partial<Record<"dark" | "light", Promise<THREE.WebGLRenderTarget>>> = {};
  private dark = true;
  private compiled = false;
  private mug!: THREE.Group;
  private steam: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  private bufferPx = 0;
  private quality = 1;
  private displayPx = 320;
  private lastResize = 0;
  private sizeChangedAt = 0;
  private glowWasLit = true;
  private slowFrames = 0;
  private frames = 0;
  /** The shortest frame seen lately: the display's (or browser's) refresh interval. */
  private steadyFrame = 1;
  private sinceRender = 0;
  private idleHandle = 0;

  private expression: Expression = "idle";
  private talking = false;
  private level = { current: -1 } as { current: number };
  private pointer: [number, number] = [0, 0];
  private velocity: [number, number] = [0, 0];
  private reduced: boolean;

  // animated state
  private f: FaceState = { open: 1, arc: 1, squeeze: 0, eyeScale: 1, asym: 0, brow: 0, w: 1, mouth: 0, round: 0, blush: 0.2, visor: 0, gx: 0, gy: 0 };
  private s = {
    tilt: 0,
    pitch: 0,
    yaw: 0,
    earSpread: 0,
    earFold: 0,
    earAsym: 0,
    glow: 1,
    talk: 0,
    leanX: 0,
    leanZ: 0,
    mug: 0,
    yawn: 0,
    stretch: 0,
    angry: 0,
    envYaw: 0,
    envPitch: 0,
    starSpin: 0,
  };
  private ring = new THREE.Color("#5b7cff");
  private ringTarget = new THREE.Color("#5b7cff");
  private blinkL = 0;
  private blinkR = 0;
  private blinkTarget: [number, number] = [0, 0];
  private nextBlink = 1.5;
  private bob = new Spring(140, 11);
  private sway = new Spring(70, 9);
  private twitchL = new Spring(260, 10);
  private twitchR = new Spring(260, 10);
  private nextTwitch = 3;
  private nextHop = 0;
  // little things she does on her own when nothing is going on
  private nextAct = 3;
  private act: { kind: "look" | "tilt" | "smile" | "wink"; until: number; gaze?: [number, number]; side?: 1 | -1 } | null = null;
  private ledBlink = 0;
  private nextLedBlink = 2.5;
  private t = 0;
  private last = 0;
  private offFrame: (() => void) | null = null;
  private running = false;
  private disposed = false;
  private wardrobe: Wardrobe | null = null;
  private unfollowOutfit = () => {};

  constructor(opts: RendererOptions = {}) {
    const size = opts.size ?? 512;
    this.reduced = Boolean(opts.reducedMotion);
    this.canvas = document.createElement("canvas");
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
    // Shader error checks force the page to wait on the GPU (seconds on first load); dev only
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    // The drawing buffer follows the on-screen size (see setDisplaySize)
    this.renderer.setPixelRatio(1);
    this.displayPx = size;
    this.bufferPx = this.targetBuffer();
    this.renderer.setSize(this.bufferPx, this.bufferPx, false);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.camera.position.set(0, 0.12, 7.3);
    this.camera.lookAt(0, 0.1, 0);

    this.build();
    this.setTheme(Boolean(opts.dark));
    this.root.add(this.head);
    this.scene.add(this.root);

    // Mikuro's wardrobe: dressed before the first compile, later changes compile in the background
    this.dress(readOutfit(), false);
    this.unfollowOutfit = onOutfitChange((id) => this.setOutfit(id));

    // Shaders compile in the background (KHR_parallel_shader_compile); drawing
    // before that would make the page wait on the GPU for up to seconds. The
    // reflections come first: her materials compile differently with them, and
    // compiling without them would mean a second, blocking compile later.
    this.dark = Boolean(opts.dark); // boot() picks the reflections by it
    void this.boot(Boolean(opts.dark));

    // Prepare the other theme's reflections while idle, so toggling never hitches
    const prepare = () => {
      if (!this.disposed) void this.envFor(!opts.dark).catch(() => null);
    };
    this.idleHandle = window.setTimeout(() => {
      if (typeof requestIdleCallback === "function") requestIdleCallback(prepare, { timeout: 2000 });
      else prepare();
    }, 1500);
  }

  private async boot(dark: boolean) {
    await this.envFor(dark).catch(() => null);
    if (this.disposed) return;
    const env = this.envTargets[this.dark ? "dark" : "light"];
    if (env) this.scene.environment = env.texture;
    // Hidden pieces (effects, the mug) are compiled too: three skips invisible
    // objects, and each would otherwise compile on the spot the first time it shows
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const compiling = Promise.all([this.renderer.compileAsync(this.scene, this.camera), this.renderer.compileAsync(this.glint.scene, this.glint.cam)]);
    for (const o of hidden) o.visible = false;
    await compiling.catch(() => {});
    this.compiled = true;
    if (!this.running && !this.disposed) this.renderOnce();
  }

  private targetBuffer() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Small on screen, fine detail (whiskers, eye highlights, the scarf's
    // stripes) breaks up at one pixel per pixel, so she is drawn denser there
    // and the browser scales her down: a few hundred pixels square is cheap
    const density = this.displayPx < 260 ? 1.6 : 1.15;
    return clamp(Math.ceil((this.displayPx * dpr * density * this.quality) / 32) * 32, 192, 768);
  }

  /** Renders only as many pixels as the cat occupies on screen. */
  setDisplaySize(cssPx: number) {
    const now = performance.now();
    if (Math.abs(cssPx - this.displayPx) > 0.5) this.sizeChangedAt = now;
    this.displayPx = cssPx;
    // Resizing reallocates the drawing buffer (a stall), so wait until she has
    // finished growing or shrinking: in flight, CSS scaling covers the gap
    if (now - this.sizeChangedAt < 220 || now - this.lastResize < 400) return;
    const target = this.targetBuffer();
    // Never stretch a smaller buffer up (that is what made her look soft and
    // blocky); only shrinking waits for a worthwhile step
    if (target <= this.bufferPx && this.bufferPx - target < 96) return;
    this.lastResize = now;
    this.bufferPx = target;
    this.renderer.setSize(target, target, false);
    if (this.compiled) this.draw(); // resizing clears the canvas
  }

  // ---------------------------------------------------------------------
  // Model
  // ---------------------------------------------------------------------
  private build() {
    // Glossy pearl-white shell (the wardrobe swaps this material for outfits)
    this.shell = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#f4f5fd"),
      metalness: 0.08,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.035,
      iridescence: 0.18,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [280, 560],
      sheen: 0.5,
      sheenColor: new THREE.Color("#9fb0ff"),
      sheenRoughness: 0.4,
      envMapIntensity: 1.15,
    });
    addRim(this.shell, this.rim);
    const bezelMat = new THREE.MeshPhysicalMaterial({ color: "#c3c8e4", metalness: 1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 });
    const grooveMat = new THREE.MeshPhysicalMaterial({ color: "#1b2040", metalness: 0.6, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 });
    const cupMat = new THREE.MeshPhysicalMaterial({ color: "#4a5078", metalness: 1, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 });
    const capMat = new THREE.MeshPhysicalMaterial({ color: "#070914", metalness: 0.3, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8 });

    // Body: a soft mochi, wider than tall, a little flatter underneath
    const bodyGeo = new THREE.SphereGeometry(1, 96, 72);
    const p = bodyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) p.setY(i, y * (1 - 0.12 * -y));
    }
    bodyGeo.scale(SX, SY, SZ);
    bodyGeo.computeVertexNormals();
    this.head.add(new THREE.Mesh(bodyGeo, this.shell));

    // Face plate: a ring mesh laid onto the shell; its UVs map straight to the face canvas
    this.faceCanvas = document.createElement("canvas");
    this.faceCanvas.width = this.faceCanvas.height = FACE_PX;
    this.faceCtx = this.faceCanvas.getContext("2d")!;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 8;
    this.glowCanvas = document.createElement("canvas");
    this.glowCanvas.width = this.glowCanvas.height = FACE_PX / 2;
    this.glowCtx = this.glowCanvas.getContext("2d")!;
    this.glowCtx.fillStyle = "#000";
    this.glowCtx.fillRect(0, 0, FACE_PX / 2, FACE_PX / 2);
    this.glowTex = new THREE.CanvasTexture(this.glowCanvas);
    this.glowTex.colorSpace = THREE.SRGBColorSpace;
    const faceGeo = new THREE.RingGeometry(0.0001, 1, 96, 28);
    const fp = faceGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i) * FA;
      const y = fp.getY(i) * FB + FY;
      fp.setXYZ(i, x, y, surfZ(x, y) + 0.018);
    }
    faceGeo.computeVertexNormals();
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: this.faceTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: this.glowTex,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.4,
      color: new THREE.Color("#ffffff"),
    });
    this.head.add(new THREE.Mesh(faceGeo, faceMat));

    // Bezel around the face: a polished silver lip with a dark groove inside it
    const loop = (scale: number, lift: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2;
        const x = Math.cos(a) * FA * scale;
        const y = Math.sin(a) * FB * scale + FY;
        pts.push(new THREE.Vector3(x, y, surfZ(x, y) + lift));
      }
      return new THREE.CatmullRomCurve3(pts, true);
    };
    this.head.add(new THREE.Mesh(new THREE.TubeGeometry(loop(1.035, 0.01), 320, 0.052, 20, true), bezelMat));
    this.head.add(new THREE.Mesh(new THREE.TubeGeometry(loop(0.985, 0.022), 320, 0.02, 12, true), grooveMat));

    // Ears: rounded triangles, a pearl shell around a glowing blue inner
    const outerGeo = new THREE.ExtrudeGeometry(earShape(0.6, 0.6, 0.17), {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.09,
      bevelSegments: 14,
      curveSegments: 40,
    });
    outerGeo.translate(0, 0, -0.02);
    outerGeo.computeVertexNormals();
    const IW = 0.42;
    const IH = 0.44;
    const innerGeo = new THREE.ShapeGeometry(earShape(IW, IH, 0.09), 40);
    const earTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g = c.getContext("2d")!;
      const grad = g.createRadialGradient(64, 128, 4, 64, 110, 120);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.45, "#7f8fff");
      grad.addColorStop(1, "#141a55");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.repeat.set(1 / IW, 1 / IH);
      t.offset.set(0.5, 0);
      return t;
    })();
    this.earGlow = new THREE.MeshPhysicalMaterial({
      color: "#0a1150",
      emissive: new THREE.Color("#3d5bff"),
      emissiveMap: earTex,
      emissiveIntensity: 1,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    });
    const makeEar = (side: 1 | -1) => {
      const g = new THREE.Group();
      g.position.set(side * 0.62, 0.55, -0.1);
      const outer = new THREE.Mesh(outerGeo, this.shell);
      const inner = new THREE.Mesh(innerGeo, this.earGlow);
      inner.position.set(0, 0.075, 0.125);
      g.add(outer, inner);
      this.head.add(g);
      return g;
    };
    this.earL = makeEar(-1);
    this.earR = makeEar(1);

    // Headphones: dark chrome cups with a glowing ring and a star on the cap
    const cupProfile = [
      [0, 0],
      [0.29, 0],
      [0.32, 0.012],
      [0.338, 0.05],
      [0.342, 0.12],
      [0.334, 0.168],
      [0.312, 0.19],
      [0.28, 0.198],
      [0, 0.198],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const cupGeo = new THREE.LatheGeometry(cupProfile, 96);
    const lipGeo = new THREE.TorusGeometry(0.292, 0.02, 16, 96);
    const haloGeo = new THREE.PlaneGeometry(1.05, 1.05);
    const haloTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const g = c.getContext("2d")!;
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.32, "rgba(255,255,255,0.08)");
      grad.addColorStop(0.43, "rgba(255,255,255,0.95)");
      grad.addColorStop(0.5, "rgba(255,255,255,0.35)");
      grad.addColorStop(0.72, "rgba(255,255,255,0.06)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    this.haloMat = new THREE.MeshBasicMaterial({ map: haloTex, color: "#5b7cff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.ringMat = new THREE.MeshBasicMaterial({ color: "#5b7cff", toneMapped: false });
    this.starMat = new THREE.MeshBasicMaterial({ color: "#b8c8ff", toneMapped: false });
    const ringGeo = new THREE.TorusGeometry(0.228, 0.026, 16, 96);
    const capGeo = new THREE.CircleGeometry(0.19, 48);
    const starGeo = new THREE.ShapeGeometry(starShape(0.13, 0.035));
    for (const side of [-1, 1] as const) {
      const group = new THREE.Group();
      group.position.set(side * (SX - 0.07), -0.03, 0.05);
      group.scale.setScalar(1.15);
      // lathe axis is +y: turn it to face outwards, and a little towards the viewer
      group.rotation.set(0, -side * 0.62, -side * (Math.PI / 2));
      const cup = new THREE.Mesh(cupGeo, cupMat);
      const ring = new THREE.Mesh(ringGeo, this.ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = 0.203;
      const star = new THREE.Mesh(starGeo, this.starMat);
      star.rotation.x = -Math.PI / 2;
      star.position.y = 0.207;
      const lip = new THREE.Mesh(lipGeo, bezelMat);
      lip.rotation.x = Math.PI / 2;
      lip.position.y = 0.188;
      const halo = new THREE.Mesh(haloGeo, this.haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.212;
      group.add(cup, lip, ring, cap, star, halo);
      this.head.add(group);
      this.phones.push({ group, ring, star });
    }

    // Orbit ring and the glow pooled underneath ("3D presence")
    this.orbitMat = new THREE.ShaderMaterial({
      uniforms: this.orbitU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vP; uniform vec3 uColor; uniform float uOpacity;
        void main() {
          float d = length(vP) - 1.48;
          float a = exp(-pow(d / 0.007, 2.0)) + 0.4 * exp(-pow(d / 0.045, 2.0)) + 0.12 * exp(-pow(d / 0.14, 2.0));
          gl_FragColor = vec4(uColor * a * uOpacity, a * uOpacity);
        }`,
    });
    this.orbitGroup = new THREE.Group();
    this.orbitGroup.rotation.set(Math.PI / 2 + 0.2, 0, 0.06);
    this.orbitGroup.position.y = -0.42;
    this.orbit = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.76, 256, 1), this.orbitMat);
    this.orbitGroup.add(this.orbit);
    this.root.add(this.orbitGroup);
    const glowTex = glowTexture();
    this.orbitSpark = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: "#a9b8ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    this.orbitSpark.scale.setScalar(0.16);
    this.orbitGroup.add(this.orbitSpark);
    this.pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: "#4d63ff", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pool.position.set(0, -1.12, -0.4);
    this.pool.scale.set(2.6, 0.55, 1);
    this.root.add(this.pool);
    this.backGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: "#4d63ff", transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.backGlow.position.set(0, 0.05, -1.6);
    this.backGlow.scale.set(3.8, 3.1, 1);
    this.root.add(this.backGlow);

    // Floating effects: "!!", "?", "z", sparkles
    const fxKinds: [Fx, number][] = [
      ["bang", 0],
      ["question", 0],
      ["zzz", 0],
      ["zzz", 0.5],
      ["sparkle", 0],
      ["sparkle", 0.45],
    ];
    const textures = new Map<Fx, THREE.Texture>();
    for (const [kind, phase] of fxKinds) {
      if (!textures.has(kind)) textures.set(kind, fxTexture(kind));
      const mat = new THREE.SpriteMaterial({ map: textures.get(kind)!, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);
      this.fx.push({ kind, sprite, mat, phase, amt: 0, pop: new Spring(220, 13) });
    }

    // Coffee mug (only exists on screen during a coffee break)
    const pinkMetal = new THREE.MeshPhysicalMaterial({ color: "#b9c6ff", metalness: 0.6, roughness: 0.2, clearcoat: 1 });
    this.mug = new THREE.Group();
    const mugProfile = [
      [0, 0],
      [0.13, 0],
      [0.155, 0.02],
      [0.17, 0.24],
      [0.158, 0.24],
      [0.145, 0.04],
      [0, 0.04],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const cup = new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 40), pinkMetal);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 10, 28, Math.PI * 1.25), bezelMat);
    handle.position.set(0.165, 0.12, 0);
    handle.rotation.z = -Math.PI * 0.62;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), new THREE.MeshPhysicalMaterial({ color: "#2a1509", roughness: 0.18, clearcoat: 1 }));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.2;
    this.mug.add(cup, handle, coffee);
    const puff = new THREE.SphereGeometry(0.035, 10, 8);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(puff, mat);
      this.mug.add(mesh);
      this.steam.push({ mesh, mat, phase: i / 3 });
    }
    this.mug.visible = false;
    this.head.add(this.mug);
  }

  // ---------------------------------------------------------------------
  // The face (2D, drawn onto the plate)
  // ---------------------------------------------------------------------
  /** Redraws the face canvas, only when something visible changed. */
  private drawFace() {
    const f = this.f;
    const oL = clamp(Math.min(f.open, 1 - this.blinkL), 0, 1);
    const oR = clamp(Math.min(f.open - f.asym, 1 - this.blinkR), 0, 1);
    const led = this.ledBlink > 0.5 ? 1 : 0;
    const vals = [oL, oR, f.arc, f.squeeze, f.eyeScale, f.brow, f.w, f.mouth, f.round, f.blush, f.visor, f.gx, f.gy];
    // Steps finer than ~1/90 are invisible at this size but cost a full redraw + upload
    const key = vals.map((v) => Math.round(v * 90)).join(",") + (f.visor > 0.01 ? `|${led}|${Math.round(this.t * 6) % 12}` : "");
    if (key === this.faceKey) return;
    this.faceKey = key;

    const g = this.faceCtx;
    const N = FACE_PX;
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Pearl face with a soft inner shade toward the bezel
    const base = g.createRadialGradient(N * 0.46, N * 0.4, N * 0.05, N / 2, N / 2, N * 0.56);
    base.addColorStop(0, "#ffffff");
    base.addColorStop(0.7, "#f7f8fe");
    base.addColorStop(0.92, "#eceefa");
    base.addColorStop(1, "#e2e5f6");
    g.fillStyle = base;
    g.fillRect(0, 0, N, N);
    // World units from the plate centre, y up (the plate stretches it back to round)
    g.setTransform(N / 2 / FA, 0, 0, -N / 2 / FB, N / 2, N / 2);
    g.lineCap = "round";
    g.lineJoin = "round";
    const ink = "#161827";

    // Blush
    if (f.blush > 0.02) {
      for (const side of [-1, 1]) {
        g.save();
        g.translate(side * 0.5, -0.1);
        g.scale(1.6, 1);
        const b = g.createRadialGradient(0, 0, 0, 0, 0, 0.07);
        b.addColorStop(0, `rgba(255,128,176,${0.55 * f.blush})`);
        b.addColorStop(1, "rgba(255,128,176,0)");
        g.fillStyle = b;
        g.beginPath();
        g.arc(0, 0, 0.07, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }

    // Whiskers: two short strokes on each cheek
    g.strokeStyle = "rgba(40,43,66,0.75)";
    g.lineWidth = 0.013;
    for (const side of [-1, 1]) {
      for (const [y0, y1] of [
        [-0.06, -0.035],
        [-0.12, -0.13],
      ]) {
        g.beginPath();
        g.moveTo(side * 0.6, y0);
        g.lineTo(side * 0.71, y1);
        g.stroke();
      }
    }

    // Eyes (hidden under the visor when it's down)
    const eyesAlpha = 1 - smooth(0.6, 0.95, f.visor);
    if (eyesAlpha > 0.01) {
      g.globalAlpha = eyesAlpha;
      for (const side of [-1, 1] as const) this.drawEye(g, side, side === -1 ? oL : oR, ink);
      g.globalAlpha = 1;
    }

    // Mouth: ω, an open D smile, or a round o
    this.drawMouth(g, ink);

    // LED visor
    this.glowLit = f.visor > 0.01;
    const gg = this.glowCtx;
    gg.setTransform(1, 0, 0, 1, 0, 0);
    gg.fillStyle = "#000";
    gg.fillRect(0, 0, N / 2, N / 2);
    if (this.glowLit) {
      gg.setTransform(N / 4 / FA, 0, 0, -N / 4 / FB, N / 4, N / 4);
      this.drawVisor(g, gg, led);
    }
    this.faceTex.needsUpdate = true;
    // The glow map is plain black unless the visor is on: upload it only then
    if (this.glowLit || this.glowWasLit) this.glowTex.needsUpdate = true;
    this.glowWasLit = this.glowLit;
  }

  private drawEye(g: CanvasRenderingContext2D, side: 1 | -1, o: number, ink: string) {
    const f = this.f;
    const ex = side * EYE_X + f.gx * 0.045;
    const ey = EYE_Y + f.gy * 0.035;
    const es = Math.max(f.eyeScale, 0.05); // the spring can overshoot below zero
    const rx = 0.136 * es;
    const ry = 0.162 * es;
    const squeeze = clamp(f.squeeze, 0, 1);
    const openA = smooth(0.14, 0.32, o) * (1 - squeeze);
    const closedA = (1 - smooth(0.1, 0.3, o)) * (1 - squeeze);

    if (openA > 0.01) {
      g.save();
      g.globalAlpha *= openA;
      const h = ry * Math.max(o, 0.2);
      const cy = ey - (ry - h) * 0.45;
      // Angry: the top of the eye is cut by a slant down toward the nose
      if (f.brow > 0.01) {
        const inner = ex - side * rx * 1.4;
        const outer = ex + side * rx * 1.4;
        g.beginPath();
        g.moveTo(inner, cy + h * (1.0 - 0.9 * f.brow));
        g.lineTo(outer, cy + h * (1.1 - 0.15 * f.brow));
        g.lineTo(outer, cy - h * 2);
        g.lineTo(inner, cy - h * 2);
        g.closePath();
        g.clip();
      }
      g.beginPath();
      g.ellipse(ex, cy, rx, h, 0, 0, Math.PI * 2);
      const fill = g.createLinearGradient(0, cy + h, 0, cy - h);
      fill.addColorStop(0, "#1d2350");
      fill.addColorStop(0.55, "#0b0c18");
      fill.addColorStop(1, "#05060c");
      g.fillStyle = fill;
      g.fill();
      g.clip();
      // A soft blue bounce light along the bottom
      const bounce = g.createRadialGradient(ex, cy - h * 1.05, 0, ex, cy - h * 1.05, h * 0.95);
      bounce.addColorStop(0, "rgba(120,150,255,0.55)");
      bounce.addColorStop(1, "rgba(120,150,255,0)");
      g.fillStyle = bounce;
      g.fillRect(ex - rx, cy - h, rx * 2, h * 2);
      // Highlights: one big, one small, one tiny, like the sheet
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.ellipse(ex - rx * 0.28, cy + h * 0.34, rx * 0.44, rx * 0.4, -0.3, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(ex + rx * 0.38, cy - h * 0.36, rx * 0.17, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha *= 0.8;
      g.beginPath();
      g.arc(ex + rx * 0.12, cy + h * 0.62, rx * 0.08, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    if (closedA > 0.01) {
      // Closed: ^ (happy) or ‿ (sleepy), a single soft stroke
      g.save();
      g.globalAlpha *= closedA;
      g.strokeStyle = ink;
      g.lineWidth = 0.03;
      g.beginPath();
      g.moveTo(ex - rx * 1.15, ey - 0.012 * f.arc);
      g.quadraticCurveTo(ex, ey + 0.1 * f.arc, ex + rx * 1.15, ey - 0.012 * f.arc);
      g.stroke();
      g.restore();
    }

    if (squeeze > 0.01) {
      // > < : the tip points to the nose
      g.save();
      g.globalAlpha *= squeeze;
      g.strokeStyle = ink;
      g.lineWidth = 0.032;
      g.beginPath();
      g.moveTo(ex + side * rx * 0.95, ey + ry * 0.75);
      g.lineTo(ex - side * rx * 0.9, ey);
      g.lineTo(ex + side * rx * 0.95, ey - ry * 0.75);
      g.stroke();
      g.restore();
    }

    if (f.brow > 0.01) {
      g.save();
      g.globalAlpha *= f.brow;
      g.strokeStyle = ink;
      g.lineWidth = 0.03;
      g.beginPath();
      g.moveTo(ex + side * rx * 1.15, ey + ry * 1.45);
      g.lineTo(ex - side * rx * 1.1, ey + ry * 0.95);
      g.stroke();
      g.restore();
    }
  }

  private drawMouth(g: CanvasRenderingContext2D, ink: string) {
    const f = this.f;
    const my = MOUTH_Y;
    const open = clamp(f.mouth, 0, 1);
    const openA = smooth(0.02, 0.14, open);
    const wA = clamp(f.w, 0, 1) * (1 - openA);
    if (wA > 0.01) {
      g.save();
      g.globalAlpha *= wA;
      g.strokeStyle = ink;
      g.lineWidth = 0.022;
      g.beginPath();
      g.moveTo(-0.082, my + 0.014);
      g.bezierCurveTo(-0.078, my - 0.05, -0.006, my - 0.05, 0, my);
      g.bezierCurveTo(0.006, my - 0.05, 0.078, my - 0.05, 0.082, my + 0.014);
      g.stroke();
      g.restore();
    }
    if (openA > 0.01) {
      const round = clamp(f.round, 0, 1);
      const rx = (0.075 - 0.03 * round) * (0.85 + 0.25 * open);
      const ry = 0.025 + 0.085 * open;
      const cy = my + 0.01 - ry * 0.55 * round;
      g.save();
      g.globalAlpha *= openA;
      g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const sy = Math.sin(a);
        // the top edge is flat for a D smile and round for an o
        const y = sy > 0 ? sy * ry * (0.12 + 0.88 * round) : sy * ry;
        g.lineTo(Math.cos(a) * rx, cy + y);
      }
      g.closePath();
      g.fillStyle = "#3a1530";
      g.fill();
      g.clip();
      g.fillStyle = "#ff7fa8";
      g.beginPath();
      g.ellipse(0, cy - ry * 0.85, rx * 0.62, ry * 0.55, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
      g.save();
      g.globalAlpha *= openA;
      g.strokeStyle = ink;
      g.lineWidth = 0.016;
      g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const sy = Math.sin(a);
        const y = sy > 0 ? sy * ry * (0.12 + 0.88 * round) : sy * ry;
        g.lineTo(Math.cos(a) * rx, cy + y);
      }
      g.closePath();
      g.stroke();
      g.restore();
    }
  }

  /** Dark glass shades with pixel-LED eyes (and their glow on the emissive map). */
  private drawVisor(g: CanvasRenderingContext2D, gg: CanvasRenderingContext2D, led: number) {
    const a = smooth(0, 0.6, this.f.visor);
    const x0 = -0.54;
    const x1 = 0.54;
    const y0 = EYE_Y - 0.15;
    const y1 = EYE_Y + 0.15;
    g.save();
    g.globalAlpha = a;
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, 0.11);
    const glass = g.createLinearGradient(0, y1, 0, y0);
    glass.addColorStop(0, "#1c2142");
    glass.addColorStop(1, "#05060d");
    g.fillStyle = glass;
    g.fill();
    // glossy band across the top
    g.clip();
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.fillRect(x0, y1 - 0.06, x1 - x0, 0.035);
    g.restore();

    const glyph = led ? LED_BLINK : LED_HAPPY;
    const cell = 0.04;
    const scan = ((this.t * 0.9) % 1.6) - 0.8; // a shimmer sweeping across
    for (const side of [-1, 1]) {
      const cx = side * EYE_X + this.f.gx * 0.02;
      for (let r = 0; r < glyph.length; r++) {
        for (let c = 0; c < glyph[r].length; c++) {
          if (glyph[r][c] !== "#") continue;
          const px = cx + (c - 2) * cell;
          const py = EYE_Y + (1 - r) * cell + 0.005;
          const lit = 0.75 + 0.25 * Math.exp(-((px - scan) ** 2) / 0.01);
          g.fillStyle = `rgba(120,160,255,${a * lit})`;
          g.fillRect(px - cell * 0.42, py - cell * 0.42, cell * 0.84, cell * 0.84);
          gg.fillStyle = `rgba(90,130,255,${a * lit})`;
          gg.fillRect(px - cell * 0.5, py - cell * 0.5, cell, cell);
        }
      }
    }
  }

  /** Reflections for a theme, built once (in the background) and reused. */
  private envFor(dark: boolean): Promise<THREE.WebGLRenderTarget> {
    const id = dark ? "dark" : "light";
    const cached = this.envTargets[id];
    if (cached) return Promise.resolve(cached);
    let p = this.envBuilds[id];
    if (!p) {
      p = this.buildEnv(dark).then((t) => {
        if (this.disposed) {
          t.dispose();
          throw new Error("disposed");
        }
        this.envTargets[id] = t;
        return t;
      });
      this.envBuilds[id] = p;
    }
    return p;
  }

  setTheme(dark: boolean) {
    this.dark = dark;
    const ready = this.envTargets[dark ? "dark" : "light"];
    if (ready) this.scene.environment = ready.texture;
    else
      void this.envFor(dark)
        .then((t) => {
          if (this.dark !== dark) return;
          this.scene.environment = t.texture;
          this.renderOnce();
        })
        .catch(() => {});
    this.renderer.toneMappingExposure = dark ? 1.22 : 1.04;
    this.rim.value.set(dark ? "#3550ff" : "#6f86ff").multiplyScalar(dark ? 0.55 : 0.28);
    this.pool.material.opacity = dark ? 0.5 : 0.22;
    this.orbitU.uOpacity.value = dark ? 0.9 : 0.55;
    this.orbitMat.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.backGlow.material.opacity = dark ? 0.3 : 0.1;
    this.haloMat.opacity = dark ? 1 : 0.45;
    const fxColor = dark ? "#ffffff" : "#33385a";
    for (const x of this.fx) x.mat.color.set(x.kind === "sparkle" ? (dark ? "#b8c6ff" : "#5b6cff") : fxColor);
    this.renderOnce();
  }

  /**
   * Compiles the PMREM generator's internal shaders without blocking: left to
   * itself, fromScene() links them synchronously, which froze the page for
   * over a second on load. Same programs, same renderer state as fromScene
   * will use (an offscreen half-float target: no tone mapping, linear output).
   */
  private warmPmrem(envScene: THREE.Scene) {
    type PmremInternals = {
      _setSize(n: number): void;
      _allocateTargets(): THREE.WebGLRenderTarget;
      _blurMaterial: THREE.Material | null;
      _ggxMaterial?: THREE.Material | null;
    };
    const pm = this.pmrem as unknown as PmremInternals;
    const warm = new THREE.Scene();
    const geo = new THREE.BufferGeometry();
    if (!this.pmremWarm) {
      try {
        pm._setSize(256); // fromScene's default size
        pm._allocateTargets().dispose();
        for (const m of [pm._blurMaterial, pm._ggxMaterial]) if (m) warm.add(new THREE.Mesh(geo, m));
      } catch {
        // three changed its internals: fromScene compiles them itself, as before
      }
      // the background box fromScene draws behind the scene
      warm.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false })));
    }
    envScene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) warm.add(new THREE.Mesh(geo, (o as THREE.Mesh).material));
    });
    const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false });
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(rt);
    const done = this.renderer.compileAsync(warm, this.camera);
    this.renderer.setRenderTarget(prev);
    this.pmremWarm = true;
    return done.catch(() => {}).finally(() => rt.dispose());
  }

  /** Night studio: a big soft key light, cool fills and a blue rim behind. */
  private async buildEnv(dark: boolean) {
    const env = new THREE.Scene();
    env.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(20, 48, 32),
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          uniforms: { uDark: { value: dark ? 1 : 0 } },
          vertexShader: `varying vec3 vDir;
            void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `varying vec3 vDir; uniform float uDark;
            float lobe(vec3 d, vec3 c, float w) { return smoothstep(1.0 - w, 1.0, dot(d, normalize(c))); }
            void main() {
              vec3 d = normalize(vDir);
              vec3 lo = mix(vec3(0.62, 0.64, 0.74), vec3(0.08, 0.09, 0.17), uDark);
              vec3 hi = mix(vec3(0.95, 0.96, 1.0), vec3(0.42, 0.45, 0.62), uDark);
              vec3 c = mix(lo, hi, smoothstep(-0.6, 0.8, d.y));
              c += vec3(0.75, 0.76, 0.82) * smoothstep(-0.2, 1.0, d.z) * 0.9;       // front fill: a bright face
              c += vec3(3.2) * lobe(d, vec3(-0.55, 0.65, 0.6), 0.09);              // key softbox
              c += vec3(2.4) * smoothstep(0.08, 0.0, abs(d.y - 0.62)) * smoothstep(0.1, 0.5, d.z);   // overhead strip
              c += vec3(1.6) * smoothstep(0.05, 0.0, abs(atan(d.x, d.z) + 0.95)) * smoothstep(-0.3, 0.2, d.y) * (1.0 - smoothstep(0.5, 0.8, d.y)); // side strip
              c += vec3(1.4, 1.45, 1.6) * lobe(d, vec3(0.75, 0.25, 0.55), 0.06);   // side fill
              float back = smoothstep(-0.1, -0.7, d.z) * (1.0 - smoothstep(0.1, 0.7, abs(d.y)));
              c += vec3(0.28, 0.38, 1.0) * back * mix(0.9, 2.0, uDark);            // blue rim
              gl_FragColor = vec4(c, 1.0);
            }`,
        }),
      ),
    );
    await this.warmPmrem(env);
    const target = this.pmrem.fromScene(env, 0.04);
    env.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    return target;
  }

  // ---------------------------------------------------------------------
  // Controls
  // ---------------------------------------------------------------------
  setExpression(e: Expression) {
    if (e === this.expression) return;
    const prev = this.expression;
    this.expression = e;
    const p = POSES[e];
    this.ringTarget.set(p.ring);
    this.act = null;
    if (this.reduced) return;
    if (p.bob) this.bob.kick(p.bob * 2.4);
    if (e === "surprised" || e === "listening" || prev === "sleeping") {
      this.twitchL.kick(-3);
      this.twitchR.kick(-3);
    }
    for (const x of this.fx) if (p.fx.includes(x.kind)) x.pop.kick(9);
  }
  setTalking(talking: boolean) {
    this.talking = talking;
  }
  setLevelRef(ref: { current: number }) {
    this.level = ref;
  }
  /** Normalised pointer direction relative to Mikuro, each in [-1, 1]. */
  setPointer(x: number, y: number) {
    this.pointer = [clamp(x, -1, 1), clamp(y, -1, 1)];
  }
  /** Screen-space flight velocity (px/s): Mikuro leans into the motion. */
  setVelocity(vx: number, vy: number) {
    this.velocity = [vx, vy];
  }
  /** Puts on an outfit (see ../wardrobe). Chrome, the default, adds nothing. */
  setOutfit(id: OutfitId) {
    this.dress(id, true);
  }
  private dress(id: OutfitId, background: boolean) {
    if (this.disposed || (!this.wardrobe && id === "chrome")) return;
    this.wardrobe ??= new Wardrobe(this.head, this.shell);
    const compile = background ? (o: THREE.Object3D) => this.renderer.compileAsync(o, this.camera, this.scene) : null;
    this.wardrobe.wear(id, compile, () => {
      if (this.compiled && !this.running) this.draw();
    });
  }
  /** A tap: she hops, squeezes her eyes shut for a moment and flicks her ears. */
  poke() {
    if (this.reduced) return;
    this.bob.kick(3);
    this.sway.kick(Math.random() < 0.5 ? -3 : 3);
    this.twitchL.kick(-4);
    this.twitchR.kick(4);
    if (this.expression === "idle" || this.expression === "blinking") this.act = { kind: "smile", until: this.t + 0.9 };
  }

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      // On the page's frame clock, right after her flight has placed the
      // canvas (priority 10), so the picture and its position change together
      // rAF stamps the frame start, which can come before start()'s performance.now()
      const elapsed = Math.max(0, (now - this.last) / 1000);
      this.last = now;
      this.sinceRender += elapsed;
      // Small and still in the corner: these frames are cheap, so the performance watch skips them
      const calm = this.displayPx < 130 && !this.talking && Math.abs(this.velocity[0]) + Math.abs(this.velocity[1]) < 20;
      // (She used to drop to 30 fps here when small; it read as choppy, and a
      // canvas this size costs next to nothing at full rate)
      const dt = Math.min(0.05, this.sinceRender);
      this.sinceRender = 0;
      this.update(dt);
      if (this.compiled) this.draw();
      this.watchPerformance(elapsed, calm);
    };
    this.offFrame = onFrame(loop, 11);
  }
  stop() {
    this.running = false;
    this.offFrame?.();
    this.offFrame = null;
  }

  /** Lowers resolution if this device is struggling. Never raises it mid-session. */
  private watchPerformance(elapsed: number, calm: boolean) {
    if (calm || elapsed > 0.25 || elapsed <= 0) return; // throttled frames and tab switches don't count
    // A browser that runs at 30 fps (battery saver, a 30 Hz screen) gives
    // steady 33 ms frames: that is its pace, not her struggling. Slow means
    // well over the steady interval.
    this.steadyFrame = Math.min(this.steadyFrame * 1.002, Math.max(elapsed, 1 / 240));
    this.frames++;
    if (elapsed > this.steadyFrame * 1.6) this.slowFrames++;
    if (this.frames < 120) return;
    if (this.slowFrames / this.frames > 0.4 && this.quality > 0.6) {
      this.quality = Math.max(0.6, this.quality - 0.2);
      this.lastResize = 0;
      this.setDisplaySize(this.displayPx);
    }
    this.frames = 0;
    this.slowFrames = 0;
  }
  renderOnce() {
    this.update(0.016);
    if (this.compiled) this.draw();
  }

  /** Her, then the chrome glint over her while one is sweeping. */
  private draw() {
    this.renderer.render(this.scene, this.camera);
    const g = this.glint;
    if (this.reduced || g.at < 0) return;
    const p = (this.t - g.at) / 1.1; // one sweep: 1.1 s
    if (p > 1) {
      g.at = -1;
      return;
    }
    g.u.uSweep.value = -0.25 + p * 1.25;
    g.u.uDark.value = this.dark ? 1 : 0;
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.render(g.scene, g.cam);
    this.renderer.autoClear = auto;
  }

  /** Sweeps the chrome glint across her now (also runs on its own every few seconds). */
  glintNow() {
    if (this.glint.at < 0) this.glint.at = this.t;
  }
  dispose() {
    this.disposed = true;
    clearTimeout(this.idleHandle);
    this.stop();
    this.unfollowOutfit();
    this.glint.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    this.wardrobe?.dispose();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const tm = x as THREE.Material & { map?: THREE.Texture | null };
        if (tm.map) textures.add(tm.map);
        x.dispose();
      }
    });
    textures.forEach((t) => t.dispose());
    this.faceTex.dispose();
    this.glowTex.dispose();
    this.envTargets.dark?.dispose();
    this.envTargets.light?.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    // Browsers cap live WebGL contexts (~16); don't wait for GC to release this one
    this.renderer.forceContextLoss();
  }

  // ---------------------------------------------------------------------
  // Animation
  // ---------------------------------------------------------------------
  private update(dt: number) {
    this.t += dt;
    // A glint every 6–10 s
    if (this.t > this.glint.next) {
      this.glintNow();
      this.glint.next = this.t + 6 + Math.random() * 4;
    }
    const t = this.t;
    const e = this.expression;
    const p = POSES[e];
    const s = this.s;
    const f = this.f;
    const r = this.reduced ? 0.25 : 1;
    const resting = (e === "idle" || e === "blinking") && !this.talking;

    // --- Little things she does on her own ------------------------------
    if (this.act && t > this.act.until) this.act = null;
    this.nextAct -= dt;
    if (resting && !this.reduced && this.nextAct <= 0 && !this.act) {
      const roll = Math.random();
      if (roll < 0.34) this.act = { kind: "look", until: t + 0.8 + Math.random() * 0.8, gaze: [Math.random() * 1.8 - 0.9, Math.random() * 1.2 - 0.4] };
      else if (roll < 0.55) this.act = { kind: "tilt", until: t + 1.4, side: Math.random() < 0.5 ? -1 : 1 };
      else if (roll < 0.72) this.act = { kind: "wink", until: t + 0.35, side: Math.random() < 0.5 ? -1 : 1 };
      else if (roll < 0.86) this.act = { kind: "smile", until: t + 1.1 };
      else {
        this.bob.kick(2.6);
        this.twitchL.kick(-3);
      }
      this.nextAct = 3 + Math.random() * 4.5;
    }
    const act = this.act;

    // --- Blinks (random, sometimes double); a wink closes one eye -------
    this.nextBlink -= dt;
    if (this.nextBlink <= 0 && p.open > 0.4 && p.visor < 0.5) {
      this.blinkTarget = [1, 1];
      this.nextBlink = e === "blinking" ? 0.9 : 2 + Math.random() * 4;
      if (Math.random() < 0.18) this.nextBlink = 0.28;
    }
    if (act?.kind === "wink") this.blinkTarget = act.side === -1 ? [1, this.blinkTarget[1]] : [this.blinkTarget[0], 1];
    this.blinkL = damp(this.blinkL, this.blinkTarget[0], 34, dt);
    this.blinkR = damp(this.blinkR, this.blinkTarget[1], 34, dt);
    if (act?.kind !== "wink") {
      if (this.blinkL > 0.93) this.blinkTarget[0] = 0;
      if (this.blinkR > 0.93) this.blinkTarget[1] = 0;
    }
    // LED visor "blink"
    this.nextLedBlink -= dt;
    if (this.nextLedBlink <= 0) {
      this.ledBlink = 1;
      this.nextLedBlink = 2.2 + Math.random() * 2.5;
    }
    this.ledBlink = Math.max(0, this.ledBlink - dt * 7);

    // --- Ear twitches, hops ---------------------------------------------
    this.nextTwitch -= dt;
    if (this.nextTwitch <= 0 && !this.reduced && e !== "sleeping") {
      (Math.random() < 0.5 ? this.twitchL : this.twitchR).kick(Math.random() < 0.5 ? -5 : 5);
      this.nextTwitch = 3 + Math.random() * 6;
    }
    this.nextHop -= dt;
    if (p.hop && !this.reduced && this.nextHop <= 0) {
      this.bob.kick(2.2 + Math.random());
      this.nextHop = 0.5 + Math.random() * 0.25;
    }

    // --- Mouth: talking, yawning ----------------------------------------
    let talkTarget = 0;
    if (this.talking || e === "talking") {
      const lvl = this.level.current;
      talkTarget = lvl >= 0 ? clamp(lvl, 0, 1) : 0.2 + 0.55 * Math.abs(Math.sin(t * 9.3)) * (0.55 + 0.45 * Math.sin(t * 3.7));
    }
    s.talk = damp(s.talk, talkTarget, 22, dt);
    s.yawn = damp(s.yawn, e === "yawning" ? 1 : 0, e === "yawning" ? 3.2 : 7, dt);
    s.stretch = damp(s.stretch, e === "stretching" ? 1 : 0, 3.4, dt);
    s.mug = damp(s.mug, e === "coffee" ? 1 : 0, 6, dt);
    // A sip every few seconds: the mug rises, tips, and the eyes close
    const sipWave = 0.5 + 0.5 * Math.sin(t * 1.5 - 1.2);
    const sip = e === "coffee" && !this.reduced ? clamp((sipWave - 0.62) / 0.26, 0, 1) : 0;
    const sipEase = sip * sip * (3 - 2 * sip);

    // --- Face toward its pose --------------------------------------------
    const smile = act?.kind === "smile";
    const k = 9;
    f.open = damp(f.open, smile ? 0 : Math.min(p.open, 1 - sipEase), k, dt);
    f.arc = damp(f.arc, smile ? 1 : p.arc, k, dt);
    f.squeeze = damp(f.squeeze, p.squeeze, 12, dt);
    f.eyeScale = damp(f.eyeScale, p.eyeScale, 10, dt);
    f.asym = damp(f.asym, p.asym, 7, dt);
    f.brow = damp(f.brow, p.brow, 9, dt);
    f.w = damp(f.w, p.w, 10, dt);
    f.mouth = damp(f.mouth, Math.max(smile ? 0.3 : p.mouth, s.talk * 0.8, s.yawn), 18, dt);
    f.round = damp(f.round, s.talk > p.mouth ? 0.45 : p.round, 10, dt);
    f.blush = damp(f.blush, smile ? Math.max(0.6, p.blush) : p.blush, 4, dt);
    f.visor = damp(f.visor, p.visor, 8, dt);
    // Gaze: the pose's, an idle glance, or the pointer, with tiny saccades
    const [px, py] = p.gaze ?? act?.gaze ?? this.pointer;
    const jitter = this.reduced ? 0 : Math.sin(t * 7.3) * Math.sin(t * 2.9) * 0.04;
    f.gx = damp(f.gx, clamp(px, -1, 1) + jitter, 14, dt);
    f.gy = damp(f.gy, clamp(-py, -1, 1) * 0.9 + jitter * 0.5, 14, dt);
    this.drawFace();

    // --- Body pose --------------------------------------------------------
    const tiltAct = act?.kind === "tilt" ? (act.side ?? 1) * 0.2 : 0;
    s.tilt = damp(s.tilt, (p.tilt + tiltAct) * r, 5, dt);
    s.pitch = damp(s.pitch, p.pitch * r, 5, dt);
    s.earSpread = damp(s.earSpread, p.earSpread, 8, dt);
    s.earFold = damp(s.earFold, p.earFold, 8, dt);
    s.earAsym = damp(s.earAsym, p.earAsym, 6, dt);
    s.glow = damp(s.glow, p.glow, 5, dt);
    s.angry = damp(s.angry, e === "angry" ? 1 : 0, 9, dt);
    this.ring.lerp(this.ringTarget, 1 - Math.exp(-5 * dt));
    s.yaw = damp(s.yaw, this.pointer[0] * 0.38 * r, 4, dt);

    // Flight lean
    const [vx, vy] = this.velocity;
    s.leanZ = damp(s.leanZ, clamp(-vx / 3200, -0.22, 0.22) * r, 6, dt);
    s.leanX = damp(s.leanX, clamp(vy / 4000, -0.16, 0.16) * r, 6, dt);

    // Idle life: a slow float, a gentle sway, breathing
    const sway = p.sway * r;
    const floatY = (Math.sin(t * 1.3) * 0.7 + Math.sin(t * 2.3 + 1) * 0.3) * 0.06 * sway;
    const idleRot = (Math.sin(t * 0.8 + 2) * 0.5 + Math.sin(t * 1.7) * 0.25) * 0.06 * sway;
    const happySway = (e === "happy" || e === "excited" ? Math.sin(t * 4.2) * 0.07 : 0) * r;
    const breathe = 1 + Math.sin(t * (e === "sleeping" ? 1.4 : 2.2)) * 0.012 * r;
    const talkNod = s.talk * 0.06;

    const bob = this.bob.step(0, dt);
    const swayK = this.sway.step(0, dt);
    this.root.rotation.z = s.leanZ;
    this.root.rotation.x = s.leanX;
    this.head.position.y = floatY + bob * 0.1;
    this.head.rotation.set(
      s.pitch + this.pointer[1] * 0.18 * r + talkNod + idleRot * 0.35,
      s.yaw + idleRot,
      s.tilt + idleRot * 0.6 + happySway + swayK * 0.05 + s.angry * Math.sin(t * 41) * 0.02 * r,
    );
    // Squash and stretch from the hop's speed, keeping the volume about the same
    const v = clamp(this.bob.v * 0.035, -0.14, 0.14) * r;
    const pull = s.stretch * (0.08 + Math.sin(t * 3) * 0.012) * r + s.yawn * 0.03 * r;
    const sy = breathe * (1 + v + pull);
    const sx = breathe / Math.sqrt(1 + v) * (1 - pull * 0.6);
    this.head.scale.set(sx, sy, sx);

    // Reflections drift slowly and respond to the cursor
    s.envYaw = damp(s.envYaw, this.pointer[0] * 0.5 * r, 2.4, dt);
    s.envPitch = damp(s.envPitch, this.pointer[1] * 0.2 * r, 2.4, dt);
    this.scene.environmentRotation.set(s.envPitch, s.envYaw + (this.reduced ? 0 : Math.sin(t * 0.13) * 0.4), 0);

    // Ears: pose + twitch + a floppy lag behind the hops
    const twL = this.twitchL.step(0, dt);
    const twR = this.twitchR.step(0, dt);
    const flop = clamp(-this.bob.v * 0.03, -0.25, 0.25) * r;
    this.earL.rotation.set(-0.1 - s.earFold - s.earAsym * 0.3 + flop * 0.5, 0.12, 0.36 + s.earSpread + s.earAsym + twL * 0.05 + flop);
    this.earR.rotation.set(-0.1 - s.earFold + s.earAsym * 0.3 + flop * 0.5, -0.12, -0.36 - s.earSpread - twR * 0.05 - flop);
    this.earGlow.emissive.copy(this.ring);
    this.earGlow.emissiveIntensity = (0.55 + 0.4 * s.glow) * (1 + 0.15 * Math.sin(t * 1.7) * r);

    // Headphones: a breathing glow that pulses with her voice, a slowly turning star
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.1) * r + s.talk * 0.6 + (e === "listening" ? 0.25 * Math.sin(t * 6) * r : 0);
    this.ringMat.color.copy(this.ring).multiplyScalar(clamp(s.glow * pulse, 0.15, 3));
    this.starMat.color.copy(this.ring).lerp(new THREE.Color("#ffffff"), 0.55).multiplyScalar(clamp(0.6 + s.glow * 0.5, 0.3, 2.2));
    s.starSpin += dt * (0.35 + s.talk * 3 + (e === "excited" ? 2 : 0)) * r;
    for (const ph of this.phones) {
      ph.star.rotation.z = s.starSpin;
      ph.ring.scale.setScalar(1 + (e === "listening" ? 0.05 * Math.sin(t * 6) : 0) * r);
    }

    // Orbit ring, the spark riding it, the glow underneath
    this.orbitGroup.position.y = -0.42 + this.head.position.y * 0.35;
    const oa = t * 0.9 * (this.reduced ? 0.2 : 1);
    this.orbitSpark.position.set(Math.cos(oa) * 1.48, Math.sin(oa) * 1.48, 0);
    // in the tilted ring's plane, local +y is the front (toward the viewer)
    const front = Math.sin(oa);
    this.orbitSpark.material.opacity = front > 0 ? 0.95 : 0.3;
    this.orbitU.uColor.value.copy(this.ring).multiplyScalar(this.dark ? 1.2 : 0.8);
    this.haloMat.color.copy(this.ring).multiplyScalar(clamp(s.glow * pulse * 0.7, 0.1, 2));
    this.backGlow.material.color.copy(this.ring);
    this.pool.material.color.copy(this.ring);
    const hover = 1 - clamp(this.head.position.y * 2, -0.4, 0.4);
    this.pool.scale.set(2.6 * hover, 0.55 * hover, 1);

    // Floating effects
    for (const x of this.fx) {
      const on = p.fx.includes(x.kind) && !this.reduced ? 1 : 0;
      x.amt = damp(x.amt, on, on ? 8 : 9, dt);
      const pop = x.pop.step(0, dt);
      x.sprite.visible = x.amt > 0.01;
      if (!x.sprite.visible) continue;
      const hy = this.head.position.y;
      if (x.kind === "bang") {
        x.sprite.position.set(1.12, 1.0 + hy, 0.2);
        x.sprite.scale.setScalar(0.46 * (1 + pop * 0.06) * (0.6 + 0.4 * x.amt));
        x.mat.opacity = x.amt * (0.85 + 0.15 * Math.sin(t * 14));
        x.mat.rotation = -0.15 + Math.sin(t * 9) * 0.06;
      } else if (x.kind === "question") {
        x.sprite.position.set(1.08, 1.05 + hy + Math.sin(t * 2.4) * 0.05, 0.2);
        x.sprite.scale.setScalar(0.5 * (1 + pop * 0.06) * (0.6 + 0.4 * x.amt));
        x.mat.opacity = x.amt;
        x.mat.rotation = 0.18 + Math.sin(t * 1.8) * 0.12;
      } else if (x.kind === "zzz") {
        const c = (t * 0.35 + x.phase) % 1;
        x.sprite.position.set(0.9 + c * 0.45 + Math.sin(c * 7) * 0.05, 0.75 + hy + c * 0.75, 0.2);
        x.sprite.scale.setScalar((0.18 + c * 0.22) * x.amt);
        x.mat.opacity = x.amt * Math.sin(c * Math.PI);
        x.mat.rotation = -0.2 + c * 0.3;
      } else {
        const c = (t * 0.55 + x.phase) % 1;
        const side = x.phase > 0.2 ? -1 : 1;
        x.sprite.position.set(side * (1.05 + x.phase * 0.2), 0.95 + hy - x.phase * 0.5, 0.25);
        x.sprite.scale.setScalar(0.3 * Math.sin(c * Math.PI) * x.amt * (1 + pop * 0.05));
        x.mat.opacity = x.amt;
        x.mat.rotation = c * 1.2;
      }
    }

    // Mug
    this.mug.visible = s.mug > 0.015;
    if (this.mug.visible) {
      this.mug.scale.setScalar(s.mug * 0.92);
      this.mug.position.set(0.72 - sipEase * 0.6, -0.72 + sipEase * 0.2, 0.78 + sipEase * 0.3);
      this.mug.rotation.set(sipEase * 0.32, -0.3, sipEase * 0.62);
      for (const st of this.steam) {
        const c = (t * 0.42 + st.phase) % 1;
        st.mesh.position.set(Math.sin(c * 7 + st.phase * 6) * 0.045, 0.27 + c * 0.36, 0);
        st.mesh.scale.setScalar(0.7 + c * 1.5);
        st.mat.opacity = Math.sin(c * Math.PI) * 0.26 * (1 - sipEase);
      }
    }
  }
}
