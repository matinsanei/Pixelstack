'use client';

import { useEffect, useState } from 'react';

/**
 * CacheBuster Component
 *
 * This component ensures client-side cache invalidation when a new application
 * version is deployed. It compares the stored version in localStorage with the
 * current build version. If they differ, it clears:
 *
 * - Browser Cache API
 * - Registered Service Workers
 *
 * After cleanup, it updates the stored version and forces a reload.
 */
export function CacheBuster() {
  const [showNotification, setShowNotification] = useState(false);
  const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '1.0.2';

  useEffect(() => {
    const checkVersion = async () => {
      try {
        const storedVersion = localStorage.getItem('app_version');

        // Version mismatch → clear all caches
        if (storedVersion && storedVersion !== APP_VERSION) {
          console.log('App version changed. Clearing caches...');

          // Clear Cache API entries
          if ('caches' in window) {
            const cacheNames = await caches.keys();
            await Promise.all(cacheNames.map(cacheName => caches.delete(cacheName)));
            console.log('Cache API cleared');
          }

          // Unregister all Service Worker instances
          if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registrations.map(reg => reg.unregister()));
            console.log('Service Workers unregistered');
          }

          // Save new version
          localStorage.setItem('app_version', APP_VERSION);

          // Display update notification
          setShowNotification(true);

          // Reload page after 2 seconds
          setTimeout(() => {
            window.location.reload();
          }, 2000);
        } else {
          // First-time initialization
          if (!storedVersion) {
            localStorage.setItem('app_version', APP_VERSION);
          }
        }
      } catch (error) {
        console.error('Error checking app version:', error);
      }
    };

    checkVersion();
  }, [APP_VERSION]);

  // Render update notification
  if (showNotification) {
    return (
      <div className="fixed top-4 right-4 left-4 z-[9999] animate-in slide-in-from-top duration-300">
        <div className="bg-blue-600 text-white rounded-lg shadow-lg p-4 max-w-md mx-auto">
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
              <p className="font-semibold">Updating...</p>
              <p className="text-sm opacity-90">A new version is being loaded</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}