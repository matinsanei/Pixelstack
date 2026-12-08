"use client";

import React, { useEffect, useRef } from "react";

export const SWING_PERIOD = 1.6;

interface SmileLoaderProps {
  className?: string;
  /** Park the ball (no rAF loop) — splash fallback under reduced motion. */
  static?: boolean;
  ballColor?: string;
}

/**
 * Reusable smile pendulum loader: a 96° arc
 * with a ball that swings along it with harmonic motion — speed is zero at
 * the two ends and maximum at the bottom.
 *
 * Clean monochromatic enterprise styling (black in light mode, white in dark mode).
 */
export default function SmileLoader({
  className = "w-40 h-24 sm:w-48 sm:h-28",
  static: parked = false,
  ballColor,
}: SmileLoaderProps) {
  const ballRef = useRef<SVGCircleElement>(null);
  const rafRef = useRef(0);
  const t0Ref = useRef<number | null>(null);

  useEffect(() => {
    // Reduced motion: no harmonic sweep — the loader informs by shape alone.
    if (parked || (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      ballRef.current?.setAttribute("cx", "100");
      ballRef.current?.setAttribute("cy", "100");
      return undefined;
    }

    const CX = 100;
    const CY = 0;
    const R = 100;
    const AMP = (Math.PI * 48) / 180; // half of the 96° arc
    const omega = (2 * Math.PI) / SWING_PERIOD;

    const tick = (now: number) => {
      if (t0Ref.current == null) t0Ref.current = now;
      const t = (now - t0Ref.current) / 1000;
      const phi = -(AMP * Math.cos(omega * t)); // -48° (left) -> 0 (bottom) -> +48° (right)
      const x = CX + R * Math.sin(phi);
      const y = CY + R * Math.cos(phi);
      if (ballRef.current) {
        ballRef.current.setAttribute("cx", String(x));
        ballRef.current.setAttribute("cy", String(y));
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
      t0Ref.current = null;
    };
  }, [parked]);

  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 200 120" className="w-full h-full overflow-visible">
        {/* Smile arc (96°) */}
        <path
          d="M 25.7 66.9 A 100 100 0 0 0 174.3 66.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          className="text-zinc-300 dark:text-zinc-700"
        />
        {/* Ball swinging along the arc — monochromatic fill */}
        <circle
          ref={ballRef}
          cx="100"
          cy="100"
          r="9"
          className={ballColor ? "" : "fill-zinc-900 dark:fill-white"}
          style={ballColor ? { fill: ballColor } : undefined}
        />
      </svg>
    </div>
  );
}
