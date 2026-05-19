import React from 'react';
import { Hexagon } from 'lucide-react';

/**
 * Minimal full‑page loading spinner for PixelStack Enterprise.
 * Matches the black/indigo design system used throughout the admin panel.
 */
const LoadingSpinner = () => (
  <div className="min-h-screen bg-black flex items-center justify-center relative overflow-hidden">
    {/* Subtle ambient background */}
    <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

    {/* Spinner container */}
    <div className="relative z-10 flex flex-col items-center gap-6">
      {/* Rotating indigo ring around the Hexagon */}
      <div className="relative">
        {/* Spinning ring */}
        <svg
          className="animate-spin h-16 w-16"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="32"
            cy="32"
            r="28"
            stroke="rgba(99,102,241,0.2)"
            strokeWidth="4"
          />
          <circle
            cx="32"
            cy="32"
            r="28"
            stroke="url(#gradient)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="1 8"
          />
          <defs>
            <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>
          </defs>
        </svg>

        {/* Static Hexagon in the center */}
        <div className="absolute inset-0 flex items-center justify-center">
          <Hexagon className="w-6 h-6 text-indigo-400" />
        </div>
      </div>

      {/* Subtle label */}
      <p className="text-sm text-neutral-500 font-medium tracking-wide animate-pulse">
        Loading…
      </p>
    </div>
  </div>
);

export default LoadingSpinner;