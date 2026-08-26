'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { FiArrowLeft, FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';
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
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { seconds: cooldown, start: startCooldown, active: cooldownActive } = useCountdown(0);

  useEffect(() => {
    if (authLoading) return;
    // Only redirect if token exists AND is not expired (prevents infinite loop with stale cookie)
    if (accessToken && !isJwtExpired(accessToken)) {
      const redirect = searchParams.get('redirect') || '/dashboard';
      router.replace(redirect);
    } else if (accessToken && isJwtExpired(accessToken)) {
      // Stale token — clear it so login form is shown
      fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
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
      const isEmail = email.includes('@');
      const endpoint = isEmail ? `${API_URL}/api/auth/login` : `${API_URL}/api/auth/phone/login`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          isEmail
            ? { email, password }
            : { phone: toEnDigits(email), password, deviceId: getDeviceId() }
        ),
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

      // Set session cookie on frontend domain for SSR
      await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: token }),
      });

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
    <main className="min-h-screen flex" dir={locale === "fa" ? "rtl" : "ltr"}>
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
      {/* Left decorative panel – hidden on mobile */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#0c0c0e]">
        <img
          src="/images/auth-bg.jpg"
          alt={t('backToHome')}
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-gray-200">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-300 hover:text-purple-300 transition-colors"
            >
              <FiArrowLeft size={20} />
              <span className="font-semibold">{t('backToHome')}</span>
            </Link>
            <div className="mt-8 flex items-center gap-3">
              <Logo showText={false} size={48} />
              <span className="text-3xl font-bold text-white">{companyName}</span>
            </div>
          </div>
          <div className="max-w-md">
            <h1 className="text-5xl font-bold mb-6 leading-tight text-white">{t('welcomeBack')}</h1>
            <p className="text-xl text-gray-300 leading-relaxed">
              {t('description')}
            </p>
          </div>
          <p className="text-sm text-gray-500">© {new Date().getFullYear()} {companyName}. {t('allRightsReserved')}</p>
        </div>
      </div>

      {/* Right side – form container */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]">
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile brand + back link */}
          <div className="lg:hidden mb-6 flex flex-col items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-300 transition-colors text-sm self-start"
            >
              <FiArrowLeft size={16} />
              {t('backToHome')}
            </Link>
            <div className="mt-4 flex items-center gap-3">
              <Logo showText={false} size={44} />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('description')}</p>
          </div>

          <div className="rounded-2xl shadow-[0_0_35px_rgba(99,102,241,0.1)] bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 p-5 sm:p-6">
            <div className="text-center mb-5 sm:mb-6 animate-fadeInUp">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1 sm:mb-2">{t('signIn')}</h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                {t('enterCredentials')}
              </p>
            </div>

            {error && (
              <div className="mb-4 sm:mb-5 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 rounded-xl text-sm text-red-600 dark:text-red-300 animate-shake">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                <label
                  htmlFor="email"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t('emailLabel')}
                </label>
                <input
                  id="email"
                  type="text"
                  value={email}
                  autoComplete="email"
                  required
                  dir="ltr"
                  inputMode="email"
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('emailPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                />
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.1s' }}>
                <label
                  htmlFor="password"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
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
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-purple-300 transition-colors duration-200 active:scale-90"
                  >
                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || cooldownActive}
                className="w-full rounded-xl py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm animate-slideUp"
                style={{ animationDelay: '0.15s' }}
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
              <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
              <span className="px-4 text-sm text-gray-500 dark:text-gray-400">{t('or')}</span>
              <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
            </div>

            <div className="animate-slideUp" style={{ animationDelay: '0.25s' }}>
              <GoogleLoginButton />
            </div>

            <div className="mt-4 sm:mt-5 text-center animate-fadeIn" style={{ animationDelay: '0.3s' }}>
              <Link
                href="/auth"
                className="text-sm text-purple-400 hover:underline font-medium"
              >
                {t('emailLinkOrPhone')}
              </Link>
            </div>
          </div>

          <div className="mt-5 sm:mt-6 text-center text-sm text-gray-500 animate-fadeIn" style={{ animationDelay: '0.35s' }}>
            {t('noAccount')}{' '}
            <Link
              href="/auth/register"
              className="text-purple-400 hover:underline font-medium"
            >
              {t('createAccount')}
            </Link>
          </div>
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
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}