"use client";

/**
 * Reaction big-effect — real Bodymovin/Lottie data built in code.
 *
 * Telegram's own effect files are NOT in its repo: `effectAnimationId` is
 * resolved at runtime via `useMedia()` (downloaded from Telegram's servers
 * and proprietary). So we author equivalent Lottie data ourselves: the
 * chosen emoji as native text layers (the OS emoji font gives the same 3D
 * shaded look as the screenshot) — one center pop + a multicolor particle
 * burst flying outward with spin, fall and fade.
 */

const HEART_FAMILY = ["❤️", "🧡", "💛", "💚", "💙", "💜", "🩷"];

type Vec = number[];

function easeHandles() {
  return {
    i: { x: [0.25, 0.25, 0.25], y: [1, 1, 1] },
    o: { x: [0.35, 0.35, 0.35], y: [0, 0, 0] },
  };
}

function keys(times: number[], values: Vec[]) {
  const h = easeHandles();
  return times.map((t, i) => ({
    t,
    s: values[i],
    ...(i > 0 ? {} : {}),
    i: h.i,
    o: h.o,
  }));
}

function textDoc(ch: string, size: number) {
  return {
    d: {
      k: [
        {
          s: {
            s: size,
            f: "sans-serif",
            t: ch,
            j: 2,
            tr: 0,
            lh: size,
            ls: 0,
            fc: [1, 1, 1],
          },
          t: 0,
        },
      ],
    },
    p: {},
    m: { g: 1, a: { a: 0, k: [0, 0] } },
    a: [],
  };
}

function textLayer(ind: number, ch: string, size: number, anim: {
  p: { t: number[]; v: Vec[] };
  s: { t: number[]; v: Vec[] };
  r: { t: number[]; v: Vec[] };
  o: { t: number[]; v: Vec[] };
}) {
  return {
    ddd: 0,
    ind,
    ty: 5,
    nm: `fx-${ind}`,
    sr: 1,
    ks: {
      o: { a: 1, k: keys(anim.o.t, anim.o.v) },
      r: { a: 1, k: keys(anim.r.t, anim.r.v) },
      p: { a: 1, k: keys(anim.p.t, anim.p.v) },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 1, k: keys(anim.s.t, anim.s.v) },
    },
    ao: 0,
    t: textDoc(ch, size),
    ip: 0,
    op: 75,
    st: 0,
    bm: 0,
  };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function buildBurstAnimation(emoji: string): unknown {
  const C = 200;
  const layers: unknown[] = [];

  // Center pop: 0.3 -> 1.15 -> 1, hold, fade.
  layers.push(
    textLayer(1, emoji, 150, {
      p: { t: [0, 70], v: [[C, C, 0], [C, C, 0]] },
      s: {
        t: [0, 15, 27, 50, 62, 70],
        v: [[30, 30, 100], [115, 115, 100], [100, 100, 100], [100, 100, 100], [100, 100, 100], [100, 100, 100]],
      },
      r: { t: [0, 70], v: [[0], [0]] },
      o: { t: [0, 5, 50, 62, 70], v: [[0], [100], [100], [100], [0]] },
    }),
  );

  // Particle burst (telegram phone effect): mini copies fly out everywhere.
  const isHeart = HEART_FAMILY.includes(emoji);
  const N = 14;
  const FT = [0, 5, 20, 40, 58, 68];
  for (let i = 0; i < N; i++) {
    const ch = isHeart ? HEART_FAMILY[i % HEART_FAMILY.length]! : emoji;
    const size = 40 + Math.random() * 32;
    const ang = (i / N) * Math.PI * 2 + Math.random() * 0.6;
    const dist = 110 + Math.random() * 130;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist * 0.85;
    const rot = (Math.random() - 0.5) * 240;
    const fall = 50 + Math.random() * 40;
    const pv = FT.map((f) => {
      const e = easeOutCubic(f / 68);
      return [C + dx * e, C + dy * e + fall * e * e, 0];
    });
    const rv = FT.map((f) => [(rot * f) / 68]);
    layers.push(
      textLayer(2 + i, ch, size, {
        p: { t: FT, v: pv },
        s: {
          t: FT,
          v: [[40, 40, 100], [110, 110, 100], [100, 100, 100], [100, 100, 100], [90, 90, 100], [80, 80, 100]],
        },
        r: { t: FT, v: rv },
        o: { t: [0, 5, 45, 58, 68], v: [[0], [100], [100], [90], [0]] },
      }),
    );
  }

  return {
    v: "5.5.2",
    fr: 60,
    ip: 0,
    op: 75,
    w: 400,
    h: 400,
    nm: "reaction-burst",
    ddd: 0,
    assets: [],
    layers,
  };
}
