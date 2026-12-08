"use client";

import React, { useEffect, useRef, useState } from "react";

interface PluginViewBoxProps {
  children: React.ReactNode;
  /**
   * Vertical budget: content taller than this scrolls INSIDE the box
   * instead of stretching the feed. Omit on surfaces that manage their own
   * scroll (expanded/fullscreen).
   */
  maxHeight?: number;
  /** Always allow internal vertical scroll (expanded/fullscreen surfaces). */
  scrollY?: boolean;
  className?: string;
  /** Identifier used by the ?pvbdbg diagnostic badge. */
  componentId?: string;
  /**
   * Horizontal breathing air at each side (px). Plugins internally demand a
   * px or two more than the column and looked pressed against the card edge
   * at exactly 100% width. Default: 3px per side (~1mm on a phone).
   */
  insetPx?: number;
}

/**
 * Hard containment box for untrusted Artemis plugin rendering.
 *
 * Plugins are third-party code executed in the page — they must never be
 * able to change the feed's geometry (reported failure: a plugin rendering
 * at 300vw widened the whole feed and broke every element, navbar and
 * footer included).
 *
 * Guarantees:
 *  - WIDTH: content wider than the box is measured (scrollWidth) and scaled
 *    DOWN to fit via transform (0.12 floor) — the plugin stays visible but
 *    can never stretch its container; otherwise content is force-clipped.
 *  - HEIGHT: capped at `maxHeight` with internal scrolling when provided.
 *  - `contain: layout paint style` — plugin DOM mutations cannot leak into
 *    the surrounding layout.
 *  - Scaled off-proof popups: `position: fixed` descendants get the scaled
 *    inner wrapper as their containing block, so full-screen popups inside
 *    a plugin stay inside the post instead of covering the app.
 */
// Horizontal breathing air per side (px) — see insetPx on the props below.
const INSET_PX = 1;

// Fit hysteresis: >6% oversize to start scaling, content below box width to stop.
const ENGAGE_HYS = 1.06;
const RELEASE_HYS = 0.98;

// One-shot diagnostic readout (?pvbdbg): every mounted box writes one line with
// its geometry into a single fixed badge, so a production screenshot carries
// the numbers we need instead of pixels alone.
const DEBUG = typeof window !== "undefined" && window.location.search.includes("pvbdbg");
function badgeWrite(componentId: string, line: string) {
  const w = window as any;
  w.__pvbBadgeLines__ = w.__pvbBadgeLines__ || new Map<string, string>();
  w.__pvbBadgeLines__.set(componentId, line);
  let el = document.getElementById("pvbdbg-badge") as HTMLDivElement | null;
  if (!el) {
    el = document.createElement("div");
    el.id = "pvbdbg-badge";
    el.style.cssText =
      "position:fixed;left:4px;right:4px;bottom:4px;z-index:2147483647;background:rgba(0,0,0,.85);color:#4ade80;font:11px/1.5 monospace;padding:4px 8px;border-radius:6px;pointer-events:none";
    document.body.appendChild(el);
  }
  const doc = document.documentElement;
  let header = `vw=${window.innerWidth} docW=${doc.scrollWidth} bodyW=${document.body.scrollWidth}`;
  const firstCard = document.querySelector("article");
  if (firstCard) header += ` cardW=${Math.round(firstCard.getBoundingClientRect().width)}`;
  el.textContent = [header, ...w.__pvbBadgeLines__.values()].join("\n");
}

// ─── Zero-Escape kit (max force) ──────────────────────────────────────────
// Layer 1: a real stylesheet forcing every descendant into the box. This
// catches declarations the inline walk above cannot (plugin-injected
// <style> tags, ::before/::after paint, vw-width rules). Injected once.
const SEAL_CSS_ID = "pvb-seal-css";
// max-width ONLY — forcing min-width:0 flattens fixed-width rows inside
// plugins (reported as «everything suddenly shrinks»). Overflow containment
// belongs to the outer box; here we only forbid horizontal blowout.
const SEAL_CSS = `
  .pvb-seal, .pvb-seal * {
    max-width: 100% !important;
  }`;
function ensureSealStylesheet() {
  if (typeof document === "undefined") return;
  if (!document.getElementById(SEAL_CSS_ID)) {
    const s = document.createElement("style");
    s.id = SEAL_CSS_ID;
    s.textContent = SEAL_CSS;
    document.head.appendChild(s);
  }
}

export default function PluginViewBox({
  children,
  maxHeight,
  scrollY,
  className,
  componentId = "unknown",
  insetPx = INSET_PX,
}: PluginViewBoxProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState<
    { scale: number; height: number; width: number; rtl: boolean } | null
  >(null);
  const fitRef = useRef<typeof fit>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    ensureSealStylesheet();
    inner.classList.add("pvb-seal");
    const rtl = getComputedStyle(outer).direction === "rtl";
    if (typeof ResizeObserver === "undefined") return;

    let raf = 0;
    // Seal runs via the .pvb-seal stylesheet (one passive rule set, zero
    // runtime cost). No per-node inline walks or MutationObserver here:
    // plugins listen to their own layout and a re-seal storm turns into a
    // ResizeObserver feedback loop (golden rule: measure, don't churn).
    const measure = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        // ── Iron Vault hard directives (applied on every measure) ──────
        // Paint cannot leave this box through ANY mechanism: multi-layer
        // clip with !important (defeats late plugin CSS injections), exact
        // px width on the content row (defeats sub-pixel % leaks and any
        // plugin width rule targeting .artemis-root), real clip-path (adds
        // shadows/glows/fixed-positioned paint to the no-escape set).
        // overflow-x: prefer `clip`; fall back to `hidden` on engines
        // without it (older iOS/WebView — `clip` is silently dropped there,
        // which is exactly the reported phones where the plugin bled out).
        outer.style.setProperty("overflow-x", "hidden", "important");
        if (typeof CSS !== "undefined" && CSS.supports?.("overflow-x", "clip")) {
          outer.style.setProperty("overflow-x", "clip", "important");
        }
        outer.style.setProperty("overflow-clip-margin", "0px", "important");
        outer.style.setProperty("clip-path", "inset(0 round 12px)", "important");
        outer.style.setProperty("max-width", "100%", "important");
        inner.style.setProperty(
          "width",
          `${fitRef.current && fitRef.current.width > outer.clientWidth ? fitRef.current.width : outer.clientWidth - insetPx * 2}px`,
          "important",
        );
        // ow = the CONTENT width (space actually available to the plugin,
        // i.e. clientWidth minus the breathing insets).
        const ow = outer.clientWidth - insetPx * 2;
        const rw = inner.scrollWidth;
        const rh = inner.scrollHeight;
        if (DEBUG) {
          badgeWrite(
            componentId,
            `${componentId}: ow=${ow} sw=${rw} sh=${rh} rtl=${rtl} scale=${fitRef.current ? fitRef.current.scale.toFixed(2) : "-"}`,
          );
        }
        /*
         * Hysteresis against the 1-second fit/unfit oscillation (user report:
         * plugin view flips between overflow-width and scaled every second,
         * breaking scroll and plugin re-render). Plugins listen to their own
         * container width and re-layout when we rescale, which re-triggers
         * our ResizeObserver — without dead bands that becomes a loop.
         *
         *  - ENGAGE only when the content arrives MUCH wider than the box
         *    (>6%): mild 1-3px noise never starts the scale machinery.
         *  - RELEASE only when the content truly shrinks below the box
         *    (-2%): the box stays sealed while we are scaled.
         *  - While engaged, geometry refreshes quietly (no state flips).
         */
        const engaged = !!fitRef.current;
        if (!engaged) {
          if (rw > ow * ENGAGE_HYS) {
            const scale = Math.max(0.12, ow / rw);
            const next = { scale, height: Math.round(rh * scale), width: rw, rtl };
            fitRef.current = next;
            setFit(next);
          }
        } else if (rw < ow * RELEASE_HYS) {
          fitRef.current = null;
          setFit(null);
        } else {
          // Engaged: refresh geometry quietly (no state flips); state only
          // changes when the ratio actually moved.
            const scale = Math.max(0.12, ow / rw);
          const cur = fitRef.current!;
          if (Math.abs(cur.scale - scale) > 0.05 || Math.abs(cur.height - Math.round(rh * scale)) > 8) {
            const next = { scale, height: Math.round(rh * scale), width: rw, rtl };
            fitRef.current = next;
            setFit(next);
          }
        }
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    ro.observe(outer);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      if (DEBUG) {
        (window as any).__pvbBadgeLines__?.delete(componentId);
      }
    };
  }, []);

  return (
    <div
      ref={outerRef}
      className={className}
      style={{
        position: "relative",
        zIndex: 0,
        isolation: "isolate",
        maxWidth: "100%",
        minWidth: 0,
        width: "100%",
        // Breathing insets: plugins demand a couple px more than the column
        // (own borders/rounding/px widths) and pressed edge-to-edge a few
        // looked strained/misaligned. Everyone gets a uniform hair of air.
        paddingInline: insetPx,
        maxHeight: maxHeight ? `${maxHeight}px` : undefined,
        // While scale-fitting, the exact compensated height is enforced and
        // no scrolling is needed (everything is visible, just smaller).
        height: fit ? `${fit.height}px` : undefined,
        overflowX: "hidden", // upgraded to `clip` in the measure pass when supported
        overflowY: fit || scrollY || maxHeight ? "auto" : "hidden",
        overflowClipMargin: 0,
        // Real clip-path: clips even box-shadow/glow/fixed-descendant paint.
        clipPath: "inset(0 round 12px)",
        contain: "layout paint style",
      }}
    >
      <div
        ref={innerRef}
        style={{
          minHeight: 0,
          // ALWAYS a containing block for fixed descendants: while scaling,
          // the scale transform does it; otherwise a zero-op transform keeps
          // position:fixed popups anchored to this box (not the viewport)
          // so outer clip-path still paints over them.
          transform: fit ? `scale(${fit.scale})` : "translateZ(0)",
          transformOrigin: fit ? (fit.rtl ? "top right" : "top left") : "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}
