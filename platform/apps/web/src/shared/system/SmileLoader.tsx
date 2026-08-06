"use client";

import React, { useEffect, useRef } from "react";

export const SWING_PERIOD = 1.6;

interface SmileLoaderProps {
  className?: string;
}

/**
 * Reusable smile pendulum loader: a 96° arc (Digikala/Amazon style smile)
 * with a ball that swings along it with harmonic motion — speed is zero at
 * the two ends and maximum at the bottom.
 */
export default function SmileLoader({ className = "w-40 h-24 sm:w-48 sm:h-28" }: SmileLoaderProps) {
  const ballRef = useRef<SVGCircleElement>(null);
  const rafRef = useRef(0);
  const t0Ref = useRef<number | null>(null);

  useEffect(() => {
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
  }, []);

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
          className="text-gray-300 dark:text-gray-700"
        />
        {/* Ball swinging along the arc */}
        <circle
          ref={ballRef}
          cx="100"
          cy="100"
          r="9"
          className="fill-indigo-500 dark:fill-indigo-400"
          style={{ filter: "drop-shadow(0 0 12px rgba(99,102,241,0.55))" }}
        />
      </svg>
    </div>
  );
}