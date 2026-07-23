'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { FiArrowLeft, FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations } from 'next-intl';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud'
    : process.env.API_BASE_URL || 'http://custom-api:3000';

type ApiErr = { response?: { data?: { message?: string } }; message?: string };

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, login, isLoading: authLoading } = useAuth();
  const t = useTranslations('auth.login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && accessToken) {
      const redirect = searchParams.get('redirect') || '/dashboard';
      router.replace(redirect);
    }
  }, [accessToken, authLoading, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('Invalid email or password.');
        } else {
          const data = await res.json().catch(() => ({}));
          setError(data?.message || 'Something went wrong. Please try again.');
        }
        return;
      }

      const { accessToken: token } = await res.json();
      if (!token) {
        setError('Authentication response was invalid. Please try again or contact support.');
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
      const apiErr = err as ApiErr;
      setError(apiErr?.response?.data?.message || apiErr?.message || 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex" dir="ltr">
      {/* Left decorative panel – hidden on mobile, unchanged on desktop */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#0c0c0e]">
        <Image
          src="/auth-bg.jpg"
          alt="Authentication background"
          fill
          className="object-cover opacity-80"
          loading="lazy"
          sizes="(min-width: 1024px) 50vw, 0px"
        />
        <div className="absolute inset-0 gradient-place-holder-replacer" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-gray-200">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-gray-300 hover:text-purple-300 transition-colors"
          >
            <FiArrowLeft size={20} />
            <span className="font-semibold">{t('backToHome')}</span>
          </Link>
          <div className="max-w-md">
            <h1 className="text-5xl font-bold mb-6 leading-tight text-white">{t('welcomeBack')}</h1>
            <p className="text-xl text-gray-300 leading-relaxed">
              Sign in to your account to continue shopping
            </p>
          </div>
          <p className="text-sm text-gray-500">© {new Date().getFullYear()} PixelStack. All rights reserved.</p>
        </div>
      </div>

      {/* Right side – form container */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-[#101015]">
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile back link */}
          <div className="lg:hidden mb-4 sm:mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-400 hover:text-purple-300 transition-colors text-sm"
            >
              <FiArrowLeft size={16} />
              Back to home
            </Link>
          </div>

          <div className="rounded-2xl shadow-[0_0_35px_rgba(0,0,0,0.35)] bg-[#141419] border border-white/10 p-5 sm:p-6">
            <div className="text-center mb-5 sm:mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-1 sm:mb-2">{t('signIn')}</h2>
              <p className="text-xs sm:text-sm text-gray-400">
                Enter your credentials to access your account
              </p>
            </div>

            {error && (
              <div className="mb-4 sm:mb-5 p-3 sm:p-4 bg-red-900/20 border border-red-500/40 rounded-xl text-sm text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              {/* EMAIL */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs sm:text-sm font-medium text-gray-300 mb-1"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  autoComplete="email"
                  required
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('emailPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#18181f] border border-white/10 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-sm"
                />
              </div>

              {/* PASSWORD */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-xs sm:text-sm font-medium text-gray-300 mb-1"
                >
                  Password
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
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-[#18181f] border border-white/10 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-purple-300 transition-colors"
                  >
                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                  </button>
                </div>
              </div>

              {/* BUTTON */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-xl py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)] transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm"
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
                    Signing in...
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            <div className="my-4 sm:my-5 flex items-center">
              <div className="flex-1 border-t border-white/10"></div>
              <span className="px-4 text-sm text-gray-400">or</span>
              <div className="flex-1 border-t border-white/10"></div>
            </div>

            <GoogleLoginButton />

            <div className="mt-4 sm:mt-5 text-center">
              <Link
                href="/auth"
                className="text-sm text-purple-400 hover:underline font-medium"
              >
                Sign in with email link or phone
              </Link>
            </div>
          </div>

          <div className="mt-5 sm:mt-6 text-center text-sm text-gray-500">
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