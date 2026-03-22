"use client";

import React, { useMemo } from "react";

/**
 * Generate a random floating point number within a given range.
 */
const random = (min: number, max: number): number =>
  Math.random() * (max - min) + min;

/**
 * Total number of particles rendered in the loader animation.
 */
const PARTICLE_COUNT = 36;

interface Particle {
  left: string;
  size: number;
  animationDelay: string;
  animationDuration: string;
}

/**
 * ParticleLoader
 *
 * Lightweight animated placeholder used during loading states.
 * Renders floating glowing particles with randomized positions,
 * sizes, delays, and animation durations to create a dynamic effect.
 *
 * Designed to be inexpensive to render and suitable for skeleton UIs
 * or full-screen loading placeholders.
 */
const ParticleLoader: React.FC = () => {
  /**
   * Precompute particle configuration once to avoid
   * recalculating on every render.
   */
  const particles: Particle[] = useMemo(() => {
    return Array.from({ length: PARTICLE_COUNT }).map(() => ({
      left: `${random(-10, 110)}%`, // Allows particles to originate slightly outside viewport
      size: random(4, 12), // Particle diameter in pixels
      animationDelay: `${random(0, 10)}s`, // Staggered animation start
      animationDuration: `${random(6, 13)}s`, // Variation in fall speed
    }));
  }, []);

  return (
    <div className="w-full h-full bg-gray-200 overflow-hidden relative">
      {particles.map((p, i) => (
        <div
          key={i}
          className="absolute top-[-20px] particle-animation"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.animationDelay,
            animationDuration: p.animationDuration,
            background: "white",
            borderRadius: "50%",
            boxShadow: "0 0 8px 2px rgba(255, 255, 255, 0.8)",
          }}
        />
      ))}
    </div>
  );
};

export default ParticleLoader;