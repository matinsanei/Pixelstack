"use client";

import React, { useState, useCallback, memo } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { FiCheckCircle, FiArrowLeft } from 'react-icons/fi';
import api from '@/services/api';
import toast from 'react-hot-toast';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations, useLocale } from 'next-intl';

type AuthStep = 'input' | 'submitted_email' | 'awaiting_otp';
type ApiError = { response?: { data?: { message?: string } } };

const SkeletonForm = memo(() => (
  <div className="space-y-6 animate-pulse w-full">
    <div className="h-12 bg-[#18181f] rounded-xl w-full"></div>
    <div className="h-12 bg-[#18181f] rounded-xl w-full"></div>
  </div>
));
SkeletonForm.displayName = 'SkeletonForm';

const OtpForm = dynamic(() => import('@/shared/forms/OtpForm'), {
  loading: () => <SkeletonForm />,
});

const UnifiedAuthPage: React.FC = () => {
  const t = useTranslations('auth.authPage');
  const locale = useLocale();
  const [identifier, setIdentifier] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState<AuthStep>('input');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!identifier) {
        return toast.error(t('enterEmailPhone'));
      }

      setIsLoading(true);
      try {
        await api.post('/api/auth/initiate', { identifier, rememberMe });
        const isEmail = identifier.includes('@');
        if (isEmail) {
          setStep('submitted_email');
        } else {
          setStep('awaiting_otp');
        }
      } catch (error) {
        const err = error as ApiError;
        toast.error(err.response?.data?.message || t('errorOccurred'));
      } finally {
        setIsLoading(false);
      }
    },
    [identifier, rememberMe, t]
  );

  const renderContent = () => {
    switch (step) {
      case 'submitted_email':
        return (
          <div className="text-center animate-fadeInUp">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-green-900/30 rounded-full mb-6 animate-scaleIn">
              <FiCheckCircle size={32} className="text-green-400" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 sm:mb-3">
              {t('checkInbox')}
            </h2>
            <p className="text-sm sm:text-base text-gray-400 mb-4 sm:mb-6">
              {t('verificationSent', { email: identifier })}
            </p>
            <button
              onClick={() => setStep('input')}
              className="text-sm text-purple-400 hover:underline font-medium"
            >
              {t('backToLogin')}
            </button>
          </div>
        );

      case 'awaiting_otp':
        return (
          <div className="animate-fadeInUp">
            <OtpForm identifier={identifier} />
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
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-1 sm:mb-2">
                {t('welcomeBack')}
              </h2>
              <p className="text-xs sm:text-sm text-gray-400">
                {t('signInDescription')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4" dir="ltr">
              <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                <label
                  htmlFor="identifier"
                  className="block text-xs sm:text-sm font-medium text-gray-300 mb-1"
                >
                  {t('emailOrPhone')}
                </label>
                <input
                  id="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t('emailPhonePlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#18181f]
                           border border-white/10
                           text-gray-100 placeholder-gray-500
                           focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
                           hover:border-white/20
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
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-white/10 rounded bg-transparent transition-all duration-200"
                />
                <label htmlFor="remember" className="ml-2 block text-sm text-gray-300">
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
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    {t('sending')}
                  </span>
                ) : (
                  t('continue')
                )}
              </button>
            </form>

            <div className="my-4 sm:my-5 flex items-center animate-fadeIn" style={{ animationDelay: '0.2s' }}>
              <div className="flex-1 border-t border-white/10"></div>
              <span className="px-4 text-sm text-gray-400">{t('or')}</span>
              <div className="flex-1 border-t border-white/10"></div>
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
              <FiArrowLeft size={20} />
              <span className="font-semibold">{t('backToHome')}</span>
            </Link>
          </div>

          <div className="max-w-md">
            <h1 className="text-5xl font-bold mb-6 leading-tight text-white">
              {t('brandName')}
            </h1>
            <p className="text-xl text-gray-300 leading-relaxed">
              {t('brandTagline')}
            </p>

            <div className="mt-12 space-y-4">
              <div className="flex items-center gap-3 animate-slideUp" style={{ animationDelay: '0.1s' }}>
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold text-white">{t('secureAuth')}</div>
                  <div className="text-sm text-gray-300">{t('enterpriseSecurity')}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 animate-slideUp" style={{ animationDelay: '0.2s' }}>
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold text-white">{t('fastReliable')}</div>
                  <div className="text-sm text-gray-300">{t('builtForPerformance')}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 animate-slideUp" style={{ animationDelay: '0.3s' }}>
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold text-white">{t('support247')}</div>
                  <div className="text-sm text-gray-300">{t('hereToHelp')}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-sm text-gray-500">
            © {new Date().getFullYear()} PixelStack. {t('allRightsReserved')}
          </div>
        </div>
      </div>

      {/* Right side – form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-[#101015]">
        <div className="w-full max-w-sm sm:max-w-md">
          <div className="lg:hidden mb-6 sm:mb-8 text-center">
            <h1 className="text-3xl font-bold text-white">{t('brandName')}</h1>
            <p className="text-gray-400 mt-2 text-sm">{t('brandTagline')}</p>
          </div>

          <div className="bg-[#141419] rounded-2xl shadow-[0_0_35px_rgba(0,0,0,0.35)] p-5 sm:p-6 border border-white/10">
            {renderContent()}
          </div>

          <div className="mt-5 sm:mt-6 text-center text-sm text-gray-500 animate-fadeIn" style={{ animationDelay: '0.35s' }}>
            <p className="text-sm">
              {t('dontHaveAccount')}{' '}
              <Link href="/auth/register" className="text-purple-400 hover:underline font-medium">
                {t('signUp')}
              </Link>
            </p>
            <div className="mt-3 sm:mt-4 flex items-center justify-center gap-4 sm:gap-6">
              <Link href="/privacy" className="hover:text-white transition-colors text-xs sm:text-sm">
                {t('privacy')}
              </Link>
              <Link href="/terms" className="hover:text-white transition-colors text-xs sm:text-sm">
                {t('terms')}
              </Link>
              <Link href="/help" className="hover:text-white transition-colors text-xs sm:text-sm">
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
