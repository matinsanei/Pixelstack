"use client";

import React, { useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowLeft, FiUser, FiCheckCircle } from 'react-icons/fi';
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
        '/auth/complete-profile',
        { username: usernameValue },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-device-id': deviceId,
          },
        }
      );

      await login(response.data.accessToken);
      toast.success(t('success'));
      router.replace('/dashboard');
    } catch (error: unknown) {
      const err = error as ApiError;
      toast.error(err.response?.data?.message || t('error'));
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
    <main className="min-h-screen flex" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      {/* Left Side - Image */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#0c0c0e]">
        <Image
          src="/images/auth-bg.jpg"
          alt="Complete profile background"
          fill
          className="object-cover opacity-0 dark:opacity-80"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />

        {/* Overlay Content */}
        <div className="relative z-10 flex flex-col justify-between p-12 text-gray-200">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 text-gray-300 hover:text-purple-300 transition-colors">
              <FiArrowLeft size={20} />
              <span className="font-semibold">{t('backToHome')}</span>
            </Link>
            <div className="mt-8 flex items-center gap-3">
              <Logo showText={false} size={48} />
              <span className="text-3xl font-bold text-white">{companyName}</span>
            </div>
          </div>

          <div className="max-w-md">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white/60 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 rounded-full mb-6">
              <FiUser size={40} className="text-indigo-500 dark:text-gray-300" />
            </div>
            <h1 className="text-5xl font-bold mb-6 leading-tight text-white">
              {t('almostThere')}
            </h1>
            <p className="text-xl text-gray-300 leading-relaxed">
              {t('stepHint')}
            </p>

            <div className="mt-12 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/60 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} className="text-indigo-500 dark:text-gray-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">{t('featureUsername')}</div>
                  <div className="text-sm text-gray-300">{t('featureUsernameDesc')}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/60 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} className="text-indigo-500 dark:text-gray-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">{t('featureAccess')}</div>
                  <div className="text-sm text-gray-300">{t('featureAccessDesc')}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/60 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} className="text-indigo-500 dark:text-gray-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">{t('featureFeatures')}</div>
                  <div className="text-sm text-gray-300">{t('featureFeaturesDesc')}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-sm text-gray-500">
            © {new Date().getFullYear()} {companyName}. {t('allRightsReserved')}
          </div>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]">
        <div className="w-full max-w-md">
          {/* Mobile Brand */}
          <div className="lg:hidden mb-8 flex flex-col items-center text-center">
            <Logo showText={false} size={48} />
            <h1 className="mt-3 text-3xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">{t('almostThere')}</p>
          </div>

          {/* Form Card */}
          <div className="bg-white dark:bg-[#141419] rounded-2xl shadow-[0_0_35px_rgba(99,102,241,0.1)] p-8 border border-gray-200 dark:border-white/10">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 dark:bg-purple-900/30 rounded-full mb-4">
                <FiUser size={32} className="text-purple-600 dark:text-purple-400" />
              </div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">{t('title')}</h2>
              <p className="text-gray-500 dark:text-gray-400">
                {t('chooseUsernameDesc')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('usernameLabel')}
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t('usernamePlaceholder')}
                  className="w-full px-4 py-3 rounded-xl bg-gray-100 dark:bg-[#18181f]
                           border border-gray-200 dark:border-white/10
                           text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500
                           focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
                           transition-all"
                  autoFocus
                />
                <p className="mt-2 text-xs text-gray-500">
                  {t('usernameHint')}
                </p>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl py-3 px-4 bg-purple-600 hover:bg-purple-700
                         text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)]
                         transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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

              <div className="text-center">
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

          {/* Footer Links */}
          <div className="mt-8 text-center text-sm text-gray-500">
            <div className="flex items-center justify-center gap-6">
              <Link href="/privacy" className="text-purple-600 dark:text-purple-400 hover:underline font-medium transition-colors">
                {t('privacy')}
              </Link>
              <Link href="/terms" className="text-purple-600 dark:text-purple-400 hover:underline font-medium transition-colors">
                {t('terms')}
              </Link>
              <Link href="/help" className="text-purple-600 dark:text-purple-400 hover:underline font-medium transition-colors">
                {t('help')}
              </Link>
            </div>
          </div>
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