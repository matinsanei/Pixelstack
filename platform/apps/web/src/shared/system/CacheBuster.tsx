'use client';

import { useEffect, useState } from 'react';

/**
 * CacheBuster Component
 *
 * This component ensures client-side cache invalidation when a new
 * application version is deployed. **Build-ID based** (Git issue
 * vercel/next.js#91872 / PR #100013): a tab left open across a deploy keeps
 * running the OLD client router — every RSC request it sends then fails
 * until the tab hard-reloads once (rendered as that "flickering splash" on
 * /feed and broken 502 `_rsc` prefetches in the network log).
 *
 * Flow (once per tab per build):
 *   1. fetch the build id the SERVER is actually running
 *   2. compare with the id stored in localStorage
 *   3. differ → clear caches, unregister stray service workers, reload ONCE
 *      (per-tab handing: `ps_reload_for_<id>` guard survives the reload)
 *
 * The old NEXT_PUBLIC_APP_VERSION mechanism is retired — it was a build
 * constant that never actually changed value, so this component was inert.
 */

export function CacheBuster() {
  const [showNotification, setShowNotification] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const checkVersion = async () => {
      try {
        const res = await fetch('/api/build-id', {
          cache: 'no-store',
          credentials: 'omit',
        });
        const { v: buildId } = await res.json().catch(() => ({ v: null }));
        if (cancelled || !buildId) return;

        const storedId = localStorage.getItem('ps_build_id');

        if (storedId && storedId !== buildId) {
          // Rolling guard: this exact tab must never bounce twice for the
          // same build id (would crash-loop on a non-updating deploy).
          const guardKey = `ps_reload_for_${buildId}`;
          if (sessionStorage.getItem(guardKey)) {
            localStorage.setItem('ps_build_id', buildId);
            return;
          }
          sessionStorage.setItem(guardKey, '1');

          // Clear Cache API entries
          if ('caches' in window) {
            const cacheNames = await caches.keys();
            await Promise.all(
              cacheNames.map((cacheName) => caches.delete(cacheName)),
            );
          }

          // Unregister all Service Worker instances — EXCEPT the push
          // worker (/sw.js). Push delivery depends on its registration;
          // bootstrap re-registers + updates it after reload, and purging
          // it here would orphan server-side subscriptions (410s/duplicates).
          if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            const stale = registrations.filter(
              (reg) => reg.active?.scriptURL?.endsWith('/sw.js') !== true,
            );
            await Promise.all(stale.map((reg) => reg.unregister()));
          }

          localStorage.setItem('ps_build_id', buildId);
          setShowNotification(true);
          setTimeout(() => {
            window.location.reload();
          }, 1200);
        } else if (!storedId) {
          // First-time initialization
          localStorage.setItem('ps_build_id', buildId);
        }
      } catch (error) {
        // Never let a probe failure loop this component.
      }
    };

    checkVersion();
    return () => {
      cancelled = true;
    };
  }, []);

  // Render update notification
  if (showNotification) {
    return (
      <div className="fixed top-4 right-4 left-4 z-[9999] animate-in slide-in-from-top duration-300">
        <div className="bg-zinc-900 text-white rounded-lg shadow-lg p-4 max-w-md mx-auto">
          <div className="flex items-center gap-3">
            <div className="animate-spin">
              <svg
                className="w-5 h-5"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Updating…</p>
              <p className="text-sm opacity-90">A new version is being loaded</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
