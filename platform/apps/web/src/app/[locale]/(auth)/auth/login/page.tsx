'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { FiAward, FiTruck, FiHeadphones, FiArrowLeft, FiArrowRight, FiEye, FiEyeOff, FiMail, FiSmartphone } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import { useShop } from '@/core/providers/ShopContext';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';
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
  const canPassword = (shop.settings.authMethods ?? ['otp', 'email']).includes('password');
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
        if (typeof window !== 'undefined') {
          window.location.href = '/auth/login?cleared=true';
        }
        return;
      }
    }

    // Auto-redirect valid, non-bounced sessions
    if (accessToken) {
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
      className="h-screen flex flex-col lg:flex-row overflow-y-auto relative bg-white dark:bg-[#101015]"
      dir={locale === "fa" ? "rtl" : "ltr"}
    >
      {/* Brand atmosphere — same token system as feed/auth/error surfaces */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(700px 360px at 70% -10%, var(--color-active-soft), transparent 70%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.14] dark:opacity-[0.10]"
        style={{
          backgroundImage:
            'radial-gradient(circle, color-mix(in srgb, currentColor 18%, transparent) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(700px 500px at 50% 30%, black, transparent)',
        }}
      />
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

      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative h-full p-8 bg-transparent dark:bg-[#111116]">
        <div className="relative flex-1 overflow-hidden rounded-3xl">
          <img
            src="/images/auth-bg.webp"
            alt={t('backToHome')}
            className="absolute inset-0 w-full h-full object-cover mix-blend-multiply dark:mix-blend-normal"
          />
          <div className="absolute inset-0 dark: dark:from-[#111116]/80 dark:via-[#111116]/40 dark:to-[#111116]/90" />

          <div className="relative z-10 flex h-full p-10 text-white items-center">
            <div className="max-w-md space-y-5 rounded-2xl bg-white/10 p-5 backdrop-blur-md border border-white/20">
              {[
                {
                  icon: FiAward,
                  title: t('qualityTitle'),
                  desc: t('qualityDesc'),
                },
                {
                  icon: FiTruck,
                  title: t('deliveryTitle'),
                  desc: t('deliveryDesc'),
                },
                {
                  icon: FiHeadphones,
                  title: t('supportTitle'),
                  desc: t('supportDesc'),
                },
              ].map((h, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 animate-slideUp"
                  style={{ animationDelay: `${0.1 + i * 0.1}s` }}
                >
                  <div className="mt-0.5 shrink-0 flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 border border-white/20 text-white">
                    <h.icon size={18} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="font-semibold text-white text-right ltr:text-left">{h.title}</div>
                    <div className="text-sm text-gray-300 leading-relaxed text-right ltr:text-left">{h.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right side – form container */}
      <div className="w-full lg:w-1/2 lg:h-full flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile brand + back link */}
          <div className="lg:hidden mb-6 flex flex-col items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-zinc-900 dark:hover:text-zinc-300 transition-colors text-sm self-start"
            >
              <FiArrowLeft size={16} className="rtl:hidden" />
              <FiArrowRight size={16} className="ltr:hidden" />
              {t('backToHome')}
            </Link>
            <div className="mt-4 flex items-center gap-3">
              <Logo showText={false} size={44} />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('description')}</p>
          </div>

          {/* Desktop back link */}
          <div className="hidden lg:flex m-4 w-full items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors duration-200"
            >
              <FiArrowLeft size={18} className="rtl:hidden" />
              <FiArrowRight size={18} className="ltr:hidden" />
              <span className="font-semibold">{t('backToHome')}</span>
            </Link>
          </div>

          {/* Desktop brand */}
          <div className="hidden lg:flex mb-8 flex-col items-center text-center">
            <Logo showText={false} size={56} />
            <h1 className="mt-3 text-3xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
          </div>

          {canPassword ? (
          <div className="rounded-3xl shadow-[0_10px_35px_rgba(0,0,0,0.08)] bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 sm:p-8">
            <div className="mb-6 animate-fadeInUp">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                  {t('signInTitle')}
                </h2>
                <span className="flex items-center gap-2 text-xs sm:text-sm text-gray-400 dark:text-gray-500 shrink-0">
                  <span className="hidden sm:inline text-gray-300 dark:text-gray-600">|</span>
                  <Link
                    href="/auth"
                    className="text-zinc-700 dark:text-white hover:underline font-medium whitespace-nowrap"
                  >
                    {t('loginWithOtp')}
                  </Link>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-2">
                {t('enterCredentials')}
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 rounded-xl text-sm text-red-600 dark:text-red-300 animate-shake">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                <label
                  htmlFor="email"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
                >
                  {t('emailLabel')}
                </label>
                <div className="relative">
                  <div className="absolute top-1/2 -translate-y-1/2 rtl:right-3.5 left-3.5 rtl:left-auto flex items-center gap-1.5 text-gray-400 dark:text-gray-500 pointer-events-none">
                    <FiMail size={15} />
                    <span className="text-gray-300 dark:text-gray-600">|</span>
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
                    className="w-full py-2.5 pl-20 pr-3.5 rtl:pl-3.5 rtl:pr-20 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[var(--color-active)] focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                  />
                </div>
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.1s' }}>
                <label
                  htmlFor="password"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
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
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[var(--color-active)] focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-zinc-400 transition-colors duration-200 active:scale-90"
                  >
                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || cooldownActive}
                className="w-full mt-1 rounded-xl py-2.5 px-4 text-white font-semibold hover:brightness-105 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm animate-slideUp"
                style={{
                  background: 'var(--gradient-active)',
                  boxShadow: '0 8px 24px var(--color-active-glow)',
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

            <div className="mt-8 space-y-4">
              <div className="flex items-center animate-fadeIn" style={{ animationDelay: '0.2s' }}>
                <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
                <span className="px-4 text-sm text-gray-500 dark:text-gray-400">{t('or')}</span>
                <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.25s' }}>
                <GoogleLoginButton />
              </div>
            </div>
          </div>
          ) : (
            <div className="rounded-3xl shadow-[0_10px_35px_rgba(0,0,0,0.08)] bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 sm:p-8 text-center">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {t('signInTitle')}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-gray-500 dark:text-gray-400 mt-2 mb-6">
                {t('methodDisabled')}
              </p>
              <Link
                href="/auth"
                className="text-zinc-700 dark:text-white hover:underline font-medium whitespace-nowrap text-sm"
              >
                {t('loginWithOtp')}
              </Link>
            </div>
          )}

          <div className="mt-6 text-center text-sm text-gray-500 animate-fadeIn" style={{ animationDelay: '0.35s' }}>
            {t('noAccount')}{' '}
            <Link
              href="/auth/register"
              className="text-zinc-500 hover:underline font-medium"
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
                className="text-xs font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 underline underline-offset-4"
              >
                Continue with a demo account (mock mode, no backend)
              </button>
            </div>
          )}

          <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-600">
            © 2026 {companyName}. {t('allRightsReserved')}
          </p>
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