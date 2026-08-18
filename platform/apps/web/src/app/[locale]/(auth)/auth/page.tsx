"use client";

import React, { useState, useCallback, memo } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import api from '@/services/api';
import toast from 'react-hot-toast';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';
import { useTranslations, useLocale } from 'next-intl';
import { useCountdown } from '@/shared/hooks/useCountdown';
import { extractErrorPayload, hasCooldown } from '@/shared/auth/auth-error';
import { FiAlertCircle } from 'react-icons/fi';

type AuthStep = 'input' | 'awaiting_otp';

const SkeletonForm = memo(() => (
  <div className="space-y-6 animate-pulse w-full">
    <div className="h-12 bg-gray-200 dark:bg-[#18181f] rounded-xl w-full"></div>
    <div className="h-12 bg-gray-200 dark:bg-[#18181f] rounded-xl w-full"></div>
  </div>
));
SkeletonForm.displayName = 'SkeletonForm';

const OtpForm = dynamic(() => import('@/shared/forms/OtpForm'), {
  loading: () => <SkeletonForm />,
});

const UnifiedAuthPage: React.FC = () => {
  const t = useTranslations('auth.authPage');
  const locale = useLocale();
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;

  const highlights = [
    {
      title: branding.authHighlights.secure.title || t('secureAuth'),
      desc: branding.authHighlights.secure.description || t('enterpriseSecurity'),
    },
    {
      title: branding.authHighlights.performance.title || t('fastReliable'),
      desc: branding.authHighlights.performance.description || t('builtForPerformance'),
    },
    {
      title: branding.authHighlights.support.title || t('support247'),
      desc: branding.authHighlights.support.description || t('hereToHelp'),
    },
  ];

  const [identifier, setIdentifier] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState<AuthStep>('input');
  const [isLoading, setIsLoading] = useState(false);
  const [initiateError, setInitiateError] = useState<string | null>(null);
  const [resendAfter, setResendAfter] = useState(0);
  const { seconds: cooldown, start: startCooldown, active: cooldownActive } = useCountdown(0);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (cooldownActive) return;

      if (!identifier) {
        return toast.error(t('enterEmailPhone'));
      }

      setIsLoading(true);
      setInitiateError(null);
      try {
        const res = await api.post('/api/auth/initiate', { identifier, rememberMe });
        // Server returns the send cooldown so the OTP resend timer starts at
        // the exact value (150s base, growing per attempt).
        const retryAfter = Number(res.data?.retryAfter) || 0;
        setResendAfter(retryAfter);
        setStep('awaiting_otp');
      } catch (error) {
        const payload = extractErrorPayload(error);
        if (hasCooldown(payload)) {
          startCooldown(payload.retryAfter!);
          setInitiateError(t('rateLimited', { seconds: payload.retryAfter! }));
        } else if (payload.statusCode === 404) {
          setInitiateError(t('userNotFound'));
        } else {
          setInitiateError(payload.message || t('errorOccurred'));
        }
      } finally {
        setIsLoading(false);
      }
    },
    [identifier, rememberMe, cooldownActive, startCooldown, t]
  );

  const renderContent = () => {
    switch (step) {
      case 'awaiting_otp':
        return (
          <div className="animate-fadeInUp">
            <OtpForm identifier={identifier} initialRetryAfter={resendAfter} />
            <button
              onClick={() => setStep('input')}
              className="mt-4 sm:mt-6 text-sm text-purple-400 hover:underline font-medium"
            >
              {t('backToLogin')}
            </button>
          </div>
        );

      case 'input':
      default:
        return (
          <div className="animate-fadeInUp">
            <div className="text-center mb-5 sm:mb-6 animate-fadeInUp">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1 sm:mb-2">
                {t('welcomeBack')}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                {t('signInDescription')}
              </p>
            </div>

            {initiateError && (
              <div
                role="alert"
                className="mb-4 sm:mb-5 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 rounded-xl text-sm text-red-600 dark:text-red-300 animate-shake flex items-start gap-2.5"
              >
                <FiAlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{initiateError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                <label
                  htmlFor="identifier"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t('emailOrPhone')}
                </label>
                <input
                  id="identifier"
                  type="text"
                  dir="ltr"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t('emailPhonePlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-[#18181f]
                           border border-gray-200 dark:border-white/10
                           text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500
                           focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
                           hover:border-gray-300 dark:hover:border-white/20
                           transition-all duration-200 text-sm"
                  required
                  autoFocus
                />
              </div>

              <div className="flex items-center animate-slideUp" style={{ animationDelay: '0.1s' }}>
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 dark:border-white/10 rounded bg-transparent transition-all duration-200"
                />
                <label htmlFor="remember" className="ms-2 block text-sm text-gray-700 dark:text-gray-300">
                  {t('rememberMe')}
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl py-2.5 px-4 bg-purple-600 hover:bg-purple-700
                         text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)]
                         active:scale-[0.98]
                         transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm animate-slideUp"
                style={{ animationDelay: '0.15s' }}
                disabled={isLoading || cooldownActive}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    {t('sending')}
                  </span>
                ) : cooldownActive ? (
                  t('rateLimited', { seconds: cooldown })
                ) : (
                  t('continue')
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

            <div className="mt-5 sm:mt-6 text-center animate-fadeIn" style={{ animationDelay: '0.3s' }}>
              <Link
                href="/auth/login"
                className="text-sm text-purple-400 hover:underline font-medium"
              >
                {t('signInWithPassword')}
              </Link>
            </div>
          </div>
        );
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
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fadeInUp { animation: fadeInUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideUp { animation: slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-fadeIn { animation: fadeIn 0.5s ease both; }
        .animate-scaleIn { animation: scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#0c0c0e]">
        <img
          src="/images/auth-bg.jpg"
          alt={t('authBg')}
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-gray-200">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-300 hover:text-purple-300 transition-colors duration-200"
            >
              <FiArrowLeft size={20} className="rtl:hidden" />
              <FiArrowRight size={20} className="ltr:hidden" />
              <span className="font-semibold">{t('backToHome')}</span>
            </Link>
          </div>

          <div className="max-w-md">
            <div className="flex items-center gap-3 mb-6">
              <Logo showText={false} size={56} />
              <span className="text-4xl font-bold text-white">
                {companyName}
              </span>
            </div>
            <p className="text-xl text-gray-300 leading-relaxed">
              {t('brandTagline')}
            </p>

            <div className="mt-12 space-y-5">
              {highlights.map((h, i) => (
                <div key={i} className="flex flex-col gap-1 animate-slideUp" style={{ animationDelay: `${0.1 + i * 0.1}s` }}>
                  <div className="font-semibold text-white">{h.title}</div>
                  <div className="text-sm text-gray-300">{h.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm text-gray-500">
            © {new Date().getFullYear()} {companyName}. {t('allRightsReserved')}
          </div>
        </div>
      </div>

      {/* Right side – form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]">
        <div className="w-full max-w-sm sm:max-w-md">
          <div className="lg:hidden mb-6 sm:mb-8 flex flex-col items-center text-center">
            <Logo showText={false} size={48} />
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">{t('brandTagline')}</p>
          </div>

          <div className="bg-white dark:bg-[#141419] rounded-2xl shadow-[0_0_35px_rgba(99,102,241,0.1)] p-5 sm:p-6 border border-gray-200 dark:border-white/10">
            {renderContent()}
          </div>

          <div className="mt-5 sm:mt-6 text-center text-sm text-gray-500 animate-fadeIn" style={{ animationDelay: '0.35s' }}>
            <p className="text-sm">
              {t('dontHaveAccount')}{' '}
              <Link href="/auth/register" className="text-purple-600 dark:text-purple-400 hover:underline font-medium">
                {t('signUp')}
              </Link>
            </p>
            <div className="mt-3 sm:mt-4 flex items-center justify-center gap-4 sm:gap-6">
              <Link href="/privacy" className="hover:text-gray-900 dark:hover:text-white transition-colors text-xs sm:text-sm">
                {t('privacy')}
              </Link>
              <Link href="/terms" className="hover:text-gray-900 dark:hover:text-white transition-colors text-xs sm:text-sm">
                {t('terms')}
              </Link>
              <Link href="/help" className="hover:text-gray-900 dark:hover:text-white transition-colors text-xs sm:text-sm">
                {t('help')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default memo(UnifiedAuthPage);
