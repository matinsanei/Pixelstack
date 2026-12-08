"use client";

/**
 * SpoilerFx — faithful port of the REAL Telegram ANDROID spoiler
 * (DrKLO/Telegram, org/telegram/ui/Components/spoilers/* + res/raw GLSL).
 *
 * Android has two different effects and this mirrors both:
 *
 * text (`SpoilerFx`) — `SpoilerEffect` + `SpoilerEffectBitmapFactory`:
 * - dots are ALWAYS round (STROKE + ROUND cap) in the message TEXT paint
 *   color — spoilerEffect.setColor(textLayout.getPaint().getColor()) — with
 *   fixed per-dot alpha tiers [0.3, 0.6, 1.0] and diameters [1.4dp, 1.2dp,
 *   1.2dp]. No curl noise, no per-dot fade: straight-line drifts, lifetime
 *   1–3 s, instant respawns, ~30 fps quantum (see AndroidTextSim).
 * - tap: ripple animates eased Bezier(0.55, 0.085, 0.68, 0.53) — copied from
 *   `Easings.easeInQuad` — for clamp(rad*0.3, 250, 550) ms where rad is the
 *   diagonal of the spoiler box. The revealed TEXT is clipped to the growing
 *   ripple circle; the dots fade out globally (alpha 1-p) and are never
 *   clipped. After the ripple the message stays revealed (Android clears
 *   bl.spoilers on ripple end — no auto re-wrap).
 *
 * media (`SpoilerMediaDots`) — `SpoilerEffect2` (GL curl-noise over the
 * blurred photo):
 * - dots are always WHITE (GLSL fragColor = vec4(1,1,1,alpha)), radius
 *   dp(1.2), count = clamp(area/500^2*1000, 500, 10000) — no mobile
 *   multiplier (spoiler-sim keeps the same curl field math).
 * - tap: circle clip grows with progress 0→1 over clamp(diag*0.3, 250, 550)
 *   ms with CubicBezierInterpolator.EASE_BOTH = (0.42, 0, 0.58, 1); the
 *   canvas is never faded — destination-out iris, verbatim.
 *
 * Meetings with the web platform (documented, look-identical):
 * - one canvas per spoiler-box instead of Android's shared 10x10 tiled
 *   texture / SurfaceTexture; same particle model, same look.
 * - dots spawn from Math.random instead of Utilities.fastRandom (both
 *   uniform); the pool is replaced by GC.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AndroidTextSim,
  androidMediaCount,
  androidRevealMs,
  androidTextCount,
  androidTextEasing,
  defaultEasing,
  mediaSpoilerParams,
  SpoilerSim,
} from "./spoiler-sim";

// Group reveal registry: containerId (message id) → member reveal fns.
// The tap's client coords are broadcast so every member ripples from the
// same point, mapped into its own box (Android: one animator per spoiler,
// one shared rad, per-spoiler ripple origin).
const revealByContainerId = new Map<string, Set<(clientX: number, clientY: number) => void>>();

// Pause all spoiler motion while the tab is hidden (single listener).
let backgroundPauserInstalled = false;
function ensureBackgroundPauser() {
  if (backgroundPauserInstalled || typeof document === "undefined") return;
  backgroundPauserInstalled = true;
  const sync = () => {
    try {
      document.body.classList.toggle("in-background", document.hidden);
    } catch {
      /* ignore */
    }
  };
  document.addEventListener("visibilitychange", sync);
  sync();
}

function isMobile(): boolean {
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

type IrisAnim = {
  from: number;
  to: number;
  duration: number;
  start: number;
  x: number;
  y: number;
  maxDist: number;
  onProgress?: (p: number) => void;
};

export type SpoilerCanvasApi = {
  /** start the iris from box-local (x, y); onSettled fires at progress end */
  reveal: (
    x: number,
    y: number,
    duration: number,
    onSettled: () => void,
    onProgress?: (p: number) => void,
    /** override the iris end radius (Android: box/message diagonal) */
    maxDist?: number,
  ) => boolean;
  /** shrink the iris back; reuses the last tap point (kept for media floats) */
  wrapBack: (duration: number, onSettled: () => void) => void;
};

/** Shared canvas plumbing (sizing, rAF, visibility, observers). */
function useSpoilerCanvas(opts: {
  makeSim: (w: number, h: number) => unknown;
  draw: (
    s: {
      sim: unknown | null;
      ctx: CanvasRenderingContext2D | null;
      dpr: number;
      w: number;
      h: number;
      dtMs: number;
      progress: number;
      iris: { x: number; y: number; maxDist: number } | null;
    },
    now: number,
  ) => void;
  ease: (t: number) => number;
  zoom: number; // sampling zoom-push factor (0 = disabled)
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const st = useRef<{
    sim: unknown | null;
    ctx: CanvasRenderingContext2D | null;
    dpr: number;
    w: number;
    h: number;
    raf: number;
    last: number;
    dtMs: number;
    visible: boolean;
    anim: IrisAnim | null;
    progress: number;
    iris: { x: number; y: number; maxDist: number } | null;
    onSettled: (() => void) | null;
  }>({
    sim: null, ctx: null, dpr: 1, w: 0, h: 0, raf: 0, last: 0, dtMs: 16,
    visible: true, anim: null, progress: 0, iris: null, onSettled: null,
  });

  const api = useRef<SpoilerCanvasApi | null>(null);
  if (!api.current) {
    api.current = {
      reveal: (x, y, duration, onSettled, onProgress, maxDistOverride) => {
        const s = st.current;
        if (!s.sim || s.anim) return false;
        const maxDist = maxDistOverride ?? Math.max(
          Math.hypot(x, y),
          Math.hypot(x - s.w, y),
          Math.hypot(x, y - s.h),
          Math.hypot(x - s.w, y - s.h),
        );
        s.iris = { x, y, maxDist };
        s.onSettled = onSettled;
        s.anim = { from: 0, to: 1, duration, start: performance.now(), x, y, maxDist, onProgress };
        return true;
      },
      wrapBack: (duration, onSettled) => {
        const s = st.current;
        if (!s.sim || s.anim || !s.iris) return;
        s.onSettled = onSettled;
        s.anim = { from: 1, to: 0, duration, start: performance.now(), ...s.iris };
      },
    };
  }

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;
    const s = st.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = (cw: number, ch: number) => {
      canvas.width = Math.max(1, Math.round(cw * s.dpr));
      canvas.height = Math.max(1, Math.round(ch * s.dpr));
      s.ctx?.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    };
    s.dpr = dpr;
    s.w = Math.max(1, Math.round(box.getBoundingClientRect().width));
    s.h = Math.max(1, Math.round(box.getBoundingClientRect().height));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Backing store is w*dpr device px while all sim math is CSS px —
    // without this every dot lands crammed/blurry on dpr > 1 screens.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.ctx = ctx;
    // A veil can first paint before its media laid out (lazy <img>, group
    // layout) — a 0/near-0 box size used to bake a 1px-wide canvas that CSS
    // stretches into the orange "vertical stripes" artifact. Defer the field
    // until real dimensions land; the ResizeObserver below builds it.
    if (s.w >= 2 && s.h >= 2) {
      canvas.width = Math.max(1, Math.round(s.w * dpr));
      canvas.height = Math.max(1, Math.round(s.h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.sim = optsRef.current.makeSim(s.w, s.h);
    }
    s.last = performance.now();

    let dead = false;
    const frame = (now: number) => {
      if (dead) return;
      s.raf = requestAnimationFrame(frame);
      if (!s.visible || document.hidden || !s.sim || !s.ctx) {
        s.last = now;
        s.dtMs = 0;
        return;
      }
      s.dtMs = Math.min(now - s.last, 100);
      s.last = now;
      if (s.anim) {
        const a = s.anim;
        const linear = Math.min((now - a.start) / a.duration, 1);
        s.progress = a.from + (a.to - a.from) * optsRef.current.ease(linear);
        a.onProgress?.(s.progress);
        if (linear >= 1) {
          s.anim = null;
          const cb = s.onSettled;
          s.onSettled = null;
          cb?.();
        }
      }
      optsRef.current.draw(s, now);
    };
    s.raf = requestAnimationFrame(frame);

    // Self-healing for late layout (lazy images, fonts, window resizes):
    // rebuild the canvas + field whenever the box gets real dimensions.
    const ro = new ResizeObserver(() => {
      const r2 = box.getBoundingClientRect();
      const nw = Math.round(r2.width);
      const nh = Math.round(r2.height);
      if (nw < 2 || nh < 2) return;
      if (nw === s.w && nh === s.h && s.sim) return;
      s.w = nw;
      s.h = nh;
      resize(nw, nh);
      // Fresh field: old particle positions live in the stale box space.
      s.sim = optsRef.current.makeSim(nw, nh);
      s.last = performance.now();
    });
    ro.observe(box);

    const io = new IntersectionObserver(
      (entries) => {
        s.visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0 },
    );
    io.observe(canvas);
    const onVis = () => {
      if (!document.hidden) s.last = performance.now();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      dead = true;
      cancelAnimationFrame(s.raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      s.sim = null;
      s.ctx = null;
      s.anim = null;
    };
  }, []);

  return { canvasRef, api: api.current, st };
}

export function SpoilerFx({ children, containerId }: {
  children: React.ReactNode;
  /** Message id — spoilers of one message reveal as a group. */
  containerId?: string;
}) {
  const [phase, setPhase] = useState<"hidden" | "revealing" | "revealed">("hidden");
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const tapRef = useRef({ x: 0, y: 0, rad: 0 });

  // Android: dot color = the TEXT paint color of the theme → the computed
  // color of this span. Re-resolved on <html> class flips.
  const tintRef = useRef("#ffffff");
  useLayoutEffect(() => {
    const resolve = () => {
      try {
        const c = window.getComputedStyle(contentRef.current ?? wrapRef.current!).color;
        tintRef.current = /^rgba/.test(c) ? c : c;
      } catch {
        /* keep previous */
      }
    };
    resolve();
    const mo = new MutationObserver(resolve);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  const { canvasRef, api } = useSpoilerCanvas({
    ease: androidTextEasing,
    zoom: 0,
    makeSim: (w, h) =>
      new AndroidTextSim(w, h, androidTextCount(w, isMobile())),
    draw: (s) => {
      if (!s.ctx || !s.sim) return;
      const sim = s.sim as AndroidTextSim;
      sim.step(s.dtMs);
      sim.draw(
        s.ctx,
        tintRef.current,
        s.progress > 0 && s.iris
          ? { x: s.iris.x, y: s.iris.y, progress: s.progress }
          : undefined,
      );
    },
  });

  useEffect(() => {
    ensureBackgroundPauser();
    if (!containerId) return undefined;
    let set = revealByContainerId.get(containerId);
    if (!set) {
      set = new Set();
      revealByContainerId.set(containerId, set);
    }
    const reveal = (clientX: number, clientY: number) => startReveal(clientX, clientY);
    set.add(reveal);
    return () => {
      const s = revealByContainerId.get(containerId);
      if (s) {
        s.delete(reveal);
        if (s.size === 0) revealByContainerId.delete(containerId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerId]);

  const startReveal = (clientX: number, clientY: number) => {
    if (phaseRef.current !== "hidden") return;
    const box = wrapRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // Android: duration + final circle radius use the box diagonal
    // (the message-wide sPath.computeBounds diagonal — per member here).
    const rad = Math.hypot(rect.width, rect.height);
    tapRef.current = { x, y, rad };
    setPhase("revealing");
    api.reveal(
      x,
      y,
      androidRevealMs(rad),
      () => setPhase("revealed"),
      (p) => {
        // The revealed TEXT is clipped to the growing ripple circle.
        const el = contentRef.current;
        if (el) {
          el.style.clipPath = `circle(${(p * rad).toFixed(2)}px at ${x.toFixed(2)}px ${y.toFixed(2)}px)`;
        }
      },
      rad,
    );
  };

  const concealed = phase === "hidden";
  const fire = (clientX: number, clientY: number) => {
    if (containerId) {
      revealByContainerId.get(containerId)?.forEach((reveal) => reveal(clientX, clientY));
    } else {
      startReveal(clientX, clientY);
    }
  };

  const clip =
    phase === "revealing"
      ? tapRef.current.rad > 0
        ? `circle(0px at ${tapRef.current.x}px ${tapRef.current.y}px)`
        : undefined
      : undefined;

  return (
    <span
      ref={(el) => {
        wrapRef.current = el;
      }}
      role={concealed ? "button" : undefined}
      tabIndex={concealed ? 0 : undefined}
      title={concealed ? "Show spoiler" : undefined}
      onClick={
        concealed
          ? (e) => {
              e.stopPropagation();
              fire(e.clientX, e.clientY);
            }
          : undefined
      }
      onKeyDown={
        concealed
          ? (e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              e.stopPropagation();
              const box = wrapRef.current;
              const r = box?.getBoundingClientRect();
              fire(r ? r.left + r.width / 2 : 0, r ? r.top + r.height / 2 : 0);
            }
          : undefined
      }
      className="SpoilerFx"
    >
      <span
        ref={contentRef}
        className="SpoilerFx__content"
        style={
          phase === "hidden"
            ? undefined // CSS keeps this at opacity 0
            : phase === "revealing"
              ? { opacity: 1, clipPath: clip }
              : { opacity: 1 }
        }
      >
        {children}
      </span>
      {phase !== "revealed" && (
        <canvas ref={canvasRef} className="SpoilerFx__canvas" aria-hidden="true" />
      )}
    </span>
  );
}

export function SpoilerMediaDots({ revealAt, onDone }: {
  /** tap point in CSS px relative to the veil box; set once to play the iris */
  revealAt: { x: number; y: number } | null;
  onDone: () => void;
}) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const { canvasRef, api, st } = useSpoilerCanvas({
    ease: defaultEasing, // CubicBezierInterpolator.EASE_BOTH (0.42, 0, 0.58, 1)
    zoom: 0, // the Android GL canvas never zoom-pushes; the clip just grows
    makeSim: (w, h) =>
      new SpoilerSim(w, h, androidMediaCount(w, h), mediaSpoilerParams()),
    draw: (s) => {
      if (!s.ctx || !s.sim) return;
      const sim = s.sim as SpoilerSim;
      sim.step(s.dtMs / 1000);
      sim.draw(s.ctx, s.dpr, {
        color: "#ffffff", // GLSL fragColor = vec4(1., 1., 1., alpha) verbatim
        dotPx: 1.2, // SpoilerEffect2 radius = dp(1.2)
        reveal:
          s.progress > 0 && s.iris
            ? { ...s.iris, progress: s.progress, zoom: 0 }
            : undefined,
      });
    },
  });
  const playedRef = useRef(false);
  // Android keeps the GL canvas implicit random rotation/flip challenge per
  // message: index%4 cycle handles 0/180° flip helpers on shared sims; ours is
  // a per-instance sim so the rotation is only a decorative disguise.
  const flip = useRef<"none" | "r180" | "fx" | "fy">(
    (["none", "r180", "fx", "fy"] as const)[Math.floor(Math.random() * 4)]!,
  );
  const flipStyle: React.CSSProperties =
    flip.current === "r180"
      ? { transform: "rotate(180deg)" }
      : flip.current === "fx"
        ? { transform: "scaleX(-1)" }
        : flip.current === "fy"
          ? { transform: "scaleY(-1)" }
          : {};

  useEffect(() => {
    if (!revealAt || playedRef.current) return;
    // A reveal that lands before layout (lazy <img>, zero-size first paint)
    // must NOT be consumed: no sim yet means reveal() no-ops and onDone
    // would never fire (stuck blur). Retry until it actually starts.
    let tries = 0;
    const attempt = () => {
      if (playedRef.current) return;
      const box = canvasRef.current?.parentElement;
      const r = box?.getBoundingClientRect();
      const w = r?.width ?? 1;
      const h = r?.height ?? 1;
      let { x, y } = revealAt;
      if (flip.current === "r180") {
        x = w - x;
        y = h - y;
      } else if (flip.current === "fx") {
        x = w - x;
      } else if (flip.current === "fy") {
        y = h - y;
      }
      // Android: rad = full photo diagonal; duration = clamp(rad*0.3, 250, 550).
      const diag = Math.hypot(w, h);
      if (api.reveal(x, y, androidRevealMs(diag), () => doneRef.current(), undefined, diag)) {
        playedRef.current = true;
        return;
      }
      if (++tries > 50) return;
      window.setTimeout(attempt, 60);
    };
    attempt();
    void st;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealAt]);

  return <canvas ref={canvasRef} className="SpoilerFx__canvas" style={flipStyle} aria-hidden="true" />;
}
