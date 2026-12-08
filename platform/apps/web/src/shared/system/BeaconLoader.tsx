'use client';

import React from 'react';
import Icon from '@/shared/ui/AppIcon';

/**
 * BeaconLoader — the platform brand loader: a pulsing beacon that echoes
 * rings (sonar) around an accent-gradient tile with the paper-plane glyph.
 *
 * Pure CSS keyframes (opacity/scale only → compositor, GPU-cheap, no rAF
 * loop like the previous smile-pendulum), so it performs identically on
 * old devices. Size via the `size` prop; colors come from the platform
 * design tokens (--color-active family), not hard-coded grays.
 */
export default function BeaconLoader({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'lg' ? 'h-32' : size === 'md' ? 'h-24' : 'h-16';
  const tile = size === 'lg' ? 56 : size === 'md' ? 44 : 36;

  return (
    <div
      aria-label="Loading"
      role="status"
      className={`relative flex w-full items-center justify-center ${dims}`}
    >
      {/* Echo rings */}
      {([0, 0.55, 1.1] as const).map((delay) => (
        <span
          key={delay}
          aria-hidden
          className="absolute rounded-full border-2"
          style={{
            width: tile,
            height: tile,
            borderColor: 'var(--color-active)',
            animation: `beacon-echo 1.9s var(--ease-out-expo) ${delay}s infinite`,
          }}
        />
      ))}

      {/* Center tile — gradient mark */}
      <span
        className="relative z-10 flex items-center justify-center rounded-[14px]"
        style={{
          width: tile,
          height: tile,
          background: 'var(--gradient-active)',
          boxShadow: '0 6px 26px var(--color-active-glow)',
          animation: 'beacon-bob 1.9s var(--ease-spring) infinite',
        }}
      >
        <Icon
          name="Send"
          size={Math.round(tile * 0.5)}
          color="#ffffff"
          weight="fill"
        />
      </span>

      {/* Keyframes are self-contained so any surface (splash, route-level
          loading) can drop this in without importing extra CSS. */}
      <style>{`
        @keyframes beacon-echo {
          0% { transform: scale(1); opacity: 0.5; }
          70% { transform: scale(2.1); opacity: 0; }
          100% { transform: scale(2.1); opacity: 0; }
        }
        @keyframes beacon-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
      `}</style>
    </div>
  );
}
