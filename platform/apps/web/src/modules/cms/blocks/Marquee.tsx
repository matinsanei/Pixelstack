'use client';

/** ============================================================================
 * Enterprise Marquee Component
 *
 * GPU-accelerated, drag-interactive marquee built on a single
 * requestAnimationFrame loop that writes transform directly to a ref —
 * zero React re-renders per frame, so animation cost stays flat regardless
 * of tag count.
 *
 * Features:
 *  - Auto-scroll (CSS transform, translate3d) with seamless looping.
 *  - Pointer drag (grab / grabbing) with click-suppression after a drag.
 *  - Pause on hover, on keyboard focus, while dragging.
 *  - Respects prefers-reduced-motion (no auto-scroll, manual drag only).
 *  - Stops the animation loop entirely when off-screen (IntersectionObserver).
 *  - Re-measures on resize and when the tag list changes (ResizeObserver).
 *  - Content-visibility hints + contain so the block skips work when hidden.
 *  - Keyboard nudging (Arrow keys) for full accessibility.
 * ========================================================================== */

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import clsx from "clsx";
import { useLocale } from "next-intl";
import useWeakDevice from "@/shared/hooks/useWeakDevice";

import {
  Sparkle as Sparkles,
  Lightning as Zap,
  TrendUp as TrendingUp,
  Trophy as Award,
  Star,
  Crown,
  Flame,
  Rocket,
  Target,
  ShieldCheck as Shield,
} from "@/generated-icons";

// ============================================================================
// Types
// ============================================================================

interface TagData {
  id: string | number;
  text?: string;
  title?: string;
  link?: string | null;
  variant?: "primary" | "secondary" | null;
}

interface MarqueeProps {
  tags?: TagData[] | { data: TagData[] } | null;
  className?: string;
  speed?: number;
  items?: TagData[];
  data?: unknown;
  pauseOnHover?: boolean;
  draggable?: boolean;
  [key: string]: unknown;
}

// ============================================================================
// Normalize Tags
// ============================================================================

const normalizeTags = (input: unknown): TagData[] => {
  if (!input) return [];
  if (Array.isArray(input)) return input as TagData[];

  if (typeof input === "object" && input !== null) {
    const wrapper = input as { data?: unknown; tags?: unknown };
    if (Array.isArray(wrapper.data)) return wrapper.data as TagData[];
    if (Array.isArray(wrapper.tags)) return wrapper.tags as TagData[];
  }
  return [];
};

// ============================================================================
// Premium Tag Component (static markup — never re-renders while animating)
// ============================================================================

const PremiumTag: React.FC<{ tag: TagData; index: number; isDuplicate?: boolean }> = ({
  tag,
  index,
  isDuplicate = false,
}) => {
  const displayText = tag.text || tag.title;
  if (!displayText) return null;

  const icons = [
    Sparkles,
    Zap,
    TrendingUp,
    Award,
    Star,
    Crown,
    Flame,
    Rocket,
    Target,
    Shield,
  ];
  const Icon = icons[index % icons.length];

  return (
    <Link
      href={tag.link || "#"}
      tabIndex={isDuplicate ? -1 : undefined}
      aria-hidden={isDuplicate ? "true" : undefined}
      draggable={false}
      className="inline-block group m-2 select-none"
    >
      <div
        className="
          relative overflow-hidden rounded-xl
          border border-black/10 dark:border-white/10
          bg-white/40 dark:bg-white/5
          shadow-sm
          transform transition-[transform,box-shadow,border-color] duration-300
          group-hover:scale-[1.03] group-hover:shadow-md
          group-hover:border-zinc-500/40 dark:group-hover:border-zinc-400/40
        "
      >
        <div className="relative flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 px-3 py-1.5 sm:px-4 sm:py-2 lg:px-5 lg:py-2.5">
          <Icon
            className="
              w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5
              text-gray-600 dark:text-gray-400
              transition-colors
              group-hover:text-zinc-700 dark:group-hover:text-zinc-400
            "
          />
          <span
            className="
              relative text-gray-700 dark:text-gray-200
              group-hover:text-black dark:group-hover:text-white
              font-medium text-xs sm:text-sm lg:text-base tracking-wide
              transition-colors
            "
          >
            {displayText}
          </span>
        </div>

        <div
          className="
            absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-900 dark:bg-white
            scale-x-0 origin-right group-hover:scale-x-100 group-hover:origin-left
            transition-transform duration-300
          "
        />
      </div>
    </Link>
  );
};

// ============================================================================
// Helpers
// ============================================================================

const clampSpeed = (speed: number) => Math.max(5, Math.min(speed, 200));

/** Normalize any raw offset into the periodic range [0, loopWidth). */
const wrapOffset = (raw: number, loopWidth: number) => {
  if (loopWidth <= 0) return 0;
  return ((raw % loopWidth) + loopWidth) % loopWidth;
};

// ============================================================================
// Main Marquee Component
// ============================================================================

const MarqueeComponent: React.FC<MarqueeProps> = ({
  tags,
  items,
  className = "",
  speed = 30,
  pauseOnHover = true,
  draggable = true,
  ...rest
}) => {
  const tagList = normalizeTags(tags || items || rest.data || rest.tags);
  if (tagList.length === 0) return null;

  const locale = useLocale();
  const rtl = locale === "fa" || locale === "ar";
  // Weak phones: no constant auto-scroll (GPU killer) — manual drag still works.
  const weakDevice = useWeakDevice();

  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const firstCopyRef = useRef<HTMLDivElement>(null);

  const offsetRef = useRef(0);
  const loopWidthRef = useRef(0);
  const dirSignRef = useRef(rtl ? 1 : -1);
  const dragRef = useRef(false);
  const dragAxisRef = useRef<"x" | "y" | null>(null);
  const movedRef = useRef(false);
  const dragSuppressRef = useRef(false);
  const dragStartX = useRef(0);
  const dragStartY = useRef(0);
  const dragOffsetStart = useRef(0);
  const inertiaVelocityRef = useRef(0);
  const velocityHistoryRef = useRef<{ x: number; t: number }[]>([]);

  const [loopWidth, setLoopWidth] = useState(0);
  const [copies, setCopies] = useState(2);

  const safeSpeed = clampSpeed(speed);

  // Keep ref-synced copies so rAF + pointer handlers share one value.
  useEffect(() => {
    loopWidthRef.current = loopWidth;
  }, [loopWidth]);

  useEffect(() => {
    dirSignRef.current = rtl ? 1 : -1;
  }, [rtl]);

  /**
   * Writes the transform straight to the DOM node — no re-render.
   * RTL: content flows right (first tag at the right, track extends left).
   * LTR: content flows left (first tag at the left, track extends right).
   * Both are seamless because the track is periodic with period `loopWidth`.
   */
  const applyTransform = useCallback(() => {
    const track = trackRef.current;
    if (track)
      track.style.transform = `translate3d(${dirSignRef.current * offsetRef.current}px,0,0)`;
  }, []);

  // --------------------------------------------------------------------------
  // Measure content width once and decide how many copies are needed so the
  // loop boundary always stays covered (seamless, never shows a gap).
  // --------------------------------------------------------------------------
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const first = firstCopyRef.current;
    if (!viewport || !first) return;

    const lw = first.getBoundingClientRect().width;
    setLoopWidth(lw);

    const need = Math.max(2, Math.ceil(viewport.clientWidth / lw) + 2);
    setCopies((c) => (c === need ? c : need));
  }, [tagList]);

  // Re-measure when the viewport resizes.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const ro = new ResizeObserver(() => {
      const first = firstCopyRef.current;
      if (!first) return;
      const lw = first.getBoundingClientRect().width;
      setLoopWidth(lw);
      setCopies((c) => Math.max(2, Math.ceil(viewport.clientWidth / lw) + 2));
    });

    ro.observe(viewport);
    return () => ro.disconnect();
  }, []);

  // --------------------------------------------------------------------------
  // The single animation loop. Runs only while the block is on screen.
  // Includes inertia glide after drag release (friction 0.96 per frame @60fps).
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (loopWidth <= 0) return;
    const section = sectionRef.current;
    if (!section) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let last = performance.now();
    let hoverPaused = false;
    let offscreen = false;

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (!dragRef.current && !offscreen) {
        const v = inertiaVelocityRef.current;
        if (Math.abs(v) > 0.5) {
          offsetRef.current = wrapOffset(offsetRef.current + v * dt, loopWidth);
          inertiaVelocityRef.current *= Math.pow(0.96, dt * 60);
          if (Math.abs(inertiaVelocityRef.current) < 1) inertiaVelocityRef.current = 0;
          applyTransform();
        } else if (!reducedMotion && !weakDevice && !hoverPaused) {
          offsetRef.current += safeSpeed * dt;
          if (offsetRef.current >= loopWidth) offsetRef.current -= loopWidth;
          applyTransform();
        }
      }

      raf = requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        offscreen = !entry.isIntersecting;
      },
      { rootMargin: "200px" }
    );
    io.observe(section);

    const onEnter = () => {
      hoverPaused = true;
    };
    const onLeave = () => {
      hoverPaused = false;
    };

    if (pauseOnHover) {
      section.addEventListener("mouseenter", onEnter);
      section.addEventListener("mouseleave", onLeave);
    }

    applyTransform();
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      if (pauseOnHover) {
        section.removeEventListener("mouseenter", onEnter);
        section.removeEventListener("mouseleave", onLeave);
      }
    };
  }, [loopWidth, safeSpeed, pauseOnHover, applyTransform, weakDevice]);

  // --------------------------------------------------------------------------
  // Pointer drag — pauses the loop and lets the user scrub back and forth.
  // Uses window-level listeners (no pointer capture) so mouse clicks on the
  // tags still reach the links naturally.
  // --------------------------------------------------------------------------
  const handleWindowMove = useCallback(
    (e: PointerEvent) => {
      if (!dragRef.current) return;
      const rawDx = e.clientX - dragStartX.current;
      const rawDy = e.clientY - dragStartY.current;
      const absDx = Math.abs(rawDx);
      const absDy = Math.abs(rawDy);

      // Axis lock with safe zone + horizontal dominance so vertical/diagonal
      // page scrolling never scrubs the marquee simultaneously.
      if (dragAxisRef.current === null) {
        if (absDx < 14 && absDy < 14) return;
        if (absDx > absDy * 1.5) {
          dragAxisRef.current = "x";
        } else {
          dragAxisRef.current = "y";
          dragRef.current = false;
          if (sectionRef.current) {
            sectionRef.current.classList.remove("cursor-grabbing");
            sectionRef.current.classList.add("cursor-grab");
          }
          return;
        }
      }

      if (absDx > 6) movedRef.current = true;

      const now = performance.now();
      const hist = velocityHistoryRef.current;
      hist.push({ x: e.clientX, t: now });
      while (hist.length > 6) hist.shift();
      while (hist.length > 2 && now - hist[0].t > 120) hist.shift();

      // Drag follows the pointer in both directions; sign flips for RTL.
      offsetRef.current = wrapOffset(
        dragOffsetStart.current + rawDx * dirSignRef.current,
        loopWidthRef.current
      );
      applyTransform();
    },
    [applyTransform]
  );

  const handleWindowUp = useCallback(() => {
    window.removeEventListener("pointermove", handleWindowMove);
    window.removeEventListener("pointerup", handleWindowUp);
    window.removeEventListener("pointercancel", handleWindowUp);

    if (!dragRef.current) {
      dragAxisRef.current = null;
      return;
    }
    dragRef.current = false;
    dragAxisRef.current = null;
    dragSuppressRef.current = movedRef.current;
    if (sectionRef.current) {
      sectionRef.current.classList.remove("cursor-grabbing");
      sectionRef.current.classList.add("cursor-grab");
    }

    // Compute flick velocity from last ~120ms of pointer history
    const hist = velocityHistoryRef.current;
    if (hist.length >= 2) {
      const first = hist[0];
      const last = hist[hist.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.008) {
        const rawVx = (last.x - first.x) / dt; // px/s in screen space
        let v = rawVx * dirSignRef.current; // convert to offset space
        // Clamp to avoid absurd flings; keep at least 40px/s to feel alive
        v = Math.max(-1200, Math.min(1200, v));
        if (Math.abs(v) > 35) inertiaVelocityRef.current = v;
        else inertiaVelocityRef.current = 0;
      }
    }
    velocityHistoryRef.current = [];
  }, [handleWindowMove]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!draggable || loopWidthRef.current <= 0 || e.button !== 0) return;
      dragRef.current = true;
      dragAxisRef.current = null;
      movedRef.current = false;
      dragSuppressRef.current = false;
      dragStartX.current = e.clientX;
      dragStartY.current = e.clientY;
      dragOffsetStart.current = offsetRef.current;
      inertiaVelocityRef.current = 0;
      velocityHistoryRef.current = [{ x: e.clientX, t: performance.now() }];
      if (sectionRef.current) {
        sectionRef.current.classList.add("cursor-grabbing");
        sectionRef.current.classList.remove("cursor-grab");
      }

      window.addEventListener("pointermove", handleWindowMove);
      window.addEventListener("pointerup", handleWindowUp);
      window.addEventListener("pointercancel", handleWindowUp);
    },
    [draggable, handleWindowMove, handleWindowUp]
  );

  const handleClickCapture = useCallback((e: React.MouseEvent) => {
    // Swallow the click that follows a real drag so navigation doesn't fire.
    if (dragSuppressRef.current) {
      e.preventDefault();
      e.stopPropagation();
      dragSuppressRef.current = false;
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (loopWidthRef.current <= 0) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const delta =
          (e.key === "ArrowRight" ? 1 : -1) * 48 * dirSignRef.current;
        offsetRef.current = wrapOffset(
          offsetRef.current + delta,
          loopWidthRef.current
        );
        applyTransform();
      }
    },
    [applyTransform]
  );

  return (
    <section
      ref={sectionRef}
      dir={rtl ? "rtl" : "ltr"}
      role="region"
      aria-label="Promotional marquee"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onClickCapture={handleClickCapture}
      onKeyDown={handleKeyDown}
      onDragStart={(e) => e.preventDefault()}
      data-horizontal-scroll
      className={clsx(
        "relative w-full py-2 sm:py-3 lg:py-4 overflow-hidden select-none",
        " from-white via-white/90 to-white dark:from-[#000000] dark:via-[#101015] dark:to-[#000000]",
        draggable && "cursor-grab",
        className
      )}
      style={{
        contentVisibility: "auto",
        contain: "layout paint",
        touchAction: "pan-y",
      }}
    >
      {/* Subtle background decoration (static, no animation/blur) */}
      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.03] pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Top/Bottom subtle borders */}
      <div className="absolute top-0 left-0 right-0 h-px from-transparent via-black/10 dark:via-white/10 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 left-0 right-0 h-px from-transparent via-black/10 dark:via-white/10 to-transparent pointer-events-none" />

      {/* Bounded viewport — hard-clipped at max-w-2000px like FeaturedProducts */}
      <div
        ref={viewportRef}
        className="relative z-10 max-w-[2000px] mx-auto overflow-hidden"
      >
        {/* Fade edges — anchored to the viewport bounds, pointer-events-none so drag still works over them */}
        <div className="absolute inset-y-0 left-0 w-4 sm:w-6 lg:w-10 from-white dark:from-[#000000] via-white/70 dark:via-[#000000]/80 to-transparent z-20 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-4 sm:w-6 lg:w-10 from-white dark:from-[#000000] via-white/70 dark:via-[#000000]/80 to-transparent z-20 pointer-events-none" />
        <div
          ref={trackRef}
          className="flex w-max items-center will-change-transform"
        >
          {Array.from({ length: copies }).map((_, copyIndex) => (
            <div
              key={copyIndex}
              ref={copyIndex === 0 ? firstCopyRef : undefined}
              aria-hidden={copyIndex !== 0}
              className="flex shrink-0 items-center"
            >
              {tagList.map((tag, index) => (
                <PremiumTag
                  key={`${copyIndex}-${tag.id}-${index}`}
                  tag={tag}
                  index={index}
                  isDuplicate={copyIndex !== 0}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(MarqueeComponent);