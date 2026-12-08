"use client";

/**
 * CPU port of Telegram Web's real spoiler particle simulation
 * (morethanwords/tweb `dotRendererCore.ts` + `spoiler_vertex.glsl`,
 * `@dkaraush` — same math, same defaults, same density law).
 *
 * Why this exists: the visible chaos of Telegram's spoiler — untrackable
 * particles, no uniform direction, independent flicker — comes from a
 * per-particle CURL-NOISE force field evaluated on the GPU. CSS background
 * drift (fixed direction per layer) or constant-velocity snow can never
 * reproduce it. This module ports the exact model to 2D canvas:
 * - state per particle: position / velocity / own clock / own lifespan
 * - force = normalized curl of seeded Perlin noise sampled at
 *   (position + time drift, time * speed + position hash)
 * - velocity damped (*0.9999), clamped to 6% of the min dimension,
 *   positions wrap toroidally (fract)
 * - alpha per particle = sin(ownClock * PI) * (0.6 + 0.4 * hash(id))
 *   → every dot fades in/out on its OWN phase
 * - round dots, density = area/500^2 * 1000 * (mobile ? 5 : 10),
 *   clamped to [500, 10000] (CPU cap 6000, see below)
 * - unwrap: eased iris (destination-out circle with feather
 *   shadowBlur = maxDist/3.5 * progress) + zoom-push of the sampling
 *   window toward the tap point (progress^2 * 0.4 text / 0.5 media)
 *
 * Deviations from tweb (documented, look-identical):
 * - runs on the main thread in 2D canvas instead of a WebGL2 transform-
 *   feedback worker (no OffscreenCanvas/SharedWorker plumbing in Next.js);
 *   particle cap lowered 10000 -> 6000 for CPU headroom.
 * - one sim per spoiler canvas instead of one shared sim per DPR sampled
 *   into rects (same field math, so the motion signature is identical).
 */

export interface SpoilerSimParams {
  seed: number;
  noiseScale: number;
  noiseSpeed: number;
  forceMult: number;
  velocityMult: number;
  dampingMult: number;
  maxVelocity: number;
  longevity: number;
  noiseMovement: number;
  timeScale: number;
}

export const SPOILER_SIM_DEFAULTS: SpoilerSimParams = {
  seed: Math.random() * 10,
  noiseScale: 6,
  noiseSpeed: 0.6,
  forceMult: 0.6,
  velocityMult: 1,
  dampingMult: 0.9999,
  maxVelocity: 6,
  longevity: 1.4,
  noiseMovement: 4,
  timeScale: 0.65,
};

/** Production MEDIA set = core defaults (Android `SpoilerEffect2` = tweb
 * `buildDotRendererConfig` — identical GLSL on both platforms). */
export function mediaSpoilerParams(): SpoilerSimParams {
  return { ...SPOILER_SIM_DEFAULTS, seed: Math.random() * 10 };
}

/**
 * Text density: Android assigns per-entity counts instead — see
 * `androidTextCount` above (the legacy painter is a per-spoiler particle
 * painter, not a sampled field).
 */

/** tweb easings (`@helpers/easings` — cubic beziers). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  return (t: number): number => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const x = 3 * mid * (1 - mid) * (1 - mid) * x1 + 3 * mid * mid * (1 - mid) * x2 + mid * mid * mid;
      if (x < t) lo = mid;
      else hi = mid;
    }
    const m = (lo + hi) / 2;
    return 3 * m * (1 - m) * (1 - m) * y1 + 3 * m * m * (1 - m) * y2 + m * m * m;
  };
}
export const defaultEasing = bezier(0.42, 0.0, 0.58, 1.0);

/**
 * Android (DrKLO/Telegram) easings, verbatim bezier constants.
 * - `Easings.easeInQuad` is actually CUBIC-BEZIER(0.55, 0.085, 0.68, 0.53) —
 *   despite the name — and is the TEXT spoiler ripple interpolator
 *   (SpoilerEffect.addSpoilerRangeInternal → setRippleInterpolator).
 * - `CubicBezierInterpolator.EASE_BOTH` = the MEDIA spoiler reveal
 *   interpolator (ChatMessageCell.startRevealMedia).
 */
export const androidTextEasing = bezier(0.55, 0.085, 0.68, 0.53);

/**
 * Android reveal duration (both text and media): ValueAnimator duration =
 * clamp(radMax * 0.3, 250, 550) ms. Text radMax = diagonal of the union bbox
 * of all spoiler rects of the message; media radMax = full photo diagonal.
 */
export function androidRevealMs(rad: number): number {
  return Math.max(250, Math.min(550, rad * 0.3));
}

// ── Android TEXT spoiler (SpoilerEffect + SpoilerEffectBitmapFactory) ──
//
// The text effect on Android is NOT the curl-noise GL sim — that is media
// only (SpoilerEffect2, photo overlay). Text uses the legacy particle
// painter: tiny round dots drifting on straight lines, positioned by plain
// randoms, drawn through an RLE'd 30fps tiled texture, per-dot color = the
// message TEXT paint color (spoilerEffect.setColor(textLayout paint color)).

/** ALPHAS[] verbatim: fixed per-particle alpha tiers, no sin-fade. */
export const ANDROID_ALPHAS = [0.3, 0.6, 1.0];
/** Paint stroke widths per tier: tier 0 → dp(1.4), tiers 1-2 → dp(1.2); round caps. */
export const ANDROID_DOT_D = [1.4, 1.2, 1.2];

/** PARTICLES_PER_CHARACTER / MAX_PARTICLES_PER_ENTITY by performance class. */
export function androidTextCount(width: number, mobile: boolean): number {
  const ppch = mobile ? 10 : 30;
  const maxP = mobile ? 100 : 150;
  return Math.max(ppch, Math.min(maxP, Math.floor(width / 6) * ppch));
}

/** Android media count law (SpoilerEffect2.particlesCount): NO x5/x10 mult. */
export function androidMediaCount(width: number, height: number): number {
  return Math.max(500, Math.min(10000, Math.round(((width * height) / (500.0 * 500.0)) * 1000)));
}

/**
 * Verbatim Android particle model (SpoilerEffect.addPoints + Particle):
 * - dt clamped to the ~30 fps quantum (renderDelayMs); straight constant
 *   velocity, direction AND speed from the SAME random rf
 *   (angle = rf*2pi - PI, velocity = 4 + rf*6 → moved by vel*(dt/500))
 * - lifetime 1000..3000 ms, then instant random respawn (nothing fades)
 * - alpha tier random in ALPHAS; dot dies when it leaves the vertical inset
 */
export class AndroidTextSim {
  private x: number[] = [];
  private y: number[] = [];
  private vx: number[] = [];
  private vy: number[] = [];
  private velocity: number[] = [];
  private cur: number[] = [];
  private life: number[] = [];
  private tier: number[] = [];
  readonly count: number;
  /** VERTICAL_PADDING_DP = 2.5: dots die/born away from text-line edges. */
  private inset = 2.5;

  constructor(private w: number, private h: number, count: number) {
    this.count = Math.max(1, Math.round(count));
    for (let i = 0; i < this.count; i++) {
      this.spawn(i);
    }
  }

  /** Android addPoints spawn block verbatim (pool omitted — GC is free here). */
  private spawn(i: number) {
    const rf = Math.random();
    // spawn inside the FULL bounds, retrying to satisfy the vertical inset
    let x = Math.random() * this.w;
    let y = Math.random() * this.h;
    let attempts = 0;
    while ((x < 0 || x > this.w || y < this.inset || y > this.h - this.inset) && attempts < 4) {
      x = Math.random() * this.w;
      y = Math.random() * this.h;
      attempts++;
    }
    const angle = rf * Math.PI * 2 - Math.PI;
    const velocity = 4 + rf * 6;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = Math.cos(angle);
    this.vy[i] = Math.sin(angle);
    this.velocity[i] = velocity;
    this.cur[i] = 0;
    this.life[i] = 1000 + Math.floor(Math.random() * 2000);
    this.tier[i] = Math.floor(Math.random() * ANDROID_ALPHAS.length);
  }

  /** One ~30 fps quantum step; dt clamped to renderDelayMs = 1000/30 + 1. */
  step(rawDtMs: number) {
    const dt = Math.min(rawDtMs, 34);
    if (dt <= 0) return;
    const mul = dt / 500;
    for (let i = 0; i < this.count; i++) {
      const t = this.cur[i] + dt;
      const x = this.x[i] + this.vx[i] * this.velocity[i] * mul;
      const y = this.y[i] + this.vy[i] * this.velocity[i] * mul;
      const dead = t >= this.life[i];
      const outside = x < 0 || x > this.w || y < this.inset || y > this.h - this.inset;
      if (dead || outside) {
        this.spawn(i);
        continue;
      }
      this.cur[i] = t;
      this.x[i] = x;
      this.y[i] = y;
    }
  }

  /**
   * Android drawPoints semantics: dots are round (STROKE + ROUND cap) in the
   * message text color, alpha = ALPHAS[tier], diameter per tier. During the
   * reveal ripple the global alpha multiplies (1 - progress) — the ripple
   * animator drives setAlpha(startAlpha * (1-p)), dots are NOT clipped by the
   * ripple circle (only the revealed text is).
   */
  draw(
    ctx: CanvasRenderingContext2D,
    color: string,
    reveal?: { x: number; y: number; progress: number },
  ) {
    const { w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const global = reveal ? 1 - Math.max(0, Math.min(1, reveal.progress)) : 1;
    if (global <= 0.001) return;
    const sprite = SpoilerSim.dotSprite(color);
    for (let tier = 0; tier < ANDROID_ALPHAS.length; tier++) {
      const d = ANDROID_DOT_D[tier]!;
      ctx.globalAlpha = ANDROID_ALPHAS[tier]! * global;
      for (let i = 0; i < this.count; i++) {
        if (this.tier[i] !== tier) continue;
        ctx.drawImage(sprite, this.x[i]! - d / 2, this.y[i]! - d / 2, d, d);
      }
    }
    ctx.globalAlpha = 1;
  }
}

// ── GLSL noise port (spoiler_vertex.glsl, verbatim structure) ──

function rand2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 12.9898 + y * (4.1414 - seed * 0.42)) * 43758.5453;
  return s - Math.floor(s);
}

// GLSL fract(k / 41): permutation outputs are non-negative, so this matches.
function fract41(k: number): number {
  const q = k / 41;
  return q - Math.floor(q);
}

function mod289(x: number, seed: number): number {
  const m = 289 + seed;
  return x - Math.floor(x * (1 / m)) * m;
}

function perm4(x0: number, x1: number, x2: number, x3: number, seed: number): number[] {
  const f = (x: number) => mod289((x * 34 + 1) * x, seed);
  return [f(x0), f(x1), f(x2), f(x3)];
}

function noise3(px: number, py: number, pz: number, seed: number, noiseScale: number): number {
  // loop() for vec3: p.xy = fract(p.xy / noiseScale) * noiseScale
  px = (((px / noiseScale) % 1 + 1) % 1) * noiseScale;
  py = (((py / noiseScale) % 1 + 1) % 1) * noiseScale;
  const ax = Math.floor(px), ay = Math.floor(py), az = Math.floor(pz);
  let dx = px - ax, dy = py - ay, dz = pz - az;
  dx = dx * dx * (3 - 2 * dx);
  dy = dy * dy * (3 - 2 * dy);
  dz = dz * dz * (3 - 2 * dz);
  const b0 = perm4(ax, ax + 1, ax, ax + 1, seed);
  const k1x = b0[0], k1y = b0[1], k1z = b0[2], k1w = b0[3];
  const b1 = perm4(k1x + ay, k1y + ay, k1z + az, k1w + az, seed);
  const c0 = b1[0] + az, c1 = b1[1] + az, c2 = b1[2] + az, c3 = b1[3] + az;
  const k3 = perm4(c0, c1, c2, c3, seed);
  const k4 = perm4(c0 + 1, c1 + 1, c2 + 1, c3 + 1, seed);
  const o3 = [
    fract41(k4[0]) * dz + fract41(k3[0]) * (1 - dz),
    fract41(k4[1]) * dz + fract41(k3[1]) * (1 - dz),
    fract41(k4[2]) * dz + fract41(k3[2]) * (1 - dz),
    fract41(k4[3]) * dz + fract41(k3[3]) * (1 - dz),
  ];
  const o4x = o3[1] * dx + o3[0] * (1 - dx);
  const o4y = o3[3] * dx + o3[2] * (1 - dx);
  return o4y * dy + o4x * (1 - dy);
}

function grad3(px: number, py: number, pz: number, seed: number, noiseScale: number): [number, number, number] {
  const e = 0.1;
  return [
    (noise3(px + e, py, pz, seed, noiseScale) - noise3(px - e, py, pz, seed, noiseScale)) / (2 * e),
    (noise3(px, py + e, pz, seed, noiseScale) - noise3(px, py - e, pz, seed, noiseScale)) / (2 * e),
    (noise3(px, py, pz + e, seed, noiseScale) - noise3(px, py, pz - e, seed, noiseScale)) / (2 * e),
  ];
}

function curlNoise(
  px: number, py: number, pz: number,
  sizeX: number, sizeY: number,
  seed: number, noiseScale: number,
): [number, number] {
  // p.xy /= size; p.x *= aspect; p.xy = fract(p.xy); p.xy *= noiseScale
  let qx = px / sizeX;
  let qy = py / sizeY;
  qx *= sizeX / sizeY;
  qx -= Math.floor(qx);
  qy -= Math.floor(qy);
  qx *= noiseScale;
  qy *= noiseScale;
  const loopP = (x: number, y: number, z: number): [number, number, number] => {
    const lx = (((x / noiseScale) % 1 + 1) % 1) * noiseScale;
    const ly = (((y / noiseScale) % 1 + 1) % 1) * noiseScale;
    return [lx, ly, z];
  };
  const [ax, ay, az] = loopP(qx, qy, pz);
  const g = grad3(ax, ay, az, seed, noiseScale);
  // grad(loop(p)).yzx - vec3(grad(loop(p+e.yxy)).z, grad(loop(p+e.yyx)).x,
  // grad(loop(p+e.xyy)).y), e = .01 — only .xy of the result is used.
  const e = 0.01;
  const gb = grad3(...loopP(qx, qy + e, pz), seed, noiseScale);
  const gc = grad3(...loopP(qx, qy, pz + e), seed, noiseScale);
  return [g[1] - gb[2], g[2] - gc[0]];
}

// ── simulation ──

export interface SpoilerReveal {
  /** tap point, CSS px relative to the canvas box */
  x: number;
  y: number;
  /** iris travel distance, CSS px (corner distance + 20) */
  maxDist: number;
  /** 0 → 1 eased progress (driven by the owner) */
  progress: number;
  /** zoom-push factor: 0.4 text, 0.5 media */
  zoom: number;
}

export class SpoilerSim {
  private pos: Float32Array;
  private vel: Float32Array;
  private time: Float32Array;
  private dur: Float32Array;
  private peak: Float32Array;
  private reseed: Float32Array;
  private simTime = 0;
  readonly count: number;

  // tweb GL point shape (spoiler_fragment.glsl verbatim): a hard-edged disc —
  // alpha inside, discard outside. No size spread: every dot is the same radius.
  private static sprites = new Map<string, HTMLCanvasElement>();

  static dotSprite(color: string): HTMLCanvasElement {
    const hit = SpoilerSim.sprites.get(color);
    if (hit) return hit;
    const S = 32;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d")!;
    g.fillStyle = color;
    g.beginPath();
    // 0.5px feather for anti-aliasing only — the GL edge is hard.
    g.arc(S / 2, S / 2, S / 2 - 0.5, 0, Math.PI * 2);
    g.fill();
    SpoilerSim.sprites.set(color, c);
    return c;
  }

  constructor(
    private w: number, // CSS px
    private h: number, // CSS px
    count: number,
    private params: SpoilerSimParams,
  ) {
    const n = Math.max(1, Math.round(count));
    this.count = n;
    this.pos = new Float32Array(n * 2);
    this.vel = new Float32Array(n * 2);
    this.time = new Float32Array(n);
    this.dur = new Float32Array(n);
    this.peak = new Float32Array(n);
    this.reseed = new Float32Array(n);
    for (let i = 0; i < n; i++) this.resetParticle(i, true);
  }

  private resetParticle(i: number, initial: boolean) {
    const { seed } = this.params;
    // tweb reset: time/duration hashed by vertex id (+ position on respawn)
    this.reseed[i] += 1;
    const h1 = initial
      ? rand2(-94.3 * i, 83.9 * i, seed)
      : 0;
    this.time[i] = initial ? h1 : 0;
    const hbase = initial
      ? rand2(i + seed * 32.4, i, seed)
      : rand2(i + this.reseed[i] * 7.13, this.pos[i * 2] + this.pos[i * 2 + 1], seed);
    this.dur[i] = 0.5 + 2 * hbase;
    if (initial) {
      this.pos[i * 2] = Math.random() * this.w;
      this.pos[i * 2 + 1] = Math.random() * this.h;
    }
    // NOTE: tweb seeds initial positions by vertex id over the full size;
    // uniform random is statistically identical for a noise-driven field.
    this.vel[i * 2] = 0;
    this.vel[i * 2 + 1] = 0;
    this.peak[i] = 0.6 + 0.4 * rand2(i, i, seed);
    // NOTE: initial clock stays in [0, 1) like the shader reset (random
    // phases), so frame one is already alive — no fade-in from empty.
  }

  /** advance the field; rawDt in seconds (timeScale + clamp applied inside) */
  step(rawDt: number) {
    const p = this.params;
    const dt = Math.min(rawDt, 1) * p.timeScale;
    if (dt <= 0) return;
    this.simTime += dt;
    const msz = Math.min(this.w, this.h) || 1;
    const maxVpx = (p.maxVelocity / 100) * msz;
    for (let i = 0; i < this.count; i++) {
      let t = this.time[i] + (dt * this.dur[i]) / p.longevity;
      if (t >= 1) {
        this.resetParticle(i, false);
        t = 0;
      }
      this.time[i] = t;
      let x = this.pos[i * 2];
      let y = this.pos[i * 2 + 1];
      const r = rand2(x, y, p.seed);
      const [fx0, fy0] = curlNoise(
        x + this.simTime * ((p.noiseMovement / 100) * msz),
        y,
        this.simTime * p.noiseSpeed + r * 2.5,
        this.w, this.h, p.seed, p.noiseScale,
      );
      const fl = Math.hypot(fx0, fy0) || 1;
      let vx = this.vel[i * 2] + (fx0 / fl) * p.forceMult * dt * msz * 0.1;
      let vy = this.vel[i * 2 + 1] + (fy0 / fl) * p.forceMult * dt * msz * 0.1;
      vx *= p.dampingMult;
      vy *= p.dampingMult;
      const vl = Math.hypot(vx, vy);
      if (vl > maxVpx) {
        vx = (vx / vl) * maxVpx;
        vy = (vy / vl) * maxVpx;
      }
      this.vel[i * 2] = vx;
      this.vel[i * 2 + 1] = vy;
      x += vx * p.velocityMult * dt;
      y += vy * p.velocityMult * dt;
      // toroidal wrap (GLSL fract)
      x = (((x / this.w) % 1 + 1) % 1) * this.w;
      y = (((y / this.h) % 1 + 1) % 1) * this.h;
      this.pos[i * 2] = x;
      this.pos[i * 2 + 1] = y;
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    dpr: number,
    opts: {
      bg?: string; // text mode: opaque bubble-color fill under the dots
      color: string; // particle tint (white night / #101010 day)
      dotPx?: number; // disc diameter, CSS px (tweb: text 1.8, media 1.6)
      reveal?: SpoilerReveal;
    },
  ) {
    const { w, h } = this;
    ctx.save();
    if (opts.bg) {
      ctx.fillStyle = opts.bg;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.clearRect(0, 0, w, h);
    }
    const rv = opts.reveal;
    if (rv && rv.progress > 0) {
      // zoom-push: the sampling window [tap*s, size*(1-s)] stretched back to
      // full — drawn as scale 1/(1-s) with offset -tap*s/(1-s) (tweb verbatim).
      const s = rv.progress * rv.progress * rv.zoom;
      const k = 1 / Math.max(1e-3, 1 - s);
      ctx.translate((-rv.x * s) * k, (-rv.y * s) * k);
      ctx.scale(k, k);
    }
    // tweb dot diameter: media 1.6 CSS px, text 1.8 (radius = r * dpr device px
    // on their dpr-scaled GL canvas → CSS-px identical here).
    const base = opts.dotPx ?? 1.6;
    const sprite = SpoilerSim.dotSprite(opts.color);
    for (let i = 0; i < this.count; i++) {
      const a = Math.sin(this.time[i] * Math.PI) * this.peak[i];
      if (a <= 0.01) continue;
      ctx.globalAlpha = a > 1 ? 1 : a;
      const d = base;
      ctx.drawImage(sprite, this.pos[i * 2] - d / 2, this.pos[i * 2 + 1] - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (rv && rv.progress > 0) {
      // feathered iris punch (tweb drawClippingCircle)
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "white";
      ctx.shadowBlur = ((rv.maxDist / 3.5) * dpr * rv.progress);
      ctx.shadowColor = "white";
      ctx.beginPath();
      ctx.arc(rv.x, rv.y, rv.maxDist * rv.progress, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
