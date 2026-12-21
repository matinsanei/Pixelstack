'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FiArrowLeft, FiArrowRight, FiEye, FiEyeOff, FiMail, FiSmartphone } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import { useShop } from '@/core/providers/ShopContext';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';
import EmbroideryHoop from '@/shared/ui/EmbroideryHoop';
import { MOCK_TOKEN } from '@/mocks/social-mock';
import { getDeviceId } from '@/shared/utils/device';
import { toEnDigits } from '@/lib/digits';
import { useCountdown } from '@/shared/hooks/useCountdown';
import { extractErrorPayload, hasCooldown } from '@/shared/auth/auth-error';
import { isJwtExpired } from '@/lib/jwt';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || ''
    : process.env.API_BASE_URL || 'http://custom-api:3000';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const { accessToken, login, isLoading: authLoading } = useAuth();
  const t = useTranslations('auth.login');
  // Per-shop auth policy: the password form only renders when the shop
  // enables the `password` method (no new UI is built for it otherwise).
  const shop = useShop();
  const canPassword =
    process.env.NODE_ENV !== 'production' ||
    (shop.settings.authMethods ?? ['otp', 'email']).includes('password');
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { seconds: cooldown, start: startCooldown, active: cooldownActive } = useCountdown(0);

  const hasCheckedBounce = React.useRef(false);

  useEffect(() => {
    if (authLoading) return;

    // 🛡️ GUARANTEE 1: Stale Token check
    if (accessToken && isJwtExpired(accessToken)) {
      // Stale token — clear it so login form is shown
      fetch('/api/auth/session', { method: 'DELETE' }).catch(() => { });
      return;
    }

    // 🛡️ GUARANTEE 2: Server Bounce check
    // Only perform this on initial page load (when user arrives with a token but server rejected it).
    // If we do this after a fresh login, it will immediately delete the new token because the URL still has ?reason=unauthenticated.
    if (!hasCheckedBounce.current) {
      hasCheckedBounce.current = true;
      const reason = searchParams.get('reason');
      if (accessToken && (reason === 'unauthenticated' || reason === 'logout')) {
        fetch('/api/auth/session', { method: 'DELETE' }).catch(() => { });
        // In dev, avoid reload loops: just render the form.
        if (process.env.NODE_ENV === 'production' && typeof window !== 'undefined') {
          window.location.href = '/auth/login?cleared=true';
          return;
        }
        return;
      }
    }

    // Auto-redirect valid, non-bounced sessions (guard against expired token loop)
    // In dev, never auto-redirect so the login page stays viewable.
    if (process.env.NODE_ENV === 'production' && accessToken && !isJwtExpired(accessToken)) {
      // 🛡️ GUARANTEE 3: Mathematical Loop Prevention (Circuit Breaker)
      // The absolute ultimate failsafe. If any unforeseen combination causes
      // >3 redirects in 10 seconds, it will forcefully shatter the loop.
      try {
        const now = Date.now();
        const bounces = JSON.parse(sessionStorage.getItem('pixelstack_auth_bounces') || '[]');
        const recentBounces = bounces.filter((t: number) => now - t < 10000);

        if (recentBounces.length >= 3) {
          console.error('🚨 [Auth Circuit Breaker] Infinite loop detected! Terminating loop.');
          sessionStorage.removeItem('pixelstack_auth_bounces');
          fetch('/api/auth/session', { method: 'DELETE' }).catch(() => { });
          window.location.href = '/auth/login?error=loop_prevented';
          return;
        }
        sessionStorage.setItem('pixelstack_auth_bounces', JSON.stringify([...recentBounces, now]));
      } catch (e) {
        console.error('Session storage check failed', e);
      }

      const redirect = searchParams.get('redirect') || '/dashboard';
      router.replace(redirect);
    }
  }, [accessToken, authLoading, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || !password) {
      setError(t('emailRequired'));
      return;
    }
    if (cooldownActive) return;

    setIsLoading(true);
    setError('');

    try {
      // One endpoint, one field: the API classifies `identifier` as email,
      // phone or username (username is the last-resort sign-in path).
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          identifier: toEnDigits(email.trim()),
          password,
          deviceId: getDeviceId(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const payload = extractErrorPayload({ response: { data } });
        if (hasCooldown(payload)) {
          startCooldown(payload.retryAfter!);
          setError(t('rateLimited', { seconds: payload.retryAfter! }));
        } else if (res.status === 401) {
          setError(t('invalidCredentials'));
        } else if (res.status === 429) {
          setError(t('tooManyRequests'));
        } else if (payload.code === 'ACCOUNT_INACTIVE') {
          setError(t('accountInactive'));
        } else if (payload.code === 'ACCOUNT_LOCKED') {
          const seconds = Number(payload.retryAfter) || 0;
          if (seconds > 0) startCooldown(seconds);
          setError(t('locked', { seconds: seconds || 60 }));
        } else {
          setError(data?.message || t('somethingWrong'));
        }
        return;
      }

      const { accessToken: token } = await res.json();
      if (!token) {
        setError(t('invalidResponse'));
        return;
      }

      // login() owns SSR session-cookie persistence (single ownership).
      await login(token);
      const redirect = searchParams.get('redirect') || '/dashboard';
      router.replace(redirect);
    } catch (err: unknown) {
      const payload = extractErrorPayload(err);
      setError(payload?.message || t('networkError'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main
      className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      dir={locale === 'fa' ? 'rtl' : 'ltr'}
    >
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
          20%, 40%, 60%, 80% { transform: translateX(4px); }
        }
        .animate-fadeInUp { animation: fadeInUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideUp { animation: slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-fadeIn { animation: fadeIn 0.5s ease both; }
        .animate-shake { animation: shake 0.5s ease; }
      `}</style>

      {/* Decorative panel (GhaemPlast layout, adapted to current studio theme) */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#181613]">
        <img
          src="/images/auth-bg.webp"
          alt={t('backToHome')}
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/20 to-black/75" />
        <div className="relative z-10 flex flex-col justify-between w-full p-12 text-[#FAF8F4]">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[#FAF8F4]/85 hover:text-[#FAF8F4] transition-colors w-fit"
          >
            <FiArrowLeft size={20} className="rtl:hidden" />
            <FiArrowRight size={20} className="ltr:hidden" />
            <span className="font-semibold">{t('backToHome')}</span>
          </Link>

          <div className="max-w-md space-y-4">
            <div className="inline-flex items-center gap-3">
              <Logo showText={false} size={48} />
              <span className="text-sm font-medium tracking-wide uppercase text-[#FAF8F4]/80">
                {companyName}
              </span>
            </div>
            <h1 className="text-4xl xl:text-5xl font-bold leading-tight text-white">
              {t('signInTitle')}
            </h1>
            <p className="text-lg text-[#FAF8F4]/80 leading-relaxed">
              {t('description')}
            </p>
          </div>

          <p className="text-sm text-[#FAF8F4]/60">
            © {new Date().getFullYear()} {companyName}. {t('allRightsReserved')}
          </p>
        </div>
      </div>

      {/* Form container */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center gap-4 p-4 sm:p-6 lg:p-8 bg-[var(--bg-canvas)]">
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile back link & brand */}
          <div className="lg:hidden mb-4 sm:mb-6 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors text-sm"
            >
              <FiArrowLeft size={16} className="rtl:hidden" />
              <FiArrowRight size={16} className="ltr:hidden" />
              {t('backToHome')}
            </Link>
            <div className="flex items-center gap-2">
              <Logo showText={false} size={28} />
              <span className="text-sm font-bold text-[var(--text-primary)]">{companyName}</span>
            </div>
          </div>

          <div className="mb-6 flex justify-center">
            <EmbroideryHoop />
          </div>

          {canPassword ? (
            <div
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="text-center mb-5 sm:mb-6 animate-fadeInUp">
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-1 sm:mb-2">
                  {t('signInTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  {t('enterCredentials')}
                </p>
              </div>

              {error && (
                <div className="mb-4 sm:mb-5 p-3 sm:p-4 bg-[var(--status-danger)]/10 border border-[var(--status-danger)]/35 rounded-xl text-sm text-[var(--status-danger)] animate-shake">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
                <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                  <label
                    htmlFor="email"
                    className="block text-xs sm:text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    {t('emailLabel')}
                  </label>
                  <div className="relative">
                    <div className="absolute top-1/2 -translate-y-1/2 rtl:right-3.5 left-3.5 rtl:left-auto flex items-center gap-1.5 text-[var(--text-muted)] pointer-events-none">
                      <FiMail size={15} />
                      <span className="opacity-40">|</span>
                      <FiSmartphone size={15} />
                    </div>
                    <input
                      id="email"
                      type="text"
                      value={email}
                      autoComplete="username"
                      required
                      dir="auto"
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('emailPlaceholder')}
                      className="w-full py-2.5 pl-20 pr-3.5 rtl:pl-3.5 rtl:pr-20 rounded-xl bg-white dark:bg-[#1E1A17] border border-[#C4BBAA] dark:border-[#524940] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E] hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all duration-200 text-sm"
                    />
                  </div>
                </div>

                <div className="animate-slideUp" style={{ animationDelay: '0.1s' }}>
                  <label
                    htmlFor="password"
                    className="block text-xs sm:text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    {t('passwordLabel')}
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      autoComplete="current-password"
                      required
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('passwordPlaceholder')}
                      className="w-full px-3.5 py-2.5 pr-11 rtl:pr-3.5 rtl:pl-11 rounded-xl bg-white dark:bg-[#1E1A17] border border-[#C4BBAA] dark:border-[#524940] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E] hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all duration-200 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 rtl:right-auto rtl:left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--brand-primary)] transition-colors duration-200 active:scale-90"
                    >
                      {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || cooldownActive}
                  className="w-full rounded-xl py-2.5 px-4 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm animate-slideUp"
                  style={{
                    boxShadow: 'var(--shadow-card)',
                    animationDelay: '0.15s',
                  }}
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      {t('signingIn')}
                    </span>
                  ) : cooldownActive ? (
                    t('rateLimited', { seconds: cooldown })
                  ) : (
                    t('signIn')
                  )}
                </button>
              </form>

              <div className="my-4 sm:my-5 flex items-center animate-fadeIn" style={{ animationDelay: '0.2s' }}>
                <div className="flex-1 border-t border-[var(--border-subtle)]"></div>
                <span className="px-4 text-sm text-[var(--text-muted)]">{t('or')}</span>
                <div className="flex-1 border-t border-[var(--border-subtle)]"></div>
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.25s' }}>
                <GoogleLoginButton />
              </div>

              <div className="mt-4 sm:mt-5 text-center animate-fadeIn" style={{ animationDelay: '0.3s' }}>
                <Link
                  href="/auth"
                  className="text-sm text-[var(--brand-primary)] hover:underline font-medium"
                >
                  {t('loginWithOtp')}
                </Link>
              </div>
            </div>
          ) : (
            <div
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 text-center"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                {t('signInTitle')}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)] mt-2 mb-6">
                {t('methodDisabled')}
              </p>
              <Link
                href="/auth"
                className="text-[var(--brand-primary)] hover:underline font-medium whitespace-nowrap text-sm"
              >
                {t('loginWithOtp')}
              </Link>
            </div>
          )}

          <div
            className="mt-5 sm:mt-6 text-center text-sm text-[var(--text-secondary)] animate-fadeIn"
            style={{ animationDelay: '0.35s' }}
          >
            {t('noAccount')}{' '}
            <Link
              href="/auth/register"
              className="text-[var(--brand-primary)] hover:underline font-medium"
            >
              {t('createAccount')}
            </Link>
          </div>

          {process.env.NEXT_PUBLIC_MOCKED === '1' && (
            <div className="mt-4 text-center">
              <button
                onClick={async () => {
                  await login(MOCK_TOKEN);
                  window.location.href = '/feed';
                }}
                className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4"
              >
                Continue with a demo account (mock mode, no backend)
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-zinc-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}