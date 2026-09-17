"use client";

import React, { useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiAward, FiArrowLeft, FiArrowRight, FiUser, FiCheckCircle } from 'react-icons/fi';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import toast from 'react-hot-toast';
import api from '@/services/api';
import { useAuth } from '@/core/providers/AuthContext';
import { useTranslations, useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

const CompleteProfileFormContent: React.FC = () => {
  const t = useTranslations('auth.completeProfile');
  const locale = useLocale();
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;
  const [username, setUsername] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { login } = useAuth();

  const submitProfile = useCallback(async (usernameValue: string) => {
    setIsLoading(true);
    try {
      const token = searchParams.get('token');
      if (!token) {
        throw new Error('Profile completion token not found.');
      }

      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post(
        '/api/auth/complete-profile',
        { username: usernameValue },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-device-id': deviceId,
          },
        }
      );

      await login(response.data.accessToken);
      // login() owns SSR session-cookie persistence (single ownership).
      toast.success(t('success'));
      router.replace('/dashboard');
    } catch (error: unknown) {
      const err = error as ApiError;
      toast.error(err.message || t('error'));
      console.error('Complete profile error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [searchParams, router, login, t]);

  const handleSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitProfile(username.trim());
  }, [username, submitProfile]);

  const handleSkip = useCallback(() => {
    submitProfile('');
  }, [submitProfile]);

  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative h-screen p-8 bg-transparent dark:bg-[#111116]">
        <div className="relative flex-1 overflow-hidden rounded-3xl">
          <img
            src="/images/auth-bg.webp"
            alt={t('backToHome')}
            className="absolute inset-0 w-full h-full object-cover mix-blend-multiply dark:mix-blend-normal"
          />
          <div className="absolute inset-0 dark:bg-gradient-to-br dark:from-[#111116]/80 dark:via-[#111116]/40 dark:to-[#111116]/90" />

          <div className="relative z-10 flex h-full p-10 text-white items-center">
            <div className="max-w-md space-y-5 rounded-2xl bg-white/10 p-5 backdrop-blur-md border border-white/20">
              {[
                { icon: FiUser, title: t('featureUsername'), desc: t('featureUsernameDesc') },
                { icon: FiCheckCircle, title: t('featureAccess'), desc: t('featureAccessDesc') },
                { icon: FiAward, title: t('featureFeatures'), desc: t('featureFeaturesDesc') },
              ].map((h, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3"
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

      {/* Right side - form */}
      <div className="w-full lg:w-1/2 lg:h-screen flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile back link + brand */}
          <div className="lg:hidden mb-6 flex flex-col items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-300 transition-colors duration-200 text-sm self-start"
            >
              <FiArrowLeft size={16} className="rtl:hidden" />
              <FiArrowRight size={16} className="ltr:hidden" />
              {t('backToHome')}
            </Link>
            <div className="mt-4 flex items-center gap-3">
              <Logo showText={false} size={44} />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
            </div>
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
          <div className="hidden lg:flex mb-6 items-center justify-center gap-3 text-center">
            <Logo showText={false} size={44} />
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
          </div>

          {/* Form Card */}
          <div className="bg-white dark:bg-[#141419] rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.09)] p-6 sm:p-7 border border-gray-200 dark:border-white/10">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 dark:bg-purple-900/30 rounded-full mb-4">
                <FiUser size={30} className="text-purple-600 dark:text-purple-400" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1">{t('title')}</h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                {t('chooseUsernameDesc')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t('usernamePlaceholder')}
                  aria-label={t('usernameLabel')}
                  className="w-full h-12 px-4 rounded-xl bg-gray-100 dark:bg-[#18181f]
                           border border-gray-200 dark:border-white/10
                           text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500
                           focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
                           hover:border-gray-300 dark:hover:border-white/20 transition-all text-sm"
                  autoFocus
                />
                <p className="mt-2 text-xs text-gray-500">
                  {t('usernameHint')}
                </p>
              </div>

              <button
                type="submit"
                className="w-full h-12 rounded-xl px-4 bg-purple-600 hover:bg-purple-700
                         text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)]
                         active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {t('processing')}
                  </span>
                ) : (
                  t('submit')
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={isLoading}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-purple-400 dark:hover:text-purple-400 font-medium transition-colors"
                >
                  {t('skip')}
                </button>
              </div>
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-600">
            © 2026 {companyName}. {t('allRightsReserved')}
          </p>
        </div>
      </div>
    </main>
  );
};

const CompleteProfilePage: React.FC = () => {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent mx-auto mb-4"></div>
        </div>
      </div>
    }>
      <CompleteProfileFormContent />
    </Suspense>
  );
};

export default CompleteProfilePage;