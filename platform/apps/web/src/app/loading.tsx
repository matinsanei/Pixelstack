'use client';

import { useEffect, useState } from 'react';

import SmileLoader from '@/shared/system/SmileLoader';

/**
 * Root loading boundary (App Router convention).
 *
 * Shown by the router while a route's RSC payload is being fetched/streamed
 * on each client-side navigation.
 *
 * DELAYED PAINT: Next fires this boundary on EVERY RSC revalidation —
 * including sub-second background refreshes and 502 retry hops that follow a
 * deploy restart. Painting the overlay instantly on those short hops is what
 * produced the "splash flicker" (on mobile it ran 2× back to back). The
 * overlay therefore paints only when a load stays genuinely slow. Transient
 * revalidations resolve below the threshold and never render anything.
 */
export default function Loading() {
  // No paint during the first 600ms of any segment load.
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 600);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div
      aria-label="Loading"
      role="status"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/55 dark:bg-[#000000] backdrop-blur-[2px] animate-in fade-in duration-200"
    >
      <div className="flex items-center justify-center p-3 rounded-2xl bg-white/70 dark:bg-white/5 shadow-xl">
        <SmileLoader className="w-32 h-20" />
      </div>
    </div>
  );
}