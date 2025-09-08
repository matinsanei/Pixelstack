"use client";

import React, { useMemo } from "react";

const random = (min: number, max: number): number => Math.random() * (max - min) + min;
const PARTICLE_COUNT = 36;

interface Particle {
  left: string;
  size: number;
  animationDelay: string;
  animationDuration: string;
}

const ParticleLoader: React.FC = () => {
  const particles: Particle[] = useMemo(() => {
    return Array.from({ length: PARTICLE_COUNT }).map(() => ({
      left: `${random(-10, 110)}%`,
      size: random(4, 12),
      animationDelay: `${random(0, 10)}s`,
      animationDuration: `${random(6, 13)}s`,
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