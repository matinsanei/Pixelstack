"use client";

import React, { useEffect } from "react";
import Lenis from "lenis";

function isInsideHorizontalScroller(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.documentElement) {
    if (el.classList.contains("embla") || el.hasAttribute("data-horizontal-scroll")) {
      return true;
    }
    const style = window.getComputedStyle(el);
    if (
      (style.overflowX === "auto" || style.overflowX === "scroll") &&
      el.scrollWidth > el.clientWidth + 1
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export const SmoothScrollProvider: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Respect reduced-motion accessibility preference
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let lockedAxis: "x" | "y" | null = null;
    let startX = 0;
    let startY = 0;
    let trackingHorizontalTarget = false;
    // Safe zone before committing an axis, plus horizontal dominance ratio (~33deg cone)
    // so slightly diagonal vertical swipes on a slider still scroll the page smoothly.
    const LOCK_THRESHOLD_PX = 14;
    const HORIZONTAL_BIAS = 1.5;

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      // Keep native touch scrolling on mobile so slow drags stay 1:1 and
      // browser address-bar collapse/expand never desyncs or lags Lenis.
      syncTouch: false,
      wheelMultiplier: 1.0,
      autoRaf: false,
      virtualScroll: ({ deltaX, deltaY, event }) => {
        if (lockedAxis === "x") return false;
        if (
          "deltaX" in event &&
          Math.abs(deltaX) > 4 &&
          Math.abs(deltaX) > Math.abs(deltaY) * HORIZONTAL_BIAS
        ) {
          return false;
        }
        return true;
      },
    });

    const resetGesture = () => {
      if (lockedAxis === "x") {
        lenis.start();
      }
      lockedAxis = null;
      trackingHorizontalTarget = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.pointerType === "touch") return;
      startX = e.clientX;
      startY = e.clientY;
      lockedAxis = null;
      trackingHorizontalTarget = isInsideHorizontalScroller(e.target);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!e.isPrimary || e.pointerType === "touch" || !trackingHorizontalTarget || lockedAxis !== null) return;
      const dx = Math.abs(e.clientX - startX);
      const dy = Math.abs(e.clientY - startY);
      if (dx < LOCK_THRESHOLD_PX && dy < LOCK_THRESHOLD_PX) return;
      if (dx > dy * HORIZONTAL_BIAS) {
        lockedAxis = "x";
        lenis.stop();
      } else {
        lockedAxis = "y";
      }
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", resetGesture, { passive: true });
    window.addEventListener("pointercancel", resetGesture, { passive: true });
    window.addEventListener("touchend", resetGesture, { passive: true });
    window.addEventListener("touchcancel", resetGesture, { passive: true });

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", resetGesture);
      window.removeEventListener("pointercancel", resetGesture);
      window.removeEventListener("touchend", resetGesture);
      window.removeEventListener("touchcancel", resetGesture);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
};

export default SmoothScrollProvider;
