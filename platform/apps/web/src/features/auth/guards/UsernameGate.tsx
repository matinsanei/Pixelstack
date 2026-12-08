'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useAuth } from '@/core/providers/AuthContext';

/**
 * UsernameGate — enforces mandatory handle selection for every login method
 * (Google OAuth, password, OTP, register). Mounted once around `{children}`
 * inside AuthProvider so the whole app is covered.
 *
 * Redirects to `/{locale}/complete-profile` when the session user explicitly
 * has no platform handle (`hasUsername === false` from GET /api/auth/me).
 * Strict `=== false` (not falsy): legacy cached sessions without the field
 * must never trigger a redirect loop.
 *
 * Exempt surfaces: the claim page itself and all /auth/* flows (login, OTP,
 * callback, verify) — redirecting there would trap the user.
 */
const GATE_EXEMPT_FRAGMENTS = ['/complete-profile', '/auth'];

export function UsernameGate({ children }: { children: React.ReactNode }) {
  const { user, accessToken, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const redirectedRef = useRef(false);

  const exempt = GATE_EXEMPT_FRAGMENTS.some((fragment) => pathname.includes(fragment));

  useEffect(() => {
    if (isLoading) return;
    // Signed out (or session still resolving) — AuthGuard's job, not ours.
    if (!accessToken || !user) {
      redirectedRef.current = false;
      return;
    }
    if (user.hasUsername !== false) {
      redirectedRef.current = false;
      return;
    }
    if (exempt || redirectedRef.current) return;
    redirectedRef.current = true;
    router.replace(`/${locale}/complete-profile`);
  }, [isLoading, accessToken, user, exempt, router, locale]);

  return <>{children}</>;
}
