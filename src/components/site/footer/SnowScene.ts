import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { HOT_TEMP, type Weather } from "./weather";
import { currentFestival } from "@/lib/festivals";
import type { Festive } from "./festive";

/**
 * The footer: Mikuro's igloo on a sculpted snow field. The dome is built
 * from individual rounded ice blocks laid in a spiral, with an entrance
 * tunnel and a hinged ice-slab door; warm light leaks through the seams.
 * Behind it: drifts, misty mountain ridges, sky. As the section scrolls in
 * the camera cranes down and the top blocks float apart (numbered, with
 * hairline connectors) before settling into place.
 *
 * Everything is procedural, so there is nothing to download. New Delhi's
 * live weather (see weather.ts) tints the whole scene.
 *
 * The React side drives the story (door, knocks, sleeping); this class only
 * animates it and reports where things are on screen so Mikuro, who lives in
 * her own canvas, can walk to the door.
 */

export type ScreenSpot = { x: number; y: number; s: number };
export type SceneSpots = Record<"path" | "door" | "inside" | "out", ScreenSpot> & {
  doorRect: { x: number; y: number; w: number; h: number };
  /** 0 = blocks floating apart, 1 = igloo fully assembled */
  assembled: number;
};

type Mode = "day" | "dusk" | "night";

const damp = (cur: number, target: number, lambda: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

class Spring {
  x = 0;
  v = 0;
  constructor(
    public k: number,
    public c: number,
  ) {}
  step(target: number, dt: number) {
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-this.k * (this.x - target) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2D gradient noise, roughly in [-1, 1]. */
function makeNoise(seed: number) {
  const rnd = mulberry(seed);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = [1, 1, -1, 1, 1, -1, -1, -1, 1.41, 0, -1.41, 0, 0, 1.41, 0, -1.41];
  const g = (h: number, x: number, y: number) => G[(h & 7) * 2] * x + G[(h & 7) * 2 + 1] * y;
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    const xf = x - X;
    const yf = y - Y;
    const xi = X & 255;
    const yi = Y & 255;
    const u = fade(xf);
    const v = fade(yf);
    const aa = perm[perm[xi] + yi];
    const ab = perm[perm[xi] + yi + 1];
    const ba = perm[perm[xi + 1] + yi];
    const bb = perm[perm[xi + 1] + yi + 1];
    const x1 = g(aa, xf, yf) + (g(ba, xf - 1, yf) - g(aa, xf, yf)) * u;
    const x2 = g(ab, xf, yf - 1) + (g(bb, xf - 1, yf - 1) - g(ab, xf, yf - 1)) * u;
    return (x1 + (x2 - x1) * v) * 0.9;
  };
}

// ---------------------------------------------------------------------
// Looks
// ---------------------------------------------------------------------
type Look = {
  skyTop: string;
  horizon: string;
  fog: string;
  fogDensity: number;
  snow: string;
  snowRough: number;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  key: string;
  keyI: number;
  keyDir: [number, number, number];
  ice: string;
  rim: string;
  rimAmt: number;
  seam: string;
  seamAwake: number;
  seamAsleep: number;
  warm: number;
  mist: number;
  stars: number;
  sun: string;
  sunDir: [number, number, number];
  sunDisc: number;
  sunHalo: number;
  mountain: string;
  flake: string;
  flakeOpacity: number;
  paw: string;
  pawOpacity: number;
  ink: string;
  neon: number;
};

const LOOKS: Record<Mode, Look> = {
  // The grey-white "IGLOO" look: overcast, moody, monochrome
  day: {
    skyTop: "#8d95a1",
    horizon: "#cfd3d9",
    fog: "#c3c8cf",
    fogDensity: 0.0105,
    snow: "#d9dde4",
    snowRough: 0.9,
    hemiSky: "#e4e8ee",
    hemiGround: "#59606b",
    hemi: 0.95,
    key: "#ffffff",
    keyI: 2.9,
    keyDir: [-7, 5.5, -1],
    ice: "#d6dce4",
    rim: "#ffffff",
    rimAmt: 0.2,
    seam: "#ffffff",
    seamAwake: 1.05,
    seamAsleep: 0.8,
    warm: 0.7,
    mist: 0.6,
    stars: 0,
    sun: "#ffffff",
    sunDir: [-0.6, 0.32, -0.74],
    sunDisc: 0.25,
    sunHalo: 0.18,
    mountain: "#b3b9c3",
    flake: "#ffffff",
    flakeOpacity: 0.9,
    paw: "#7c8596",
    pawOpacity: 0.3,
    ink: "#1f242c",
    neon: 0.4,
  },
  // Light theme after sunset in Delhi: blue hour, peach horizon
  dusk: {
    skyTop: "#4f6396",
    horizon: "#e9bfa8",
    fog: "#c3b4c2",
    fogDensity: 0.012,
    snow: "#dcdcec",
    snowRough: 0.85,
    hemiSky: "#a3b3e3",
    hemiGround: "#5d5873",
    hemi: 1.15,
    key: "#ffc49a",
    keyI: 1.9,
    keyDir: [-8, 3.4, -6],
    ice: "#e3e6f5",
    rim: "#ffd7c2",
    rimAmt: 0.28,
    seam: "#ffa35a",
    seamAwake: 1.15,
    seamAsleep: 0.75,
    warm: 1,
    mist: 0.55,
    stars: 0.35,
    sun: "#ffcfa8",
    sunDir: [-0.62, 0.08, -0.78],
    sunDisc: 0.9,
    sunHalo: 0.45,
    mountain: "#a9a3bd",
    flake: "#ffffff",
    flakeOpacity: 0.85,
    paw: "#6e6a8c",
    pawOpacity: 0.45,
    ink: "#ffffff",
    neon: 0.8,
  },
  // Dark theme: deep blue-grey night, moonlight, a warm glow inside
  night: {
    skyTop: "#04070f",
    horizon: "#1a2340",
    fog: "#141b31",
    fogDensity: 0.013,
    snow: "#aab6d4",
    snowRough: 0.85,
    hemiSky: "#5a6ea8",
    hemiGround: "#0d1120",
    hemi: 1.0,
    key: "#a7b9ff",
    keyI: 1.5,
    keyDir: [6, 8, 3],
    ice: "#b9c5e3",
    rim: "#8ea8ff",
    rimAmt: 0.32,
    seam: "#ff8c3c",
    seamAwake: 1.25,
    seamAsleep: 0.8,
    warm: 1.15,
    mist: 0.5,
    stars: 1,
    sun: "#e6ecff",
    sunDir: [0.5, 0.42, -0.76],
    sunDisc: 1,
    sunHalo: 0.22,
    mountain: "#4a557a",
    flake: "#eef2ff",
    flakeOpacity: 0.9,
    paw: "#27305a",
    pawOpacity: 0.55,
    ink: "#ffffff",
    neon: 1,
  },
};

const WARM = "#ff9a4f";
const NEON = "#ff4f9a";
const LABELS = ["73", "38", "91", "57", "25", "64", "12"];

// ---------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------
const FLAKE_VERT = /* glsl */ `
uniform float uTime;
uniform float uWind;
uniform float uFall;
uniform float uSize;
uniform float uDensity;
uniform float uGust;
uniform vec3 uGustOrigin;
uniform vec3 uBox;
uniform float uPixel;
attribute vec3 aRand;
varying float vAlpha;
void main() {
  vec3 p = position;
  float fall = (0.45 + aRand.x * 0.55) * uFall;
  p.y = mod(p.y - uTime * fall, uBox.y);
  p.x += uWind * (0.7 + aRand.z * 0.6) + sin(uTime * 0.6 + aRand.y * 6.2831) * 0.3;
  p.x = mod(p.x + uBox.x, 2.0 * uBox.x) - uBox.x;
  p.z += cos(uTime * 0.5 + aRand.y * 4.0) * 0.25;
  vec3 d = p - uGustOrigin;
  p += normalize(d + 1e-4) * uGust * 3.0 * exp(-length(d) * 0.35);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.55 + aRand.z * 0.9);
  gl_PointSize = aRand.y < uDensity ? clamp(size * uPixel / -mv.z, 0.0, 44.0) : 0.0;
  vAlpha = smoothstep(0.0, 0.5, p.y) * smoothstep(uBox.y, uBox.y - 1.5, p.y) * smoothstep(0.8, 3.0, -mv.z);
}`;

const FLAKE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uSlant;
uniform float uStreak;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a;
  if (uStreak > 0.5) {
    float x = c.x + c.y * uSlant;
    a = smoothstep(0.06, 0.0, abs(x)) * smoothstep(0.5, 0.15, abs(c.y));
  } else {
    a = smoothstep(0.5, 0.1, length(c));
  }
  a *= vAlpha * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w;
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uDisc;
uniform float uHalo;
uniform float uFlash;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 c = mix(uHorizon, uTop, pow(smoothstep(-0.03, 0.75, h), 0.75));
  float d = max(dot(dir, normalize(uSunDir)), 0.0);
  c += uSun * (smoothstep(0.9993, 0.9996, d) * uDisc + pow(d, 28.0) * uHalo + pow(d, 4.0) * uHalo * 0.25);
  c += vec3(0.75, 0.8, 1.0) * uFlash * (0.6 + 0.4 * smoothstep(0.0, 0.5, h));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** Gradient alpha for the mist bands and the warm light pool. */
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const radialTexture = () =>
  canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.3, "rgba(255,255,255,0.45)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });

type Floater = {
  index: number;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
  normal: THREE.Vector3;
  dir: THREE.Vector3;
  dist: number;
  axis: THREE.Vector3;
  angle: number;
  delay: number;
  phase: number;
  depth: number;
};

type Drip = { phi: number; theta: number; speed: number; drop: number; y: number; wait: number };

export class SnowScene {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  private mobile: boolean;
  private reduced: boolean;
  private dark: boolean;
  private weather: Weather | null = null;
  private mode: Mode = "day";
  private look: Look = LOOKS.day;
  private w = 1;
  private h = 1;
  private raf = 0;
  private festive: Festive | null = null;
  private running = false;
  private disposed = false;
  private last = 0;
  private t = 0;
  private noise = makeNoise(7);
  private noise2 = makeNoise(31);

  // igloo geometry
  private readonly R = 2.3;
  private readonly H = 2.45;
  private readonly doorYaw = 0.42;
  private readonly mouthDist = 3.75;
  private D = new THREE.Vector3();
  private L = new THREE.Vector3();
  private mouth = new THREE.Vector3();

  // story state
  private doorOpen = false;
  private door = new Spring(38, 9);
  private rattle = new Spring(900, 16);
  private camShake = 0;
  private gust = 0;
  private sleeping = false;
  private sleepAmt = 0;
  private eyesOn = false;
  private eyesAmt = 0;
  private pawTarget = 0;
  private pawAmt = 0;
  private pawFade = 1;
  private pointer: [number, number] = [0, 0];
  private ptr = { x: 0, y: 0 };
  private scroll = 1;
  private scrollEased = 1;
  private lift = new Spring(16, 6.2);
  private burstClock = -1;
  private liftNow = 0;
  private windOffset = 0;
  private flash = 0;
  private nextFlash = 3;
  private wet = 0;

  // pieces
  private fog: THREE.FogExp2;
  private hemi: THREE.HemisphereLight;
  private key: THREE.DirectionalLight;
  private warmLight: THREE.PointLight;
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private snowMat: THREE.MeshStandardMaterial;
  private mountainMat: THREE.MeshStandardMaterial;
  private iceMat: THREE.MeshStandardMaterial;
  private iceUniforms = {
    uRim: { value: new THREE.Color() },
    uSeam: { value: new THREE.Color() },
    uHalf: { value: new THREE.Vector3(0.3, 0.2, 0.17) },
    uWet: { value: 0 },
  };
  private snowUniforms = { uRipple: { value: 1 }, uSparkle: { value: 1 }, uLightDir: { value: new THREE.Vector3(0, 1, 0) } };
  private glowMat: THREE.MeshBasicMaterial;
  private tunnelGlowMat: THREE.MeshBasicMaterial;
  private doorMat: THREE.MeshStandardMaterial;
  private blocks!: THREE.InstancedMesh;
  private floaters: Floater[] = [];
  private labelled: Floater[] = [];
  private labels: THREE.Sprite[] = [];
  private labelLines!: THREE.LineSegments;
  private labelDots!: THREE.Points;
  private doorGroup = new THREE.Group();
  private doorPivot = new THREE.Group();
  private eyes = new THREE.Group();
  private mists: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; base: number }[] = [];
  private pool!: THREE.Mesh;
  private poolMat!: THREE.MeshBasicMaterial;
  private mouthGlow!: THREE.Sprite;
  private neonMat!: THREE.MeshBasicMaterial;
  private neonGlow!: THREE.Sprite;
  private flakes: THREE.ShaderMaterial;
  private sleet: THREE.ShaderMaterial;
  private drift: THREE.ShaderMaterial;
  private zzz: { sprite: THREE.Sprite; phase: number }[] = [];
  private steam: { sprite: THREE.Sprite; phase: number }[] = [];
  private paws: { mesh: THREE.Group; mat: THREE.MeshBasicMaterial }[] = [];
  private drips: Drip[] = [];
  private dripMesh!: THREE.InstancedMesh;
  private puddle!: THREE.Mesh;
  private puddleMat!: THREE.MeshStandardMaterial;
  private radial = radialTexture();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private s3 = new THREE.Vector3();
  private target = new THREE.Vector3(0.5, 1.15, 0.7);
  private lastLiftApplied = -1;

  /** Called after each rendered frame with fresh screen positions. */
  onFrame: ((spots: SceneSpots) => void) | null = null;

  constructor(opts: { dark: boolean; reduced: boolean; mobile: boolean }) {
    this.reduced = opts.reduced;
    this.mobile = opts.mobile;
    this.dark = opts.dark;
    this.renderer = new THREE.WebGLRenderer({ antialias: !opts.mobile, alpha: false, powerPreference: "high-performance" });
    // Shader error checks force the page to wait on the GPU (seconds on first load); dev only
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.25 : 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;

    this.D.set(Math.sin(this.doorYaw), 0, Math.cos(this.doorYaw));
    this.L.set(Math.cos(this.doorYaw), 0, -Math.sin(this.doorYaw));
    this.mouth.copy(this.D).multiplyScalar(this.mouthDist);

    this.fog = new THREE.FogExp2("#d3d7dd", 0.01);
    this.scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight("#fff", "#888", 1);
    this.key = new THREE.DirectionalLight("#fff", 2);
    this.key.castShadow = true;
    const sm = opts.mobile ? 1024 : 1536;
    this.key.shadow.mapSize.set(sm, sm);
    const sc = this.key.shadow.camera;
    sc.left = -7;
    sc.right = 7;
    sc.top = 7;
    sc.bottom = -7;
    sc.near = 1;
    sc.far = 40;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.035;
    this.key.shadow.radius = 4;
    this.key.target.position.set(0.5, 0, 0.8);
    this.warmLight = new THREE.PointLight(WARM, 10, 9, 1.6);
    this.warmLight.position.copy(this.mouth).addScaledVector(this.D, 0.35).setY(0.6);
    this.scene.add(this.hemi, this.key, this.key.target, this.warmLight);

    this.snowMat = this.makeSnowMaterial();
    this.mountainMat = new THREE.MeshStandardMaterial({ color: "#c9ced6", roughness: 1 });
    this.iceMat = this.makeIceMaterial();
    this.glowMat = new THREE.MeshBasicMaterial({ color: WARM, toneMapped: false, side: THREE.DoubleSide, fog: false });
    this.tunnelGlowMat = new THREE.MeshBasicMaterial({ color: WARM, toneMapped: false, side: THREE.DoubleSide, fog: false });
    this.doorMat = new THREE.MeshStandardMaterial({ color: "#dfe8f2", roughness: 0.35, emissive: new THREE.Color(WARM), emissiveIntensity: 0.05 });

    const sky = this.buildSky();
    this.sky = sky.mesh;
    this.skyMat = sky.mat;
    this.stars = this.buildStars();
    this.buildTerrain();
    this.buildMountains();
    this.buildMist();
    this.buildIgloo();
    this.buildDoor();
    this.buildLabels();
    this.buildWarmth();
    this.buildPaws();
    this.buildMelt();
    this.buildSign();
    this.buildSleepy();
    this.flakes = this.buildParticles(opts.mobile ? 900 : 2400, { x: 18, y: 13, z0: -22, z1: 11, size: 0.06, fall: 0.85, streak: false });
    this.sleet = this.buildParticles(opts.mobile ? 500 : 1300, { x: 16, y: 12, z0: -16, z1: 10, size: 0.5, fall: 11, streak: true });
    this.drift = this.buildParticles(opts.mobile ? 180 : 520, { x: 16, y: 0.7, z0: -8, z1: 9, size: 0.035, fall: 0.15, streak: false });
    this.applyLook();
    // festival dressing: loaded only while a festival is on
    const fest = currentFestival();
    if (fest) {
      void import("./festive").then(({ createFestive }) => {
        if (this.disposed) return;
        this.festive = createFestive(fest.id, { scene: this.scene, radial: this.radial, height: (x, z) => this.height(x, z), reduced: opts.reduced, mobile: opts.mobile });
        if (this.festive && !this.running) this.renderOnce();
      });
    }
  }

  // -------------------------------------------------------------------
  // Materials
  // -------------------------------------------------------------------
  private makeSnowMaterial() {
    const mat = new THREE.MeshStandardMaterial({ color: "#eef1f5", roughness: 0.9, metalness: 0 });
    const u = this.snowUniforms;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 vWPos;
uniform float uRipple;
uniform float uSparkle;
uniform vec3 uLightDir;
float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1, 0)), f.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), f.x), f.y);
}`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
{
  // wind ripples carved across the snow, faded out with distance
  float camD = length(vWPos - cameraPosition);
  float amp = uRipple * smoothstep(34.0, 6.0, camD);
  vec2 wp = vWPos.xz;
  vec2 dir = normalize(vec2(0.86, 0.5));
  float warp = sNoise(wp * 0.35) * 6.0 + sNoise(wp * 1.3) * 1.2;
  float ph = dot(wp, dir) * 5.5 + warp;
  float k = cos(ph) * (0.55 + 0.45 * sNoise(wp * 0.5 + 3.1));
  vec3 g = vec3(dir.x, 0.0, dir.y) * k * 0.22 * amp;
  // fine grain
  float n1 = sNoise(wp * 9.0) - 0.5;
  g.xz += vec2(n1, sNoise(wp * 9.0 + 7.7) - 0.5) * 0.12 * amp;
  normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz);
}`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
{
  // the odd glint of ice crystals
  vec2 cell = floor(vWPos.xz * 22.0);
  float sp = step(0.9965, sHash(cell + floor(vWPos.y * 3.0)));
  float camD = length(vWPos - cameraPosition);
  totalEmissiveRadiance += vec3(sp) * uSparkle * smoothstep(18.0, 5.0, camD) * 0.9;
}`,
        );
    };
    return mat;
  }

  private makeIceMaterial() {
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55, metalness: 0 });
    const u = this.iceUniforms;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBoxP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBoxP = position;");
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 vBoxP;
uniform vec3 uRim;
uniform vec3 uSeam;
uniform vec3 uHalf;
uniform float uWet;
float iHash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.7, 41.3))) * 43758.5453); }
float iNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(iHash(i), iHash(i + vec3(1,0,0)), f.x), mix(iHash(i + vec3(0,1,0)), iHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(iHash(i + vec3(0,0,1)), iHash(i + vec3(1,0,1)), f.x), mix(iHash(i + vec3(0,1,1)), iHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
float grain = iNoise(vBoxP * 9.0) * 0.6 + iNoise(vBoxP * 23.0) * 0.4;
diffuseColor.rgb *= 0.9 + 0.12 * grain;`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.12 + grain * 0.1, uWet);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
{
  vec3 bp = abs(vBoxP) / uHalf;
  // light leaking through the joints between blocks
  float edge = smoothstep(0.8, 1.0, max(bp.x, bp.y)) * (1.0 - smoothstep(-0.7, 0.35, vBoxP.z / uHalf.z));
  float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  // a fake subsurface glow: thin ice lets the inside light through
  totalEmissiveRadiance += uRim * fres + uSeam * (edge * 0.9 + 0.06 * grain);
}`,
        );
    };
    return mat;
  }

  // -------------------------------------------------------------------
  // Building
  // -------------------------------------------------------------------
  private buildSky() {
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uSun: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 0.3, -1) },
        uDisc: { value: 0 },
        uHalo: { value: 0 },
        uFlash: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), mat);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return { mesh, mat };
  }

  private buildStars() {
    const n = 420;
    const pos = new Float32Array(n * 3);
    const rnd = mulberry(5);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const e = 0.06 + Math.pow(rnd(), 0.7) * 1.3;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * 260;
      pos[i * 3 + 1] = Math.sin(e) * 260;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 260;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: "#e6ecff", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false, depthWrite: false }),
    );
    pts.renderOrder = -9;
    pts.frustumCulled = false;
    this.scene.add(pts);
    return pts;
  }

  /** Terrain height: drifts, ripples of dunes, a flat pad for the igloo. */
  height(x: number, z: number) {
    const n = this.noise;
    const r = Math.hypot(x, z);
    let h = 0;
    h += (n(x * 0.045, z * 0.045) + n(x * 0.11 + 5.2, z * 0.11 - 1.7) * 0.45) * 0.95;
    // wind-carved drift ridges, stretched across the wind
    const dr = n(x * 0.022 + 13.1, z * 0.1 - 4.2);
    h += Math.pow(1 - Math.abs(dr), 3) * 0.75;
    // gentler in front, where the camera looks across the snow
    h *= 1 - smooth(1, 9, z) * 0.45;
    // a rise behind the igloo
    const back = smooth(-4, -40, z);
    const ridged = 1 - Math.abs(this.noise2(x * 0.035, z * 0.035));
    h += back * (ridged * ridged * 3.2 + n(x * 0.02, z * 0.02) * 1.4 + 0.9);
    // a big soft dune framing the bottom left
    h += 1.6 * Math.exp(-((x + 7.5) ** 2) / 14 - ((z - 6.5) ** 2) / 7);
    h += 0.9 * Math.exp(-((x - 8.5) ** 2) / 10 - ((z - 3.5) ** 2) / 9);
    // flat pad under the igloo and in front of the entrance
    const mx = x - this.mouth.x * 1.15;
    const mz = z - this.mouth.z * 1.15;
    const pad = Math.min(smooth(3.0, 6.8, r), smooth(1.6, 4.2, Math.hypot(mx, mz)));
    h *= pad;
    // snow banked against the base, except at the tunnel
    const ang = Math.atan2(x, z);
    const off = Math.abs(Math.atan2(Math.sin(ang - this.doorYaw), Math.cos(ang - this.doorYaw)));
    const bank = Math.exp(-(((r - this.R - 0.15) / 0.55) ** 2)) * 0.22 * smooth(0.45, 0.8, off);
    return h + bank - 0.02;
  }

  private buildTerrain() {
    const W = 150;
    const Dp = 95;
    const geo = new THREE.PlaneGeometry(W, Dp, this.mobile ? 150 : 240, this.mobile ? 100 : 160);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -22);
    // heights are filled in a few slices at a time by sculpt(), off the main path
    this.sculptJobs.push({ geo, f: (x, z) => this.height(x, z) });
    const mesh = new THREE.Mesh(geo, this.snowMat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildMountains() {
    const bands = [
      { z: -78, amp: 16, f: 0.028, seed: 3, x: 0 },
      { z: -112, amp: 26, f: 0.018, seed: 11, x: 30 },
      { z: -150, amp: 38, f: 0.012, seed: 19, x: -40 },
    ];
    for (const b of bands) {
      const nz = makeNoise(b.seed);
      const geo = new THREE.PlaneGeometry(420, 46, this.mobile ? 120 : 200, 18);
      geo.rotateX(-Math.PI / 2);
      const f = (xl: number, zl: number) => {
        const x = xl + b.x;
        const t = (zl + 23) / 46;
        let ridge = 0;
        let a = 1;
        let fr = b.f;
        for (let o = 0; o < 5; o++) {
          const v = 1 - Math.abs(nz(x * fr, zl * fr + o * 7));
          ridge += v * v * a;
          a *= 0.5;
          fr *= 2.1;
        }
        const bell = Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.8;
        return (ridge * 0.62 - 0.12) * b.amp * bell;
      };
      this.sculptJobs.push({ geo, f });
      const mesh = new THREE.Mesh(geo, this.mountainMat);
      mesh.position.set(0, -2, b.z);
      this.scene.add(mesh);
    }
  }

  private buildMist() {
    const tex = canvasTexture(4, 128, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, "rgba(255,255,255,0)");
      gr.addColorStop(0.55, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0.85)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 4, 128);
    });
    const layers = [
      { z: -26, y: 4, h: 12, o: 0.45 },
      { z: -58, y: 3, h: 20, o: 0.7 },
      { z: -96, y: 2, h: 30, o: 0.75 },
      { z: -132, y: 4, h: 34, o: 0.8 },
    ];
    for (const l of layers) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: l.o });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(520, l.h), mat);
      mesh.position.set(0, l.y + l.h / 2 - 3, l.z);
      this.scene.add(mesh);
      this.mists.push({ mesh, mat, base: l.o });
    }
  }

  /** The dome (a spiral of blocks), the entrance tunnel and loose chunks. */
  private buildIgloo() {
    const R = this.R;
    const H = this.H;
    const BW = 0.6;
    const BH = 0.4;
    const BD = 0.34;
    const geo = new RoundedBoxGeometry(BW, BH, BD, this.mobile ? 1 : 2, 0.075);
    const rnd = mulberry(17);
    type Inst = { pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3; normal: THREE.Vector3; theta: number; floater: boolean; tint: number };
    const list: Inst[] = [];

    const rc = R - BD / 2; // radius at the block centres
    const hc = H - BD / 2;
    const dTheta = 0.44 / ((rc + hc) / 2);
    const thetaMax = 1.36;
    const up = new THREE.Vector3(0, 1, 0);
    const basis = new THREE.Matrix4();
    const tx = new THREE.Vector3();
    const ty = new THREE.Vector3();
    const nrm = new THREE.Vector3();

    // spiral: elevation climbs one block height per turn
    let phiAcc = 0;
    let theta = -dTheta * 0.55;
    while (theta < thetaMax) {
      const ringR = rc * Math.cos(theta);
      const spacing = 0.655;
      const dPhi = spacing / Math.max(ringR, 0.3);
      const phi = phiAcc;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const pos = new THREE.Vector3(rc * ct * Math.sin(phi), hc * st, rc * ct * Math.cos(phi));
      nrm.set((ct * Math.sin(phi)) / rc, st / hc, (ct * Math.cos(phi)) / rc).normalize();
      tx.set(Math.cos(phi), 0, -Math.sin(phi));
      ty.crossVectors(nrm, tx).normalize();
      basis.makeBasis(tx, ty, nrm);
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis);
      // follow the spiral's slope
      const slope = Math.atan2(dTheta * hc, Math.PI * 2 * Math.max(ringR, 0.3));
      quat.multiply(this.q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), slope));
      // leave a hole for the tunnel
      const rel = Math.atan2(Math.sin(phi - this.doorYaw), Math.cos(phi - this.doorYaw));
      const lateral = Math.abs(Math.sin(rel)) * rc * ct;
      // (only blocks whose centre sits well inside the arch, so no gaps show)
      const archTop = 0.36 + Math.sqrt(Math.max(0, 0.68 * 0.68 - lateral * lateral));
      const inDoor = Math.abs(rel) < Math.PI / 2 && lateral < 0.68 && pos.y < archTop;
      if (!inDoor && pos.y > -0.25) {
        const shrink = (Math.min(spacing, ringR * dPhi) - 0.05) / BW;
        list.push({
          pos,
          quat,
          scale: new THREE.Vector3(clamp(shrink, 0.6, 1.05) * (0.97 + rnd() * 0.05), 0.95 + rnd() * 0.06, 0.95 + rnd() * 0.1),
          normal: nrm.clone(),
          theta,
          floater: theta > 0.98,
          tint: rnd(),
        });
      }
      phiAcc += dPhi;
      theta += (dTheta * dPhi) / (Math.PI * 2);
    }
    // cap stone
    {
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), up));
      list.push({ pos: new THREE.Vector3(0, H - 0.13, 0), quat, scale: new THREE.Vector3(1.75, 2.6, 0.85), normal: up.clone(), theta: Math.PI / 2, floater: true, tint: rnd() });
    }

    // entrance tunnel: three arches of blocks on short walls
    const D = this.D;
    const Lt = this.L;
    const yc = 0.36;
    const rMid = 0.79;
    const segLen = 0.47;
    const segs = 4;
    for (let s = 0; s < segs; s++) {
      const along = this.mouthDist - segLen * (s + 0.5);
      const centre = D.clone().multiplyScalar(along);
      const count = 5;
      const offset = s % 2 ? 0.5 : 0;
      for (let k = 0; k < count + (s % 2 ? -1 : 0); k++) {
        const a = ((k + 0.5 + offset) / count) * Math.PI;
        const radial = Lt.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const pos = centre.clone().addScaledVector(radial, rMid).setY(yc + Math.sin(a) * rMid);
        // x along the arch, y along the tunnel, z outwards
        const tArc = Lt.clone().multiplyScalar(-Math.sin(a)).addScaledVector(up, Math.cos(a));
        const yAxis = new THREE.Vector3().crossVectors(radial, tArc).normalize();
        basis.makeBasis(tArc, yAxis, radial);
        const quat = new THREE.Quaternion().setFromRotationMatrix(basis);
        list.push({ pos, quat, scale: new THREE.Vector3(0.86 + rnd() * 0.06, 1.08, 0.95), normal: radial, theta: 0, floater: false, tint: rnd() });
      }
      // short walls under the arch springs
      for (const side of [-1, 1]) {
        const radial = Lt.clone().multiplyScalar(side);
        const pos = centre.clone().addScaledVector(radial, rMid).setY(0.17);
        const yAxis = new THREE.Vector3().crossVectors(radial, up).normalize();
        basis.makeBasis(up.clone().multiplyScalar(side), yAxis.multiplyScalar(side), radial);
        const quat = new THREE.Quaternion().setFromRotationMatrix(basis);
        list.push({ pos, quat, scale: new THREE.Vector3(0.62, 1.1, 0.95), normal: radial, theta: 0, floater: false, tint: rnd() });
      }
    }

    // loose chunks and snowballs in the snow
    for (let i = 0; i < 7; i++) {
      const a = this.doorYaw + (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 1.5);
      const r = R + 0.6 + rnd() * 1.6;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const pos = new THREE.Vector3(x, this.height(x, z) + 0.05, z);
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.6, rnd() * 6, rnd() * 0.6));
      const s = 0.4 + rnd() * 0.35;
      list.push({ pos, quat, scale: new THREE.Vector3(s, s, s), normal: up.clone(), theta: 0, floater: false, tint: rnd() });
    }

    const mesh = new THREE.InstancedMesh(geo, this.iceMat, list.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    const maxTheta = Math.max(...list.filter((b) => b.floater).map((b) => b.theta));
    list.forEach((b, i) => {
      this.m4.compose(b.pos, b.quat, b.scale);
      mesh.setMatrixAt(i, this.m4);
      const v = 0.9 + b.tint * 0.1;
      c.setRGB(v, v + 0.005, v + 0.02 * (1 - b.tint));
      mesh.setColorAt(i, c);
      if (b.floater) {
        const hNorm = clamp((b.theta - 0.98) / (maxTheta - 0.98), 0, 1);
        const lat = new THREE.Vector3(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(0.6);
        this.floaters.push({
          index: i,
          pos: b.pos.clone(),
          quat: b.quat.clone(),
          scale: b.scale.clone(),
          normal: b.normal.clone(),
          dir: b.normal.clone().multiplyScalar(0.75).add(new THREE.Vector3(0, 1, 0)).add(lat).normalize(),
          dist: 0.3 + hNorm * 1.05 + rnd() * 0.3,
          axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
          angle: 0.25 + rnd() * 0.6,
          delay: 1 - hNorm,
          phase: rnd() * 6.28,
          depth: (BD / 2) * b.scale.z,
        });
      }
    });
    mesh.computeBoundingSphere();
    this.blocks = mesh;
    this.scene.add(mesh);

    // the warm inside, seen through the joints between blocks
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), this.glowMat);
    shell.scale.set(R - BD - 0.02, H - BD - 0.02, R - BD - 0.02);
    this.scene.add(shell);
    const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(rMid - BD / 2 - 0.02, rMid - BD / 2 - 0.02, segLen * segs + 0.6, 20, 1, true, -Math.PI / 2, Math.PI), this.tunnelGlowMat);
    tunnel.rotation.set(Math.PI / 2, 0, 0);
    const holder = new THREE.Group();
    holder.add(tunnel);
    holder.position.copy(D).multiplyScalar(this.mouthDist - (segLen * segs) / 2 - 0.2).setY(yc);
    holder.rotation.y = this.doorYaw;
    // the tunnel's lower walls
    const walls = new THREE.Mesh(new THREE.PlaneGeometry(segLen * segs + 0.6, yc), this.tunnelGlowMat);
    for (const side of [-1, 1]) {
      const w = walls.clone();
      w.rotation.y = Math.PI / 2;
      w.position.set(side * (rMid - BD / 2 - 0.02), -yc / 2, 0);
      holder.add(w);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry((rMid - BD / 2) * 2, segLen * segs + 0.6), this.tunnelGlowMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -yc + 0.02;
    holder.add(floor);
    this.scene.add(holder);
  }

  /** The ice-slab door in the tunnel mouth, hinged on one side. */
  private buildDoor() {
    const w = 1.18;
    const r = w / 2;
    const straight = 0.36;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0);
    shape.lineTo(r, 0);
    shape.lineTo(r, straight);
    shape.absarc(0, straight, r, 0, Math.PI, false);
    shape.lineTo(-r, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 });
    geo.translate(r, 0, -0.05);
    const slab = new THREE.Mesh(geo, this.doorMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    // a hide strap handle to knock on
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 20), new THREE.MeshStandardMaterial({ color: "#5a4636", roughness: 0.8 }));
    handle.position.set(w * 0.78, straight * 0.95, 0.1);
    this.doorPivot.add(slab, handle);
    this.doorPivot.position.set(-r, 0, 0);
    this.doorGroup.add(this.doorPivot);
    this.doorGroup.position.copy(this.mouth).addScaledVector(this.D, -0.08).setY(0.02);
    this.doorGroup.rotation.y = this.doorYaw;
    this.scene.add(this.doorGroup);

    // angry eyes in the dark tunnel (when Mikuro herself is switched off)
    for (const x of [-0.14, 0.14]) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(0.065, 20), new THREE.MeshBasicMaterial({ color: "#ff3b30", toneMapped: false, transparent: true, fog: false }));
      e.scale.y = 0.55;
      e.rotation.z = x > 0 ? 0.35 : -0.35;
      e.position.set(x, 0, 0);
      this.eyes.add(e);
    }
    this.eyes.position.copy(this.mouth).addScaledVector(this.D, -0.45).setY(0.62);
    this.eyes.rotation.y = this.doorYaw;
    this.eyes.visible = false;
    this.scene.add(this.eyes);
  }

  /** Numbers and hairlines on the floating blocks. */
  private buildLabels() {
    const picks = [0.12, 0.3, 0.45, 0.58, 0.7, 0.84, 0.96].map((f) => this.floaters[Math.floor(f * (this.floaters.length - 1))]);
    this.labelled = picks.filter(Boolean);
    this.labelled.forEach((_, i) => {
      const tex = canvasTexture(128, 48, (g) => {
        g.font = "500 34px ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
        g.textBaseline = "middle";
        g.fillStyle = "#ffffff";
        g.fillText(LABELS[i % LABELS.length], 14, 26);
      });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false }));
      s.center.set(0, 0.5);
      s.renderOrder = 20;
      this.scene.add(s);
      this.labels.push(s);
    });
    const n = this.labelled.length;
    const segs: number[] = [];
    for (let i = 0; i < n - 1; i++) if (i !== 2) segs.push(i, i + 1);
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(segs.length * 3), 3));
    lgeo.userData.pairs = segs;
    this.labelLines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    this.labelLines.renderOrder = 19;
    this.labelLines.frustumCulled = false;
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.labelDots = new THREE.Points(
      dgeo,
      new THREE.PointsMaterial({ color: "#ffffff", size: 4.5, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }),
    );
    this.labelDots.renderOrder = 19;
    this.labelDots.frustumCulled = false;
    this.scene.add(this.labelLines, this.labelDots);
  }

  /** Warm light pooling on the snow outside the entrance. */
  private buildWarmth() {
    this.poolMat = new THREE.MeshBasicMaterial({ map: this.radial, color: WARM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.5 });
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.poolMat);
    this.pool.rotation.x = -Math.PI / 2;
    this.pool.rotation.z = this.doorYaw;
    this.pool.scale.set(3.2, 4.4, 1);
    this.pool.position.copy(this.mouth).addScaledVector(this.D, 1.2).setY(0.04);
    this.pool.renderOrder = 2;
    this.scene.add(this.pool);
    this.mouthGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.radial, color: WARM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.4 }),
    );
    this.mouthGlow.position.copy(this.mouth).addScaledVector(this.D, 0.25).setY(0.55);
    this.mouthGlow.scale.set(2.4, 2.0, 1);
    this.scene.add(this.mouthGlow);
  }

  private buildPaws() {
    const end = this.mouth.clone().addScaledVector(this.D, 0.7);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-6.2, 0, 8.4), new THREE.Vector3(-1.2, 0, 6.6), end);
    this.pathCurve = curve;
    const N = 14;
    const pad = new THREE.CircleGeometry(0.085, 16);
    const toe = new THREE.CircleGeometry(0.035, 10);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const side = i % 2 ? 1 : -1;
      const mat = new THREE.MeshBasicMaterial({ color: "#7c8596", transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const g = new THREE.Group();
      const padM = new THREE.Mesh(pad, mat);
      padM.scale.set(1, 0.85, 1);
      g.add(padM);
      for (const [x, y] of [
        [-0.075, 0.095],
        [0, 0.125],
        [0.075, 0.095],
      ]) {
        const tm = new THREE.Mesh(toe, mat);
        tm.position.set(x, y, 0);
        g.add(tm);
      }
      g.rotation.x = -Math.PI / 2;
      g.rotation.z = Math.atan2(-tan.x, -tan.z);
      const x = p.x + tan.z * 0.13 * side;
      const z = p.z - tan.x * 0.13 * side;
      g.position.set(x, this.height(x, z) + 0.025, z);
      this.scene.add(g);
      this.paws.push({ mesh: g, mat });
    }
  }
  private pathCurve!: THREE.QuadraticBezierCurve3;

  /** Melting (hot days): drips running down the dome and a puddle. */
  private buildMelt() {
    const n = this.mobile ? 18 : 36;
    const rnd = mulberry(23);
    const mat = new THREE.MeshStandardMaterial({ color: "#d9efff", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 });
    this.dripMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 8, 6), mat, n);
    this.dripMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dripMesh.visible = false;
    this.dripMesh.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      let phi = rnd() * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(phi - this.doorYaw), Math.cos(phi - this.doorYaw))) < 0.5) phi += 1;
      this.drips.push({ phi, theta: 0.6 + rnd() * 0.7, speed: 0, drop: 0, y: 0, wait: rnd() * 4 });
    }
    this.scene.add(this.dripMesh);
    const soft = canvasTexture(
      64,
      64,
      (g) => {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, "#fff");
        r.addColorStop(0.72, "#ddd");
        r.addColorStop(1, "#000");
        g.fillStyle = r;
        g.fillRect(0, 0, 64, 64);
      },
      false,
    );
    this.puddleMat = new THREE.MeshStandardMaterial({ color: "#5d6a7c", roughness: 0.04, metalness: 0.35, transparent: true, opacity: 0.6, alphaMap: soft, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.puddleMat);
    this.puddle.rotation.x = -Math.PI / 2;
    this.puddle.scale.set(this.R + 1.1, this.R + 1.6, 1);
    this.puddle.position.set(0.25, 0.03, 0.35);
    this.puddle.visible = false;
    this.puddle.receiveShadow = true;
    this.scene.add(this.puddle);
  }

  /** A tiny neon "MIKURO" on a stake by the entrance. */
  private buildSign() {
    const tex = canvasTexture(512, 128, (g) => {
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "700 76px ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
      g.shadowColor = NEON;
      g.shadowBlur = 22;
      g.fillStyle = "#ffd3e6";
      g.fillText("MIKURO", 256, 66);
      g.shadowBlur = 6;
      g.fillText("MIKURO", 256, 66);
    });
    this.neonMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
    const g = new THREE.Group();
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.95, 6), new THREE.MeshStandardMaterial({ color: "#3a3f4a", roughness: 0.7 }));
    stake.position.y = 0.42;
    stake.castShadow = true;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.195), this.neonMat);
    plate.position.y = 0.92;
    g.add(stake, plate);
    const at = this.mouth.clone().addScaledVector(this.D, 0.55).addScaledVector(this.L, 1.15);
    g.position.set(at.x, this.height(at.x, at.z), at.z);
    g.rotation.y = this.doorYaw - 0.35;
    this.scene.add(g);
    this.neonGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.radial, color: NEON, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.3 }),
    );
    this.neonGlow.position.set(at.x, g.position.y + 0.92, at.z + 0.02);
    this.neonGlow.scale.set(1.5, 0.6, 1);
    this.scene.add(this.neonGlow);
  }

  private buildSleepy() {
    const zTex = canvasTexture(128, 128, (g) => {
      g.font = "500 92px ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = WARM;
      g.shadowBlur = 14;
      g.fillStyle = "#fff4ea";
      g.fillText("z", 64, 64);
    });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      this.scene.add(s);
      this.zzz.push({ sprite: s, phase: i / 3 });
    }
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.radial, color: "#f2f4f8", transparent: true, opacity: 0, depthWrite: false }));
      this.scene.add(s);
      this.steam.push({ sprite: s, phase: i / 6 });
    }
  }

  private buildParticles(count: number, o: { x: number; y: number; z0: number; z1: number; size: number; fall: number; streak: boolean }) {
    const rnd = mulberry(count + (o.streak ? 99 : 1));
    const pos = new Float32Array(count * 3);
    const r = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() * 2 - 1) * o.x;
      pos[i * 3 + 1] = rnd() * o.y;
      pos[i * 3 + 2] = o.z0 + rnd() * (o.z1 - o.z0);
      r[i * 3] = rnd();
      r[i * 3 + 1] = rnd();
      r[i * 3 + 2] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aRand", new THREE.BufferAttribute(r, 3));
    const mat = new THREE.ShaderMaterial({
      vertexShader: FLAKE_VERT,
      fragmentShader: FLAKE_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uWind: { value: 0 },
        uFall: { value: o.fall },
        uSize: { value: o.size },
        uDensity: { value: 1 },
        uGust: { value: 0 },
        uGustOrigin: { value: this.mouth.clone().setY(0.6) },
        uBox: { value: new THREE.Vector3(o.x, o.y, 0) },
        uPixel: { value: 600 },
        uColor: { value: new THREE.Color("#ffffff") },
        uOpacity: { value: 0.9 },
        uSlant: { value: 0 },
        uStreak: { value: o.streak ? 1 : 0 },
      },
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    this.scene.add(pts);
    return mat;
  }

  // -------------------------------------------------------------------
  // Look: theme × time of day × weather
  // -------------------------------------------------------------------
  private applyLook() {
    const w = this.weather;
    this.mode = this.dark ? "night" : w && !w.isDay ? "dusk" : "day";
    const L = LOOKS[this.mode];
    this.look = L;
    const night = this.mode !== "day";
    const cond = w?.condition ?? "clear";
    const rain = cond === "rain" || cond === "storm";
    const haze = Boolean(w?.haze);
    const hot = (w?.temp ?? 0) > HOT_TEMP;
    const col = (c: string) => new THREE.Color(c);

    const top = col(L.skyTop);
    const hor = col(L.horizon);
    const fog = col(L.fog);
    const sun = col(L.sun);
    const key = col(L.key);
    let density = L.fogDensity;
    let keyI = L.keyI;
    let mist = L.mist;
    let disc = L.sunDisc;
    let halo = L.sunHalo;
    const snow = col(L.snow);
    let rough = L.snowRough;

    if (haze) {
      const smog = col(this.mode === "night" ? "#3d3427" : this.mode === "dusk" ? "#a88f78" : "#b7aa92");
      top.lerp(smog, 0.55);
      hor.lerp(smog, 0.7);
      fog.lerp(smog, 0.75);
      density *= 1.7;
      keyI *= 0.7;
      key.lerp(col("#ffcf94"), 0.5);
      sun.lerp(col("#ffb070"), 0.7);
      disc *= 0.7;
      halo *= 1.8;
      mist = Math.min(0.95, mist * 1.5);
      snow.lerp(col("#d8d2c6"), night ? 0.15 : 0.3);
    }
    if (cond === "fog") {
      density *= 5.2;
      mist = 0.95;
      keyI *= 0.55;
      disc *= 0.2;
      top.lerp(fog, 0.5);
      hor.lerp(fog, 0.8);
    }
    if (cond === "cloudy") {
      top.lerp(hor, 0.3);
      disc *= 0.3;
      keyI *= 0.85;
    }
    if (rain) {
      const dim = cond === "storm" ? 0.55 : 0.78;
      top.multiplyScalar(dim);
      hor.multiplyScalar(0.5 + dim * 0.5);
      fog.multiplyScalar(0.55 + dim * 0.45);
      density *= 1.35;
      keyI *= cond === "storm" ? 0.45 : 0.65;
      disc *= 0.1;
      snow.multiplyScalar(0.84);
      rough = 0.38;
    }
    if (hot) {
      key.lerp(col("#ffe2b8"), 0.4);
      keyI *= 1.1;
    }

    this.fog.color.copy(fog);
    this.fog.density = density;
    const u = this.skyMat.uniforms;
    u.uTop.value.copy(top);
    u.uHorizon.value.copy(fog).lerp(hor, 0.35);
    u.uSun.value.copy(sun);
    u.uSunDir.value.set(...L.sunDir);
    u.uDisc.value = disc;
    u.uHalo.value = halo;

    this.hemi.color.set(L.hemiSky);
    this.hemi.groundColor.set(L.hemiGround);
    this.hemi.intensity = L.hemi * (rain ? 0.85 : 1);
    this.key.color.copy(key);
    this.key.intensity = keyI;
    this.key.position.set(...L.keyDir).normalize().multiplyScalar(22).add(this.key.target.position);
    this.snowUniforms.uLightDir.value.set(...L.keyDir).normalize();
    this.snowUniforms.uSparkle.value = rain ? 0.2 : night ? 0.6 : 1;
    this.snowUniforms.uRipple.value = rain ? 0.5 : 1;

    this.snowMat.color.copy(snow);
    this.snowMat.roughness = rough;
    this.mountainMat.color.set(L.mountain).lerp(fog, haze ? 0.45 : 0.15);
    this.iceMat.color.set(L.ice);
    if (rain) this.iceMat.color.multiplyScalar(0.9);
    this.iceUniforms.uRim.value.set(L.rim).multiplyScalar(L.rimAmt);
    this.doorMat.color.set(L.ice).multiplyScalar(0.95);

    for (const m of this.mists) {
      m.mat.color.copy(fog);
      m.mat.opacity = m.base * mist;
    }
    (this.stars.material as THREE.PointsMaterial).opacity = L.stars * (haze || cond === "fog" || rain ? 0.15 : 1);
    this.stars.visible = L.stars > 0;

    // particles
    const f = this.flakes.uniforms;
    f.uColor.value.set(L.flake);
    f.uOpacity.value = L.flakeOpacity;
    f.uDensity.value = cond === "snow" ? 1 : rain ? 0.2 : cond === "fog" ? 0.35 : haze ? 0.45 : 0.6;
    const s = this.sleet.uniforms;
    s.uColor.value.set(night ? "#9fb0d8" : "#c9d3e0");
    s.uOpacity.value = rain ? (cond === "storm" ? 0.55 : 0.4) : 0;
    s.uDensity.value = cond === "storm" ? 1 : 0.65;
    this.sleet.visible = rain;
    const d = this.drift.uniforms;
    d.uColor.value.set(L.flake);

    // labels & connectors: ink on the pale look, white at night
    const ink = col(L.ink);
    for (const l of this.labels) (l.material as THREE.SpriteMaterial).color.copy(ink);
    (this.labelLines.material as THREE.LineBasicMaterial).color.copy(ink);
    (this.labelDots.material as THREE.PointsMaterial).color.copy(ink);

    for (const p of this.paws) p.mat.color.set(L.paw);
    this.neonMat.opacity = L.neon;

    // heat
    this.dripMesh.visible = hot && !this.reduced;
    this.puddle.visible = hot;
    this.puddleMat.color.set(night ? "#1f2a40" : "#6e7c90");
    this.wet = hot ? 1 : rain ? 0.6 : 0;
    this.iceUniforms.uWet.value = this.wet;
    this.iceMat.roughness = hot ? 0.2 : 0.55;
  }

  // -------------------------------------------------------------------
  // Controls
  // -------------------------------------------------------------------
  /** Compile shaders off the main path so the first frame doesn't hitch. */
  private sculptJobs: { geo: THREE.BufferGeometry; f: (x: number, z: number) => number }[] = [];

  /** Displaces the terrain and mountains in ~8ms slices so scrolling stays smooth. */
  private async sculpt() {
    const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));
    for (const job of this.sculptJobs) {
      const pos = job.geo.attributes.position as THREE.BufferAttribute;
      let i = 0;
      while (i < pos.count) {
        const until = performance.now() + 8;
        for (; i < pos.count && (i & 255 || performance.now() < until); i++) pos.setY(i, job.f(pos.getX(i), pos.getZ(i)));
        await nextTask();
        if (this.disposed) return;
      }
      job.geo.computeVertexNormals();
      job.geo.computeBoundingSphere();
      await nextTask();
    }
    this.sculptJobs.length = 0;
  }

  warm() {
    this.update(0);
    return this.sculpt()
      .then(() => (this.disposed ? undefined : this.compileEverything()))
      .catch(() => undefined)
      .then(() => {
        if (this.disposed) return;
        this.warmed = true;
        if (this.pendingStart) this.start();
        else this.renderOnce();
      });
  }
  private warmed = false;
  private pendingStart = false;

  /**
   * three.js only compiles what is visible, and the weather keeps some pieces
   * hidden (sleet, drips, puddle, stars...) until it needs them; each one then
   * compiled on the spot and froze the page. Show everything just for the
   * background compile.
   */
  private compileEverything() {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const done = this.renderer.compileAsync(this.scene, this.camera);
    for (const o of hidden) o.visible = false;
    return done;
  }

  setTheme(dark: boolean) {
    this.dark = dark;
    this.applyLook();
    if (!this.running) this.renderOnce();
  }

  setWeather(w: Weather) {
    this.weather = w;
    this.applyLook();
    if (!this.running) this.renderOnce();
  }

  /** 0 = section just entering at the bottom of the viewport, 1 = fully in view. */
  setScroll(p: number) {
    this.scroll = clamp(p, 0, 1);
  }

  setPointer(x: number, y: number) {
    this.pointer = [clamp(x, -1, 1), clamp(y, -1, 1)];
  }

  setDoor(open: boolean) {
    this.doorOpen = open;
    if (this.reduced) this.door.x = open ? -1.9 : 0;
  }

  knock() {
    if (this.reduced) return;
    this.rattle.v += 9;
  }

  /** The door slams open from the inside and the top of the igloo pops apart. */
  burst() {
    this.doorOpen = true;
    if (this.reduced) {
      this.door.x = -1.9;
      return;
    }
    this.door.v = -18;
    this.camShake = 1;
    this.gust = 1;
    this.burstClock = 0;
    this.lift.v += 9;
  }

  setSleeping(on: boolean) {
    this.sleeping = on;
  }

  setEyes(on: boolean) {
    this.eyesOn = on;
  }

  walkPaws() {
    this.pawTarget = 1;
    this.pawFade = 1;
  }

  setSize(w: number, h: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    const px = (this.h * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    for (const m of [this.flakes, this.sleet, this.drift]) m.uniforms.uPixel.value = px;
    // labels: ~13px tall whatever the canvas height
    const k = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.h;
    for (const l of this.labels) l.scale.set(40 * k, 15 * k, 1);
    if (!this.running) this.renderOnce();
  }

  start() {
    if (this.running || this.disposed) return;
    // Rendering before the shaders are compiled would block the main thread
    if (!this.warmed) {
      this.pendingStart = true;
      return;
    }
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.report();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.pendingStart = false;
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  renderOnce() {
    if (this.disposed || !this.warmed) return;
    this.update(0);
    this.renderer.render(this.scene, this.camera);
    this.report();
  }

  /** For add-on layers (the snow guestbook): the scene graph, camera, terrain and current look. */
  layerHost() {
    return { scene: this.scene, camera: this.camera, height: (x: number, z: number) => this.height(x, z), mouth: this.mouth, R: this.R, look: () => this.look };
  }

  dispose() {
    this.stop();
    this.disposed = true;
    this.festive?.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.radial.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // -------------------------------------------------------------------
  // Animation
  // -------------------------------------------------------------------
  private update(dt: number) {
    this.festive?.update(dt);
    const r = this.reduced;
    if (!r) this.t += dt;
    const t = this.t;
    const w = this.weather;
    const L = this.look;

    // --- camera: a slow crane down as the section scrolls in, pointer parallax
    this.scrollEased = r ? 1 : dt ? damp(this.scrollEased, this.scroll, 4, dt) : this.scroll;
    const p = smooth(0, 1, this.scrollEased);
    this.ptr.x = damp(this.ptr.x, r ? 0 : this.pointer[0], 2.2, dt);
    this.ptr.y = damp(this.ptr.y, r ? 0 : this.pointer[1], 2.2, dt);
    const aspect = this.w / this.h;
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // keep the igloo + tunnel (≈ 4 units either side) in frame on any aspect
    const fitW = (aspect < 0.9 ? 3.75 : 4.3) / (tanH * aspect);
    const fitH = 3.1 / tanH;
    const dist = Math.max(fitW, fitH, 10.5) * (1 + (1 - p) * 0.28);
    const az = -0.14 + (1 - p) * -0.5 + this.ptr.x * 0.09;
    const el = 0.115 + (1 - p) * 0.3 - this.ptr.y * 0.035;
    this.camShake = damp(this.camShake, 0, 3.2, dt);
    const shake = this.camShake * 0.08;
    this.target.set(0.55, 1.05 + (1 - p) * 0.5 + (aspect < 0.9 ? 0.25 : 0), 0.9);
    this.camera.position.set(
      this.target.x + Math.sin(az) * Math.cos(el) * dist + Math.sin(t * 61) * shake,
      this.target.y + Math.sin(el) * dist + Math.cos(t * 53) * shake,
      this.target.z + Math.cos(az) * Math.cos(el) * dist,
    );
    this.camera.lookAt(this.target);
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);

    // --- weather: wind and gusts
    const windBase = clamp((w?.wind ?? 6) / 14, 0.25, 3.2);
    const gustWave = Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.67 + 1.3) + Math.sin(t * 0.13 + 2) * 0.4);
    const wind = windBase * (0.55 + gustWave * 1.4);
    if (!r) this.windOffset = (this.windOffset + wind * dt * 0.9) % 1000;
    this.gust = damp(this.gust, 0, 1.6, dt);
    for (const m of [this.flakes, this.sleet, this.drift]) {
      m.uniforms.uTime.value = r ? 4 : t;
      m.uniforms.uGust.value = this.gust;
    }
    this.flakes.uniforms.uWind.value = this.windOffset;
    this.sleet.uniforms.uWind.value = this.windOffset * 1.6;
    this.sleet.uniforms.uSlant.value = clamp(wind * 0.18, 0, 0.6);
    this.drift.uniforms.uWind.value = this.windOffset * 4.5;
    this.drift.uniforms.uOpacity.value = clamp((wind - 0.35) * 0.5, 0, 0.75) * (L.flakeOpacity * 0.8);

    // storm lightning
    if (w?.condition === "storm" && !r) {
      this.nextFlash -= dt;
      if (this.nextFlash < 0) {
        this.flash = 1;
        this.nextFlash = 3 + Math.random() * 6;
      }
    }
    this.flash = damp(this.flash, 0, 9, dt);
    const fl = this.flash > 0.02 ? this.flash * (0.6 + 0.4 * Math.sin(t * 90)) : 0;
    this.skyMat.uniforms.uFlash.value = fl * 0.6;
    this.hemi.intensity = L.hemi * (w?.condition === "rain" || w?.condition === "storm" ? 0.85 : 1) + fl * 2.5;

    // --- door swing and knock rattle
    const angle = r ? this.door.x : this.door.step(this.doorOpen ? -1.9 : 0, dt);
    const rattle = r ? 0 : this.rattle.step(0, dt);
    this.doorPivot.rotation.set(rattle * 0.006, angle + rattle * 0.004, rattle * 0.01);
    this.doorPivot.position.z = Math.abs(rattle) * 0.004;

    // --- the inside glow: warm when awake, a low amber when asleep, a blaze when open
    this.sleepAmt = damp(this.sleepAmt, this.sleeping ? 1 : 0, 2.2, dt || 1);
    const s = this.sleepAmt;
    const open = clamp(-angle / 1.9, 0, 1);
    const seamAmt = L.seamAwake + (L.seamAsleep - L.seamAwake) * s;
    const breath = r ? 1 : 0.94 + Math.sin(t * 1.3) * 0.04 + Math.sin(t * 7.1) * 0.015;
    const seam = this.glowMat.color.set(L.seam).multiplyScalar(seamAmt * breath);
    this.iceUniforms.uSeam.value.copy(seam).multiplyScalar(0.4);
    this.tunnelGlowMat.color.set(WARM).multiplyScalar((0.55 + open * 0.9) * L.warm * breath);
    this.warmLight.intensity = (1.4 + open * 15 + (1 - s) * 1.2) * L.warm * breath;
    this.warmLight.position.copy(this.mouth).addScaledVector(this.D, -0.55 + open * 0.95).setY(0.6);
    this.poolMat.opacity = (0.06 + open * 0.3 + (1 - s) * 0.04) * L.warm;
    (this.mouthGlow.material as THREE.SpriteMaterial).opacity = (0.12 + open * 0.45) * L.warm;
    this.doorMat.emissiveIntensity = (0.05 + (1 - s) * 0.04) * L.warm;
    (this.neonGlow.material as THREE.SpriteMaterial).opacity = L.neon * 0.35 * (r ? 1 : 0.9 + Math.sin(t * 7.3) * 0.05 + (Math.sin(t * 23) > 0.97 ? -0.35 : 0));

    // --- blocks floating apart / settling
    if (this.burstClock >= 0) {
      this.burstClock += dt;
      if (this.burstClock > 9) this.burstClock = -1;
    }
    const burstLift = (this.burstClock < 0 ? 0 : this.burstClock < 2.6 ? 1 : Math.exp(-(this.burstClock - 2.6) * 0.65)) * 0.78;
    const scrollLift = 1 - smooth(0.3, 0.94, this.scrollEased);
    const liftTarget = r ? 0 : Math.max(scrollLift, burstLift);
    this.liftNow = r || !dt ? liftTarget : this.lift.step(liftTarget, dt);
    this.placeFloaters(t);

    // --- zzz and steam from the vent
    const top = this.H + 0.1;
    for (const z of this.zzz) {
      const f = (t * 0.3 + z.phase) % 1;
      z.sprite.position.set(0.15 + f * 0.8 + Math.sin(f * 6 + z.phase * 5) * 0.08, top - 0.05 + f * 1.1, 0.3);
      z.sprite.scale.setScalar(0.18 + f * 0.3);
      (z.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(f * Math.PI) * s * (1 - this.liftNow) * 0.95;
    }
    for (const st of this.steam) {
      const f = (t * 0.12 + st.phase) % 1;
      st.sprite.position.set(f * (0.6 + wind * 0.8) + Math.sin(f * 5 + st.phase * 7) * 0.15, top + f * 2.4, 0);
      st.sprite.scale.setScalar(0.5 + f * 1.6);
      (st.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(f * Math.PI) * (this.mode === "day" ? 0.12 : 0.08) * (1 - this.liftNow * 0.6);
    }

    // --- eyes in the tunnel
    this.eyesAmt = damp(this.eyesAmt, this.eyesOn ? 1 : 0, 6, dt || 1);
    this.eyes.visible = this.eyesAmt > 0.01;
    for (const c of this.eyes.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = this.eyesAmt;

    // --- paw prints appear one by one, then slowly snow over
    this.pawAmt = r ? this.pawTarget : damp(this.pawAmt, this.pawTarget, 1.2, dt);
    if (this.pawAmt > 0.98) this.pawFade = Math.max(0.3, this.pawFade - dt * 0.02);
    const n = this.paws.length;
    this.paws.forEach((pw, i) => {
      pw.mat.opacity = clamp(this.pawAmt * (n + 1) - i, 0, 1) * L.pawOpacity * this.pawFade;
    });

    // --- melting
    if (this.dripMesh.visible) this.updateDrips(dt);
  }

  private placeFloaters(t: number) {
    const lift = Math.max(0, this.liftNow);
    const bobbing = lift > 0.002;
    if (!bobbing && this.lastLiftApplied === 0) {
      this.setLabelOpacity(0);
      return;
    }
    const mesh = this.blocks;
    for (const f of this.floaters) {
      const k = clamp((lift - f.delay * 0.45) / (1 - f.delay * 0.45), 0, 1.25);
      const a = k * k * (3 - 2 * Math.min(k, 1));
      const bob = bobbing ? Math.sin(t * 0.9 + f.phase) * 0.06 * a : 0;
      this.v.copy(f.pos).addScaledVector(f.dir, f.dist * a).y += bob;
      this.q.setFromAxisAngle(f.axis, f.angle * a + (bobbing ? Math.sin(t * 0.6 + f.phase) * 0.05 * a : 0));
      this.q2.copy(this.q).multiply(f.quat);
      this.m4.compose(this.v, this.q2, f.scale);
      mesh.setMatrixAt(f.index, this.m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.lastLiftApplied = bobbing ? lift : 0;

    // numbers + hairlines follow the labelled blocks
    const op = smooth(0.12, 0.55, lift);
    this.setLabelOpacity(op);
    if (op <= 0) return;
    const dots = this.labelDots.geometry.attributes.position as THREE.BufferAttribute;
    this.labelled.forEach((f, i) => {
      mesh.getMatrixAt(f.index, this.m4);
      // the dot sits on the block's outer face
      this.v2.set(0, 0, f.depth + 0.01).applyMatrix4(this.m4);
      dots.setXYZ(i, this.v2.x, this.v2.y, this.v2.z);
      this.labels[i].position.copy(this.v2);
    });
    dots.needsUpdate = true;
    const lines = this.labelLines.geometry.attributes.position as THREE.BufferAttribute;
    const pairs = this.labelLines.geometry.userData.pairs as number[];
    pairs.forEach((idx, j) => lines.setXYZ(j, dots.getX(idx), dots.getY(idx), dots.getZ(idx)));
    lines.needsUpdate = true;
  }

  private setLabelOpacity(o: number) {
    const vis = o > 0.01;
    this.labelLines.visible = vis;
    this.labelDots.visible = vis;
    (this.labelLines.material as THREE.LineBasicMaterial).opacity = o * 0.7;
    (this.labelDots.material as THREE.PointsMaterial).opacity = o;
    for (const l of this.labels) {
      l.visible = vis;
      (l.material as THREE.SpriteMaterial).opacity = o;
    }
  }

  private updateDrips(dt: number) {
    const rc = this.R + 0.02;
    const hc = this.H + 0.02;
    this.drips.forEach((d, i) => {
      if (d.wait > 0) {
        d.wait -= dt;
        this.s3.setScalar(0);
      } else if (d.theta > 0.05) {
        d.speed = Math.min(0.9, d.speed + dt * 0.35);
        d.theta -= d.speed * dt;
        d.y = hc * Math.sin(d.theta);
        this.s3.set(1, 1.5, 1);
      } else {
        d.drop += dt * 2.2;
        d.y = Math.max(0, d.y - d.drop * dt * 6);
        this.s3.set(0.8, 2.2, 0.8);
        if (d.y <= 0.01) {
          d.theta = 0.55 + Math.random() * 0.75;
          d.speed = 0;
          d.drop = 0;
          d.wait = 0.5 + Math.random() * 2.5;
        }
      }
      const ct = Math.cos(Math.max(d.theta, 0.05));
      this.v.set(rc * ct * Math.sin(d.phi), d.y, rc * ct * Math.cos(d.phi));
      this.m4.compose(this.v, this.q.identity(), this.s3);
      this.dripMesh.setMatrixAt(i, this.m4);
    });
    this.dripMesh.instanceMatrix.needsUpdate = true;
  }

  private spot(world: THREE.Vector3, worldSize: number): ScreenSpot {
    const dist = this.camera.position.distanceTo(world);
    const p = this.v.copy(world).project(this.camera);
    const px = (worldSize / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * dist)) * this.h;
    return { x: (p.x * 0.5 + 0.5) * this.w, y: (-p.y * 0.5 + 0.5) * this.h, s: px };
  }

  private at(along: number, y: number, side = 0) {
    return this.v2.copy(this.mouth).addScaledVector(this.D, along).addScaledVector(this.L, side).setY(y).clone();
  }

  private report() {
    if (!this.onFrame) return;
    // the doorway's bounding box on screen
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [side, y] of [
      [-0.62, 0],
      [0.62, 0],
      [-0.62, 1.0],
      [0.62, 1.0],
      [0, 1.0],
    ]) {
      const s = this.spot(this.at(0.05, y, side), 1);
      x0 = Math.min(x0, s.x);
      x1 = Math.max(x1, s.x);
      y0 = Math.min(y0, s.y);
      y1 = Math.max(y1, s.y);
    }
    const pathP = this.pathCurve.getPoint(0.55);
    this.onFrame({
      path: this.spot(pathP.setY(this.height(pathP.x, pathP.z) + 0.55), 1.2),
      door: this.spot(this.at(0.6, 0.5), 1.0),
      inside: this.spot(this.at(-0.7, 0.45), 0.4),
      out: this.spot(this.at(1.2, 0.85), 1.6),
      doorRect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
      assembled: 1 - clamp(this.liftNow, 0, 1),
    });
  }
}
