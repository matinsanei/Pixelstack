/**
 * Lazy Loaded Particles Background
 * 
 * Three.js is ~600KB - only load when needed
 * This wrapper provides:
 * - Dynamic import with loading state
 * - Suspense boundary for SSR safety
 * - Fallback gradient background
 */

'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';

// ✅ Lazy load Three.js only when this component is used
const ParticlesBackgroundDynamic = dynamic(
  () => import('./ParticlesBackground'),
  {
    loading: () => (
      <div className="fixed inset-0 -z-10 bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900 animate-pulse" />
    ),
    ssr: false, // Don't render on server (Three.js needs browser APIs)
  }
);

export default function ParticlesBackgroundLazy() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 -z-10 bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900" />
      }
    >
      <ParticlesBackgroundDynamic />
    </Suspense>
  );
}
