'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { useAuth } from '@/core/providers/AuthContext';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || ''
    : process.env.API_BASE_URL || 'http://custom-api:3000';

/**
 * Google OAuth callback bridge.
 *
 * The backend validates the Google code, creates the session and sets the
 * httpOnly access/refresh cookies on the API domain, then redirects here
 * (FRONTEND_URL/auth/callback, localized by the middleware).
 *
 * This page:
 *   1. POSTs to /api/auth/refresh with credentials — the API-domain
 *      refreshToken cookie is sent cross-origin and an access token returned.
 *   2. Mirrors that token into the frontend-domain `session-token` cookie via
 *      the web BFF so SSR (getServerSession) recognizes the session.
 *   3. Redirects to the dashboard.
 */
export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.callback');
  const { login } = useAuth();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const fail = () => router.replace(`/${locale}/auth?error=google-failed-session`);

    (async () => {
      try {
        const refreshRes = await fetch(`${API_URL}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        const refreshData = await refreshRes.json().catch(() => ({}));
        const accessToken = refreshData?.accessToken;

        if (!refreshRes.ok || !accessToken) {
          fail();
          return;
        }

        // Mirror the token: a failed session write must abort login instead
        // of landing on the dashboard with a half-built session.
        const sessionRes = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken }),
        });
        if (!sessionRes.ok) {
          fail();
          return;
        }

        // Populate client auth state (user, API headers) like the other
        // flows. Throws if the token is rejected — treat as failed login.
        await login(accessToken);

        // Hard navigation (not router.replace): forces full SSR rehydration
        // so navbar, username and guards all agree on the new session.
        // Client-side transitions alone leave stale logged-out UI behind.
        window.location.assign(`/${locale}/dashboard`);
      } catch {
        fail();
      }
    })();
  }, [router, locale, login]);

  return (
    <main
      className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]"
      dir={locale === 'fa' ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-12 w-12">
          <div className="absolute inset-0 animate-spin rounded-full border-4 border-gray-200 dark:border-white/10 border-t-purple-600" />
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('loading')}</p>
      </div>
    </main>
  );
}