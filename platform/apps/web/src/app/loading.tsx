'use client';

import SmileLoader from '@/shared/system/SmileLoader';

/**
 * Root loading boundary (App Router convention).
 *
 * Shown by the router while a route's RSC payload is being fetched/streamed
 * on each client-side navigation. A light, translucent centered loader with
 * the brand SmileLoader — pretty, but NOT a heavy full-screen splash, so it
 * never turns a navigation into a jarring flash.
 */
export default function Loading() {
  return (
    <div
      aria-label="Loading"
      role="status"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/55 dark:bg-[#0c0c0e]/55 backdrop-blur-[2px]"
    >
      <div className="flex items-center justify-center p-3 rounded-2xl bg-white/70 dark:bg-white/5 shadow-xl">
        <SmileLoader className="w-28 h-16 sm:w-36 sm:h-20" />
      </div>
    </div>
  );
}