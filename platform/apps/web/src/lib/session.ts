/**
 * Optimized Server Session Management
 * 
 * Enterprise-grade solution for Next.js App Router:
 * - Uses React cache for session lookup optimization
 * - Supports both static and dynamic rendering
 * - Implements proper cache invalidation
 * - Falls back gracefully for static pages
 */

import { cookies } from 'next/headers';
import { cache } from 'react';

/**
 * Lightweight session for static pages
 * Contains minimal data needed for layout/theme/language
 */
export interface OptimizedSession {
  user?: {
    id: string;
    email: string;
    name: string;
    settings?: {
      language?: string;
      theme?: string;
    };
  };
}

/**
 * Get session from cookies with React cache
 * This ensures session is only fetched once per request
 */
export const getCachedSession = cache(async (): Promise<OptimizedSession | null> => {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('session-token')?.value;
    
    if (!sessionToken) {
      return null;
    }

    // Validate session token with backend
    const response = await fetch(`${process.env.API_BASE_URL || 'http://custom-api:3000'}/api/auth/session`, {
      headers: {
        'Cookie': `session-token=${sessionToken}`,
      },
      // Cache for 60 seconds to reduce backend calls
      next: { revalidate: 60, tags: ['session'] },
    });

    if (!response.ok) {
      return null;
    }

    const session = await response.json();
    return session;
  } catch (error) {
    console.error('Error fetching session:', error);
    return null;
  }
});

/**
 * Get session preferences with defaults
 * Safe for static generation - returns defaults if session unavailable
 */
export async function getSessionPreferences() {
  try {
    const session = await getCachedSession();
    
    return {
      language: session?.user?.settings?.language || 'fa',
      theme: session?.user?.settings?.theme || 'light',
      direction: (session?.user?.settings?.language === 'en' ? 'ltr' : 'rtl') as 'ltr' | 'rtl',
      isAuthenticated: !!session?.user,
    };
  } catch {
    // If session fetch fails (e.g., during static generation), return defaults
    return {
      language: 'fa',
      theme: 'light',
      direction: 'rtl' as const,
      isAuthenticated: false,
    };
  }
}

/**
 * Get optimized session for static pages
 * Returns lightweight session data without forcing dynamic rendering
 */
export async function getOptimizedSession(): Promise<OptimizedSession | null> {
  return getCachedSession();
}

/**
 * Revalidate session cache
 * Call this after login/logout
 */
export async function revalidateSession() {
  'use server';
  const { revalidateTag } = await import('next/cache');
  // Next.js 16: revalidateTag needs second argument (cacheLife profile)
  revalidateTag('session', 'max');
}
