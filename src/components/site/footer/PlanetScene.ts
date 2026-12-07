import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { onFrame } from "@/lib/frame";
import { LAND_LAT_STEP, LAND_LAT_TOP, LAND_LON_PER_BAND, LAND_ROWS } from "../social/visitors/landDots";
import { MAX_SATELLITES, SAT_COLORS, type Satellite } from "./satellites";

/**
 * The footer planet: a stylised Earth (painted at load time from the same
 * Natural Earth land mask as the visitor globe), a cloud shell, an atmosphere
 * glow, a moon on a tilted orbit and the satellites visitors launch.
 * Everything is procedural: no model or texture files to download.
 *
 * The scene is drawn small and shown as fine pixel art: each frame goes to a
 * half-resolution target, then a 4x4 ordered dither snaps every pixel to a
 * short palette, and the clock ticks in steps like a flipbook. After the
 * dithered footer Earth in Aditya Ojha's portfolio (MIT).
 *
 * It draws on the page's shared frame clock only while started (the footer
 * starts it when it scrolls into view), and under reduced motion it holds
 * still and only redraws when something changes.
 */

const TAU = Math.PI * 2;
const R = 1.5; // Earth radius
const MOON_ORBIT = 3.25;
const SAT_LOW = R * 1.2;
const SAT_HIGH = R * 1.78;
const TILT = (23.4 * Math.PI) / 180;

type Opts = { dark: boolean; reduced: boolean; mobile: boolean };

const wait = () => new Promise<void>((r) => setTimeout(r, 0));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Tileable value noise (wraps every `period` lattice cells along x). */
function valueNoise(seed: number) {
  let s = seed >>> 0;
  const rand = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const perm = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const val = Float32Array.from({ length: 256 }, rand);
  const h = (x: number, y: number) => val[perm[perm[x & 255] + (y & 255)]];
  const noise = (x: number, y: number, period: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = x - xi;
    const v = y - yi;
    const fu = u * u * (3 - 2 * u);
    const fv = v * v * (3 - 2 * v);
    const x0 = ((xi % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const a = h(x0, yi);
    const b = h(x1, yi);
    const c = h(x0, yi + 1);
    const d = h(x1, yi + 1);
    return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
  };
  /** Fractal noise over u,v in 0..1 (u wraps), roughly 0..1. */
  return (u: number, v: number, period: number, octaves: number) => {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let p = period;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(u * p, v * p * 0.5, p);
      norm += amp;
      amp *= 0.5;
      p *= 2;
    }
    return sum / norm;
  };
}

/** Separable box blur in place (x wraps around the globe, y clamps). */
function boxBlur(f: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(f.length);
  const span = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += f[row + ((k + w) % w)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / span;
      acc += f[row + ((x + r + 1) % w)] - f[row + ((x - r + w) % w)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      f[y * w + x] = acc / span;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
}

const hex = (c: string) => new THREE.Color(c);
const PAL = {
  deep: hex("#2259a8"),
  sea: hex("#3a83cf"),
  shallow: hex("#6cc2ec"),
  low: hex("#6aa85a"),
  high: hex("#3f7d43"),
  desert: hex("#cdb27b"),
  tundra: hex("#9db49a"),
  ice: hex("#eef4f9"),
};

/** Paints the Earth's colour and roughness maps (equirectangular). */
async function paintEarth(w: number, h: number) {
  // 1) the land mask, rasterised band by band
  const field = new Float32Array(w * h);
  LAND_ROWS.forEach((hexRow, r) => {
    const lat = LAND_LAT_TOP - r * LAND_LAT_STEP;
    const n = Math.max(1, Math.round(LAND_LON_PER_BAND * Math.cos((lat * Math.PI) / 180)));
    const y0 = Math.max(0, Math.floor(((90 - lat - LAND_LAT_STEP / 2) / 180) * h));
    const y1 = Math.min(h, Math.ceil(((90 - lat + LAND_LAT_STEP / 2) / 180) * h));
    for (let d = 0; d < hexRow.length; d++) {
      const nib = parseInt(hexRow[d], 16);
      for (let b = 0; b < 4; b++) {
        const i = d * 4 + b;
        if (i >= n || !(nib & (8 >> b))) continue;
        const x0 = Math.floor((i / n) * w);
        const x1 = Math.ceil(((i + 1) / n) * w);
        for (let y = y0; y < y1; y++) field.fill(1, y * w + x0, y * w + Math.min(w, x1));
      }
    }
  });
  // Antarctica is below the mask: a ring of land under -66 degrees
  const yAnt = Math.floor(((90 + 66) / 180) * h);
  field.fill(1, yAnt * w);
  await wait();
  const blurR = Math.max(2, Math.round(w / 160));
  boxBlur(field, w, h, blurR);
  boxBlur(field, w, h, blurR);
  await wait();

  // 2) colour it in
  const fbm = valueNoise(7);
  const color = new Uint8ClampedArray(w * h * 4);
  const rough = new Uint8ClampedArray(w * h * 4);
  const c = new THREE.Color();
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = 90 - v * 180;
    const alat = Math.abs(lat);
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const i = y * w + x;
      const n = fbm(u, v, 12, 4);
      const f = field[i] + (n - 0.5) * 0.42;
      let rr = 0.42;
      if (f > 0.5) {
        // land: lowlands to forest by "height", desert belts, tundra, ice
        const e = smooth(0.5, 0.9, f + (fbm(u + 0.37, v, 24, 3) - 0.5) * 0.35);
        c.copy(PAL.low).lerp(PAL.high, e);
        const dry = smooth(0.52, 0.66, fbm(u + 0.11, v + 0.2, 6, 3)) * (1 - smooth(8, 18, Math.abs(alat - 24)));
        c.lerp(PAL.desert, dry);
        c.lerp(PAL.tundra, smooth(54, 64, alat));
        c.lerp(PAL.ice, smooth(66, 72, alat + (n - 0.5) * 10));
        rr = 0.92;
      } else {
        // ocean: deeper away from the coast, a little sea ice near the poles
        c.copy(PAL.deep).lerp(PAL.sea, smooth(0.05, 0.34, f));
        c.lerp(PAL.shallow, smooth(0.38, 0.5, f) * 0.85);
        const ice = smooth(76, 82, alat + (n - 0.5) * 14);
        c.lerp(PAL.ice, ice);
        rr = ice > 0.5 ? 0.85 : 0.78;
      }
      const o = ((h - 1 - y) * w + x) * 4; // bottom row first: the sphere's v runs south to north
      color[o] = c.r * 255;
      color[o + 1] = c.g * 255;
      color[o + 2] = c.b * 255;
      color[o + 3] = 255;
      rough[o] = rough[o + 1] = rough[o + 2] = rr * 255;
      rough[o + 3] = 255;
    }
    if ((y & 31) === 31) await wait();
  }
  return { color: toTexture(color, w, h, true), rough: toTexture(rough, w, h, false) };
}

async function paintClouds(w: number, h: number) {
  const fbm = valueNoise(23);
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    // cloud belts: busier near the equator and the mid-latitude storm tracks
    const lat = Math.abs(90 - v * 180);
    const belt = 0.9 - 0.25 * smooth(8, 22, lat) + 0.2 * smooth(35, 55, lat) - 0.4 * smooth(70, 88, lat);
    for (let x = 0; x < w; x++) {
      const n = fbm(x / w, v, 14, 4);
      const a = smooth(0.66, 0.7, n * belt + 0.1); // crisp edges: pixel clouds, not haze
      const o = ((h - 1 - y) * w + x) * 4;
      px[o] = px[o + 1] = px[o + 2] = 255;
      px[o + 3] = a * 235;
    }
    if ((y & 31) === 31) await wait();
  }
  return toTexture(px, w, h, true);
}

function paintMoon(w: number, h: number) {
  const fbm = valueNoise(91);
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const maria = smooth(0.55, 0.62, fbm(u, v, 3, 3)) * 0.2;
      const g = 0.66 + (fbm(u, v, 16, 4) - 0.5) * 0.18 - maria;
      const o = (y * w + x) * 4;
      img.data[o] = g * 255;
      img.data[o + 1] = g * 252;
      img.data[o + 2] = g * 246;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  let s = 5;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 70; k++) {
    const x = rand() * w;
    const y = h * (0.15 + rand() * 0.7);
    const r = (1.5 + rand() ** 2.5 * 9) * (w / 512);
    for (const dx of [-w, 0, w]) {
      ctx.beginPath();
      ctx.arc(x + dx, y, r, 0, TAU);
      ctx.fillStyle = "rgba(40,38,36,0.22)";
      ctx.fill();
      ctx.lineWidth = Math.max(0.8, r * 0.22);
      ctx.strokeStyle = "rgba(255,255,250,0.2)";
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function toTexture(px: Uint8ClampedArray, w: number, h: number, srgb: boolean) {
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** A soft fresnel shell: `back` is the halo around the limb, front is the haze over the disc. */
function atmosphere(radius: number, back: boolean) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color("#6fb6ff") }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uStrength: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vW = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uSun;
      uniform float uStrength;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        float d = dot(normalize(vN), normalize(vV));
        float lit = 0.18 + 0.82 * smoothstep(-0.35, 0.6, dot(normalize(vW), uSun));
        ${
          back
            ? "float a = pow(clamp(-d / 0.5, 0.0, 1.0), 2.4);"
            : "float a = pow(1.0 - clamp(d, 0.0, 1.0), 3.2) * 0.75;"
        }
        float k = a * lit * uStrength;
        // premultiplied light: it adds colour and coverage, so it glows over the page behind the canvas too
        gl_FragColor = vec4(uColor * k, clamp(k, 0.0, 1.0));
      }`,
    side: back ? THREE.BackSide : THREE.FrontSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 72), mat);
}

/** One merged, vertex-coloured mesh per craft (x = across, y = away from Earth, z = along the orbit). */
function craftGeometries() {
  const GOLD = "#d9a441";
  const SILVER = "#c9ced6";
  const WHITE = "#f1f3f6";
  const PANEL = "#2f56a8";
  const part = (g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const c = new THREE.Color(color);
    const n = g.getAttribute("position").count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(cols, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    return g;
  };
  const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  const cyl = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 10);
  const kinds = [
    // CubeSat: a gold cube with two blue wings
    [part(box(0.06, 0.06, 0.06), GOLD), part(box(0.1, 0.005, 0.05), PANEL, 0.085), part(box(0.1, 0.005, 0.05), PANEL, -0.085)],
    // Relay dish: a box with a dish turned to the planet and a whisker antenna
    [
      part(box(0.05, 0.05, 0.05), SILVER),
      part(new THREE.ConeGeometry(0.055, 0.03, 18, 1, true), WHITE, 0, -0.045, 0, Math.PI),
      part(cyl(0.003, 0.07), SILVER, 0, 0.06),
      part(box(0.07, 0.004, 0.035), PANEL, 0.06),
    ],
    // Probe: a canister along the orbit with a long boom and one panel
    [
      part(cyl(0.024, 0.08), SILVER, 0, 0, 0, Math.PI / 2),
      part(cyl(0.003, 0.16), GOLD, 0.08, 0, 0, 0, Math.PI / 2),
      part(box(0.07, 0.004, 0.045), PANEL, 0.19),
    ],
    // Mini station: a white core and four wings
    [
      part(cyl(0.028, 0.12), WHITE, 0, 0, 0, Math.PI / 2),
      part(cyl(0.035, 0.02), SILVER, 0, 0, 0.05, Math.PI / 2),
      ...[-0.035, 0.035].flatMap((z) => [part(box(0.1, 0.004, 0.04), PANEL, 0.09, 0, z), part(box(0.1, 0.004, 0.04), PANEL, -0.09, 0, z)]),
      part(cyl(0.004, 0.13), SILVER, 0, 0, 0, 0, Math.PI / 2),
    ],
  ];
  return kinds.map((parts) => {
    const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
    parts.forEach((p) => p.dispose());
    return g;
  });
}

/** The flipbook palette, in sRGB (space stays transparent). */
const PIXEL_PALETTE = [
  // sea and sky, night to noon (the in-between shades keep the shading smooth)
  "#071430", "#0b1d3f", "#122c58", "#133667", "#1b5296", "#2370be", "#3a8bd4", "#56a7e6", "#7fc2f0", "#a9dcf9", "#d3eefc", "#f6fbff",
  "#7f9bbd", "#a4bdd6", "#c8dcee", "#e3edf6",
  // land
  "#10291c", "#173d2a", "#235a37", "#2f7444", "#46914f", "#5fae5a", "#82c672", "#a8dc8c", "#e2c486", "#c9a465", "#a47a3c",
  "#4a4743", "#6b6862", "#8c8780", "#aea9a0", "#cfcac0",
  "#e0a63c", "#3a5bd0",
  ...SAT_COLORS.map((c) => c.hex),
];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function pixelPass(target: THREE.WebGLRenderTarget) {
  const pal = PIXEL_PALETTE.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  });
  const mat = new THREE.ShaderMaterial({
    defines: { PAL_N: pal.length },
    uniforms: { tMap: { value: target.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uPal: { value: pal }, uBayer: { value: BAYER }, uSpread: { value: 0.075 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap;
      uniform vec2 uRes;
      uniform vec3 uPal[PAL_N];
      uniform float uBayer[16];
      uniform float uSpread;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(tMap, vUv);
        vec2 px = floor(vUv * uRes);
        float th = (uBayer[int(mod(px.y, 4.0)) * 4 + int(mod(px.x, 4.0))] + 0.5) / 16.0;
        // soft edges (the glow, the limb) become a scatter of pixels
        if (t.a < th * 0.9 + 0.04) discard;
        vec3 c = t.rgb / max(t.a, 1e-4);
        #ifdef TONE_MAPPING
        c = toneMapping(c);
        #endif
        c = linearToOutputTexel(vec4(c, 1.0)).rgb + (th - 0.5) * uSpread;
        vec3 best = uPal[0];
        float bd = 1e9;
        for (int i = 0; i < PAL_N; i++) {
          vec3 d = (uPal[i] - c) * vec3(0.75, 1.0, 0.6);
          float dd = dot(d, d);
          if (dd < bd) { bd = dd; best = uPal[i]; }
        }
        gl_FragColor = vec4(best, 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { scene, cam: new THREE.Camera(), mat };
}

/** Screen pixels per art pixel. */
const PIX = 2;
/** The flipbook frame time while nothing is being dragged. */
const STEP = 1 / 18;

type Live = Satellite & { born: number; r: number; w: number; q: THREE.Quaternion };

export class PlanetScene {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private world = new THREE.Group();
  private earth: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private clouds: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private halo: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private haze: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private moonPivot = new THREE.Group();
  private moon: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private sun = new THREE.DirectionalLight("#fff6ea", 2.9);
  private hemi = new THREE.HemisphereLight("#cfe3ff", "#20242c", 0.5);
  private crafts: THREE.InstancedMesh[] = [];
  private beacons: THREE.InstancedMesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private ring: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private sats: Live[] = [];
  private known = new Set<string>();
  private loadedOnce = false;
  private mine: string | null = null;
  private off: (() => void) | null = null;
  private last = 0;
  private t = 0;
  private dirty = true;
  private reduced: boolean;
  private warmed = false;
  private disposed = false;
  private target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true });
  private post = pixelPass(this.target);
  private acc = 0;
  // scroll zoom: 0 = a big hemisphere filling the bottom half, 1 = the whole planet and the moon's orbit
  private zoom = 0;
  private zoomDirty = false;
  private satScale = 1;
  // drag to spin
  private yaw = -2.25; // opens over India
  private pitch = 0.18;
  private yawVel = 0;
  private drag: { id: number; x: number; y: number } | null = null;
  private tmp = { m: new THREE.Matrix4(), p: new THREE.Vector3(), v: new THREE.Vector3(), up: new THREE.Vector3(), x: new THREE.Vector3(), s: new THREE.Vector3() };

  constructor(opts: Opts) {
    this.reduced = opts.reduced;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.5 : 1.75));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.55; // bright, so the palette has light to work with
    this.canvas = this.renderer.domElement;
    this.canvas.style.imageRendering = "pixelated";
    for (const tex of [this.target.texture]) {
      tex.minFilter = tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
    }

    this.camera.position.set(0, 0.55, 10);
    this.camera.lookAt(0, 0, 0);
    this.sun.position.set(-3.2, 2.2, 6.5); // mostly front-lit, with a thin night side on the right
    this.scene.add(this.sun, this.hemi, this.world);

    const placeholder = new THREE.MeshStandardMaterial({ color: PAL.sea, roughness: 0.6 });
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 112), placeholder);
    this.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.012, 128, 96),
      new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, roughness: 1 }),
    );
    const tilt = new THREE.Group();
    tilt.rotation.z = -TILT;
    tilt.add(this.earth, this.clouds);
    this.halo = atmosphere(R * 1.13, true);
    this.haze = atmosphere(R * 1.004, false);
    this.world.add(tilt, this.halo, this.haze);

    // the moon, on a tilted orbit; it keeps one face to the planet
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 64, 48), new THREE.MeshStandardMaterial({ color: "#d9d6cf", roughness: 1 }));
    this.moon.position.set(MOON_ORBIT, 0, 0);
    this.moonPivot.rotation.set(0.21, 0, 0.09);
    this.moonPivot.add(this.moon);
    this.world.add(this.moonPivot);

    // satellites: one instanced mesh per craft, plus their beacons
    const craftMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.45 });
    this.crafts = craftGeometries().map((g) => {
      const m = new THREE.InstancedMesh(g, craftMat, MAX_SATELLITES);
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.world.add(m);
      return m;
    });
    this.beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_SATELLITES);
    this.beacons.count = 0;
    this.beacons.frustumCulled = false;
    this.beacons.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.world.add(this.beacons);

    // the orbit of the visitor's own satellite
    const pts = Array.from({ length: 160 }, (_, i) => new THREE.Vector3(Math.cos((i / 160) * TAU), 0, -Math.sin((i / 160) * TAU)));
    this.ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: "#ff5c8a", transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }), // dithers to a dotted line
    );
    this.ring.visible = false;
    this.world.add(this.ring);

    // a few stars, far away
    const starPos = new Float32Array(1400 * 3);
    for (let i = 0; i < 1400; i++) {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * TAU;
      const s = Math.sqrt(1 - u * u);
      starPos.set([s * Math.cos(a) * 40, u * 40, s * Math.sin(a) * 40 - 12], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, transparent: true, depthWrite: false, color: "#ffffff" }));
    this.scene.add(this.stars);

    this.setTheme(opts.dark);
    this.bindDrag();
  }

  /** Paints the textures (in small slices, so the page stays responsive) and compiles the shaders. */
  async warm(mobile: boolean) {
    // the art is about 700 pixels across on a laptop and the near view shows half
    // the globe, so the map needs about 1400 texels around the equator
    const [w, h] = mobile ? [1024, 512] : [2048, 1024];
    const earth = await paintEarth(w, h);
    const clouds = await paintClouds(w / 2, h / 2);
    if (this.disposed) return;
    this.earth.material.dispose();
    this.earth.material = new THREE.MeshStandardMaterial({ map: earth.color, roughnessMap: earth.rough, roughness: 1, metalness: 0 });
    Object.assign(this.clouds.material, { map: clouds, opacity: 1, alphaTest: 0.5 });
    this.clouds.material.needsUpdate = true;
    this.moon.material.map = paintMoon(768, 384);
    this.moon.material.needsUpdate = true;
    try {
      await Promise.all([this.renderer.compileAsync(this.scene, this.camera), this.renderer.compileAsync(this.post.scene, this.post.cam)]);
    } catch {
      /* compiles on first draw instead */
    }
    this.warmed = true;
    this.dirty = true;
    this.render();
  }

  setSize(w: number, h: number) {
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const tw = Math.max(1, Math.ceil(w / PIX));
    const th = Math.max(1, Math.ceil(h / PIX));
    this.target.setSize(tw, th);
    this.post.mat.uniforms.uRes.value.set(tw, th);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frameCamera();
    this.dirty = true;
    this.render();
  }

  /** How far the visitor has scrolled into the footer: 0 shows a big hemisphere, 1 the whole system. */
  setZoom(p: number) {
    const z = Math.max(0, Math.min(1, p));
    if (Math.abs(z - this.zoom) < 1e-4) return;
    this.zoom = z;
    this.frameCamera();
    this.dirty = true;
    this.zoomDirty = true;
    if (!this.off) this.render();
  }

  private frameCamera() {
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const tanH = half * this.camera.aspect;
    // far: the moon's orbit fits, across on phones and up and down on wide screens
    const dFit = Math.max((MOON_ORBIT + 0.55) / tanH, 2.6 / half);
    // near: a planet a little wider than the screen, its horizon across the middle
    const rT = Math.max(1.3 * tanH, 0.6 * half);
    const dNear = Math.sqrt(R * R + (R / rT) ** 2);
    const z = this.zoom;
    const e = z < 0.5 ? 4 * z * z * z : 1 - Math.pow(-2 * z + 2, 3) / 2;
    const d = dNear * Math.pow(dFit / dNear, e);
    const tilt = (1 - e) * (Math.asin(R / dNear) + Math.atan(0.04 * half));
    this.camera.position.set(0, d * 0.055 * e, d);
    this.camera.lookAt(0, -0.05 * e, 0);
    this.camera.rotateX(tilt);
    // satellites keep about the same size on screen as the camera closes in
    this.satScale = Math.pow(d / dFit, 0.85);
  }

  setTheme(dark: boolean) {
    this.hemi.intensity = dark ? 0.22 : 1.05;
    this.hemi.color.set(dark ? "#9fb7ff" : "#d9e8ff");
    this.hemi.groundColor.set(dark ? "#20242c" : "#8aa0c0");
    this.sun.intensity = dark ? 3.2 : 2.7;
    this.halo.material.uniforms.uColor.value.set(dark ? "#4f8dff" : "#79b8ff");
    this.halo.material.uniforms.uStrength.value = dark ? 1.15 : 0.85;
    this.haze.material.uniforms.uColor.value.set(dark ? "#5c9bff" : "#9cccff");
    this.stars.material.color.set(dark ? "#ffffff" : "#8f98a8");
    this.stars.material.opacity = dark ? 0.85 : 0.35;
    this.ring.material.color.set(dark ? "#ff7aa2" : "#e0527a");
    this.dirty = true;
    this.render();
  }

  /** The satellites to show (newest first). New arrivals after the first load lift off from the surface. */
  setSatellites(list: Satellite[]) {
    const now = this.t;
    const prev = new Map(this.sats.map((s) => [s.id, s]));
    this.sats = list.slice(0, MAX_SATELLITES).map((s) => {
      const old = prev.get(s.id);
      if (old) return old;
      const fresh = this.loadedOnce && !this.known.has(s.id);
      this.known.add(s.id);
      const r = SAT_LOW + (SAT_HIGH - SAT_LOW) * s.alt;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.inc * 1.22, s.node * TAU, 0, "YXZ"));
      return { ...s, born: fresh ? now : -1e3, r, w: 0.42 * Math.pow(SAT_LOW / r, 1.5), q };
    });
    this.loadedOnce = true;
    this.counts();
    this.dirty = true;
    this.render();
  }

  /** Highlights this visitor's satellite and draws its orbit. */
  setMine(id: string | null) {
    this.mine = id;
    this.dirty = true;
    this.render();
  }

  start() {
    if (this.off) return;
    this.last = performance.now();
    this.off = onFrame((now) => this.frame(now), 13);
  }

  stop() {
    this.off?.();
    this.off = null;
  }

  private counts() {
    const per = [0, 0, 0, 0];
    for (const s of this.sats) per[s.kind] = (per[s.kind] ?? 0) + 1;
    this.crafts.forEach((m, k) => (m.count = per[k] ?? 0));
    this.beacons.count = this.sats.length;
    const col = new THREE.Color();
    this.sats.forEach((s, i) => this.beacons.setColorAt(i, col.set(SAT_COLORS[s.color]?.hex ?? "#ffffff")));
    if (this.beacons.instanceColor) this.beacons.instanceColor.needsUpdate = true;
  }

  private frame(now: number) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const still = this.reduced;
    // a flipbook: the world moves in steps (smoothly only while you drag it)
    this.acc += dt;
    if (!this.drag && !this.zoomDirty && this.acc < STEP) return;
    const step = this.drag ? this.acc : STEP * Math.floor(this.acc / STEP);
    this.acc -= step;
    if (!still) this.t += step;
    const launching = this.sats.some((s) => this.t - s.born < 2.4);

    // drag inertia, then a slow drift back to the resting tilt
    if (!this.drag) {
      if (Math.abs(this.yawVel) > 1e-4) {
        this.yaw += this.yawVel * step;
        this.yawVel *= Math.pow(0.04, step);
        this.dirty = true;
      }
      if (!still) {
        const p = this.pitch + (0.18 - this.pitch) * (1 - Math.pow(0.3, step));
        if (Math.abs(p - this.pitch) > 1e-5) this.dirty = true;
        this.pitch = p;
      }
    }
    if (still && !this.dirty && !launching) return;
    this.render();
  }

  private render() {
    if (!this.warmed || this.disposed) return;
    const t = this.t;
    this.world.rotation.set(this.pitch, this.yaw, 0);
    this.earth.rotation.y = t * 0.07;
    this.clouds.rotation.y = t * 0.085;
    this.moonPivot.rotation.y = t * (TAU / 48);
    this.moon.rotation.y = -Math.PI / 2; // one face to the planet

    // the shells shade in world space, where the sun stays put
    this.halo.material.uniforms.uSun.value.copy(this.sun.position).normalize();
    this.haze.material.uniforms.uSun.value.copy(this.sun.position).normalize();

    this.placeSatellites(t);
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.post.scene, this.post.cam);
    this.dirty = false;
    this.zoomDirty = false;
  }

  private placeSatellites(t: number) {
    const { m, p, v, up, x, s: scale } = this.tmp;
    const idx = [0, 0, 0, 0];
    let mineLive: Live | null = null;
    this.sats.forEach((s, i) => {
      const a = s.phase * TAU + s.w * t;
      // lift-off: rise from the surface along a short arc
      const age = t - s.born;
      const k = age < 2.4 ? 1 - Math.pow(1 - Math.min(1, age / 2.4), 3) : 1;
      const r = R * 1.01 + (s.r - R * 1.01) * k;
      p.set(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(r).applyQuaternion(s.q);
      v.set(-Math.sin(a), 0, -Math.cos(a)).applyQuaternion(s.q);
      up.copy(p).normalize();
      if (k < 1) v.lerp(up, 1 - k).normalize();
      x.crossVectors(up, v).normalize();
      v.crossVectors(x, up).normalize();
      // small, so a crowded sky still leaves the planet in view
      const big = (s.id === this.mine ? 1.3 : 0.8) * this.satScale;
      m.makeBasis(x, up, v).scale(scale.setScalar(big)).setPosition(p);
      const mesh = this.crafts[s.kind];
      if (mesh) mesh.setMatrixAt(idx[s.kind]++, m);
      // the beacon blinks on its own rhythm
      const blink = this.reduced ? 1 : 0.7 + 0.6 * Math.max(0, Math.sin(t * 3 + s.phase * 40));
      m.makeScale(blink * big, blink * big, blink * big).setPosition(p.addScaledVector(up, 0.045 * big));
      this.beacons.setMatrixAt(i, m);
      if (s.id === this.mine) mineLive = s;
    });
    this.crafts.forEach((c) => (c.instanceMatrix.needsUpdate = true));
    this.beacons.instanceMatrix.needsUpdate = true;
    const mine = mineLive as Live | null;
    this.ring.visible = Boolean(mine);
    if (mine) {
      this.ring.quaternion.copy(mine.q);
      this.ring.scale.setScalar(mine.r);
      this.ring.material.color.set(SAT_COLORS[mine.color]?.hex ?? "#ff5c8a");
    }
  }

  private bindDrag() {
    const c = this.canvas;
    c.style.touchAction = "pan-y";
    c.style.cursor = "grab";
    c.addEventListener("pointerdown", this.onDown);
    c.addEventListener("pointermove", this.onMove);
    c.addEventListener("pointerup", this.onUp);
    c.addEventListener("pointercancel", this.onUp);
  }
  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    this.yawVel = 0;
    this.canvas.style.cursor = "grabbing";
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {}
  };
  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    this.yaw += dx * 0.008;
    this.yawVel = dx * 0.008 * 60;
    if (e.pointerType !== "touch") this.pitch = Math.max(-0.5, Math.min(0.75, this.pitch + dy * 0.005));
    this.dirty = true;
    if (!this.off) this.render();
  };
  private onUp = (e: PointerEvent) => {
    if (!this.drag || this.drag.id !== e.pointerId) return;
    this.drag = null;
    this.canvas.style.cursor = "grab";
  };

  dispose() {
    this.disposed = true;
    this.stop();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerup", this.onUp);
    c.removeEventListener("pointercancel", this.onUp);
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.post.scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.post.mat.dispose();
    this.target.dispose();
    this.renderer.dispose();
  }
}
