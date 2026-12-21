'use client';

import React, { useState, useEffect, memo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FiAward, FiTruck, FiHeadphones, FiArrowLeft, FiArrowRight, FiEye, FiEyeOff, FiCheck, FiX, FiUser, FiMail } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';
import EmbroideryHoop from '@/shared/ui/EmbroideryHoop';
import { isJwtExpired } from '@/lib/jwt';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || ''
    : process.env.API_BASE_URL || 'http://custom-api:3000';

type ApiErr = { response?: { data?: { message?: string } }; message?: string };

// Memoised password rule indicator
const PasswordRule = memo(function PasswordRule({ met, label }: { met: boolean; label: string }) {
  return (
    <li className={`flex items-center gap-1.5 text-xs ${met ? 'text-zinc-500' : 'text-gray-500'}`}>
      {met ? <FiCheck size={12} /> : <FiX size={12} />}
      {label}
    </li>
  );
});

function RegisterPage() {
  const router = useRouter();
  const locale = useLocale();
  const { accessToken, isLoading: authLoading } = useAuth();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const t = useTranslations('auth.register');
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [registered, setRegistered] = useState(false);

  const passwordRules = {
    minLength: form.password.length >= 8,
    hasNumber: /\d/.test(form.password),
    hasLetter: /[a-zA-Z]/.test(form.password),
  };

  // Redirect only if token is actually valid (not just exists)
  useEffect(() => {
    if (authLoading) return;
    if (process.env.NODE_ENV === 'production' && accessToken && !isJwtExpired(accessToken)) {
      router.replace('/dashboard');
    } else if (accessToken && isJwtExpired(accessToken)) {
      fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    }
  }, [accessToken, authLoading, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const validate = (): string | null => {
    if (!form.full_name.trim()) return t('fullNameRequired');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email)) return t('invalidEmail');
    if (!passwordRules.minLength) return t('passwordMinLength');
    if (!passwordRules.hasNumber || !passwordRules.hasLetter) return t('passwordRules');
    if (form.password !== form.confirmPassword) return t('passwordMismatch');
    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      // Step 1: Register
      const registerRes = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          full_name: form.full_name,
        }),
      });

      if (!registerRes.ok) {
        const data = await registerRes.json().catch(() => ({}));
        setError(data?.message || t('registrationFailed'));
        return;
      }

      // Registration succeeded — show the responsive success state instead of
      // auto-signing-in, because the account must be email-verified first.
      setRegistered(true);
    } catch (err: unknown) {
      const apiErr = err as ApiErr;
      setError(apiErr?.response?.data?.message || apiErr?.message || t('registrationFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-canvas dark:bg-canvas" dir={locale === "fa" ? "rtl" : "ltr"}>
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
        @keyframes successRing {
          0% { transform: scale(0.6); opacity: 0; }
          60% { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes successPop {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes checkDraw {
          from { stroke-dashoffset: 48; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes ripple {
          0% { transform: scale(0.8); opacity: 0.6; }
          100% { transform: scale(2.4); opacity: 0; }
        }
        @keyframes floaty {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes confetti {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(120px) rotate(360deg); opacity: 0; }
        }
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .animate-fadeInUp { animation: fadeInUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideUp { animation: slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-fadeIn { animation: fadeIn 0.5s ease both; }
        .animate-shake { animation: shake 0.5s ease; }
        .success-ring { animation: successRing 0.7s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .success-pop { animation: successPop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .check-draw { stroke-dasharray: 48; stroke-dashoffset: 48; animation: checkDraw 0.5s 0.4s ease forwards; }
        .ripple { animation: ripple 1.6s ease-out infinite; }
        .ripple-delay { animation: ripple 1.6s ease-out 0.8s infinite; }
        .floaty { animation: floaty 3.5s ease-in-out infinite; }
        .confetti { animation: confetti 2.8s ease-in infinite; }
        .shimmer-text {
          background: linear-gradient(90deg, #7c3aed 0%, #a855f7 25%, #6366f1 50%, #a855f7 75%, #7c3aed 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
      `}</style>

      {registered ? (
        <div className="relative w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 overflow-hidden bg-canvas dark:bg-canvas">
          {/* Floating decorative blobs */}
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-zinc-700/20 dark:bg-white/10 blur-3xl floaty" />
          <div className="absolute -bottom-32 -left-24 w-80 h-80 rounded-full bg-zinc-700/20 dark:bg-white/10 blur-3xl floaty" style={{ animationDelay: '1.2s' }} />

          {/* Confetti pieces */}
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {['left-1/4 top-6 bg-zinc-900', 'left-1/2 top-10 bg-zinc-900', 'right-1/4 top-4 bg-zinc-900', 'left-1/3 top-1/2 bg-zinc-700', 'right-1/3 top-1/3 bg-zinc-700'].map((pos, i) => (
              <span
                key={i}
                className={`absolute ${pos} w-2 h-2 rounded-sm opacity-0 confetti`}
                style={{ animationDelay: `${i * 0.3}s` }}
              />
            ))}
          </div>

          <div className="relative w-full max-w-md">
            {/* Animated success card */}
            <div className="rounded-3xl bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 shadow-[0_0_60px_rgba(0,0,0,0.08)] dark:shadow-[0_0_50px_rgba(255,255,255,0.06)] p-8 sm:p-10 text-center animate-slideUp">
              {/* Check badge with ripple */}
              <div className="relative inline-flex items-center justify-center mb-8">
                <span className="absolute inset-0 rounded-full bg-zinc-900/30 ripple" />
                <span className="absolute inset-0 rounded-full bg-zinc-900/20 ripple-delay" />
                <div className="relative w-24 h-24 rounded-full bg-brand flex items-center justify-center success-ring shadow-[0_0_35px_rgba(0,0,0,0.3)]">
                  <svg viewBox="0 0 24 24" fill="none" className="w-12 h-12 text-white">
                    <path
                      d="M5 13l4 4L19 7"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="check-draw"
                    />
                  </svg>
                </div>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2 animate-fadeInUp">
                {t('accountCreated')}
              </h2>
              <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mb-8 animate-fadeInUp" style={{ animationDelay: '0.1s' }}>
                {t('accountCreatedSubtitle')}
              </p>

              {/* Email delivery card */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-white/10 border border-zinc-200 dark:border-white/15 p-4 sm:p-5 mb-4 text-right animate-slideUp" style={{ animationDelay: '0.15s' }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#1c1c22] flex items-center justify-center shrink-0 shadow-sm">
                    <FiCheck className="w-5 h-5 text-zinc-900 dark:text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 break-all" dir="ltr" style={{ textAlign: 'right' }}>
                      {form.email}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {t('verificationEmailSent', { email: form.email })}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-2 animate-fadeIn" style={{ animationDelay: '0.25s' }}>
                {t('clickLinkToActivate')}
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center justify-center gap-1.5 mb-8 animate-fadeIn" style={{ animationDelay: '0.35s' }}>
                <FiCheck size={14} className="shrink-0" />
                {t('checkSpam')}
              </p>

              <Link
                href="/auth/login"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 bg-zinc-900 hover:bg-zinc-900 text-white font-semibold shadow-[0_0_25px_rgba(0,0,0,0.25)] dark:shadow-[0_0_25px_rgba(255,255,255,0.12)] hover:shadow-[0_0_35px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_0_35px_rgba(255,255,255,0.18)] active:scale-[0.98] transition-all duration-200 text-sm animate-fadeInUp"
                style={{ animationDelay: '0.45s' }}
              >
                {t('goToLogin')}
              </Link>

              <div className="mt-5 animate-fadeIn" style={{ animationDelay: '0.55s' }}>
                <Link href="/" className="text-sm text-gray-400 dark:text-gray-500 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors duration-200">
                  {t('backToHomeShort')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative h-screen p-8 bg-transparent dark:bg-[#111116]">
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

      {/* Right side – form */}
      <div className="w-full lg:w-1/2 lg:h-screen flex flex-col items-center justify-center gap-4 p-4 sm:p-6 lg:p-8">
        <div className="mb-4 flex justify-center">
          <EmbroideryHoop />
        </div>
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile back link + brand */}
          <div className="lg:hidden mb-6 flex flex-col items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-zinc-900 dark:hover:text-zinc-300 transition-colors duration-200 text-sm self-start"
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

          <div className="rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.09)] bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 sm:p-7 max-h-[92vh] lg:max-h-[calc(100vh-4rem)] overflow-y-auto">
            <div className="text-center mb-5 animate-fadeInUp">
              <div className="flex items-center justify-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                  {t('title')}
                </h2>
                <span className="hidden sm:inline text-gray-300 dark:text-gray-600">|</span>
                <Link
                  href="/auth"
                  className="text-zinc-900 dark:text-white hover:underline font-semibold text-xs sm:text-sm whitespace-nowrap"
                >
                  {t('phoneHintLink')}
                </Link>
              </div>
              <p className="mt-1.5 text-xs sm:text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap overflow-hidden text-ellipsis">
                {t('fillDetails')}
              </p>
            </div>

            {error && (
              <div className="mb-4 sm:mb-5 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 rounded-xl text-sm text-red-600 dark:text-red-300 animate-shake">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                <div className="relative">
                  <div className="absolute top-1/2 -translate-y-1/2 rtl:right-3.5 left-3.5 rtl:left-auto flex items-center text-gray-400 dark:text-gray-500 pointer-events-none">
                    <FiUser size={16} />
                  </div>
                  <input
                    id="full_name"
                    name="full_name"
                    type="text"
                    value={form.full_name}
                    onChange={handleChange}
                    placeholder={t('fullName')}
                    autoComplete="name"
                    required
                    aria-label={t('fullName')}
                    className="w-full h-12 pl-10 pr-4 rtl:pl-4 rtl:pr-10 rounded-xl bg-white dark:bg-[#1E1A17] border border-[#C4BBAA] dark:border-[#524940] text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E] hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all duration-200 text-sm"
                  />
                </div>
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.1s' }}>
                <div className="relative">
                  <div className="absolute top-1/2 -translate-y-1/2 rtl:right-3.5 left-3.5 rtl:left-auto flex items-center text-gray-400 dark:text-gray-500 pointer-events-none">
                    <FiMail size={16} />
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder={t('email')}
                    autoComplete="email"
                    required
                    aria-label={t('email')}
                    className="w-full h-12 pl-10 pr-4 rtl:pl-4 rtl:pr-10 rounded-xl bg-white dark:bg-[#1E1A17] border border-[#C4BBAA] dark:border-[#524940] text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E] hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all duration-200 text-sm"
                  />
                </div>
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.15s' }}>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={handleChange}
                    placeholder={t('password')}
                    autoComplete="new-password"
                    required
                    aria-label={t('password')}
                    className="w-full h-12 px-4 pr-12 rtl:pr-12 rtl:pl-4 rounded-xl bg-white dark:bg-[#1E1A17] border border-[#C4BBAA] dark:border-[#524940] text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E] hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all duration-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-zinc-400 transition-colors duration-200 active:scale-90"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                  </button>
                </div>
                {form.password && (
                  <ul className="mt-2 space-y-1 pl-1">
                    <PasswordRule met={passwordRules.minLength} label={t('passwordMinLength')} />
                    <PasswordRule met={passwordRules.hasLetter} label={t('hasLetters')} />
                    <PasswordRule met={passwordRules.hasNumber} label={t('hasNumbers')} />
                  </ul>
                )}
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.2s' }}>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirm ? 'text' : 'password'}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder={t('confirmPassword')}
                    autoComplete="new-password"
                    required
                    aria-label={t('confirmPassword')}
                    className={`w-full h-12 px-4 pr-12 rtl:pr-12 rtl:pl-4 rounded-xl bg-gray-100 dark:bg-[#18181f] border text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm ${
                      form.confirmPassword && form.password !== form.confirmPassword
                        ? 'border-red-400 focus:ring-red-500'
                        : 'border-gray-200 dark:border-white/10 focus:ring-zinc-400'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-zinc-400 transition-colors duration-200 active:scale-90"
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                  </button>
                </div>
                {form.confirmPassword && form.password !== form.confirmPassword && (
                  <p className="mt-1 text-xs text-red-300">{t('passwordsMismatch')}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 rounded-xl px-4 bg-brand hover:bg-brand-hover text-brand-on font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.25)] dark:shadow-[0_8px_20px_rgba(0,0,0,0.55)] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2 text-sm animate-slideUp"
                style={{ animationDelay: '0.25s' }}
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
                    {t('creatingAccount')}
                  </span>
                ) : (
                  t('createAccount')
                )}
              </button>
            </form>

            <div className="mt-8 space-y-4">
              <div className="flex items-center animate-fadeIn" style={{ animationDelay: '0.35s' }}>
                <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
                <span className="px-4 text-sm text-gray-500 dark:text-gray-400">{t('or')}</span>
                <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.4s' }}>
                <GoogleLoginButton />
              </div>
            </div>

            <div className="mt-8 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 animate-fadeIn" style={{ animationDelay: '0.45s' }}>
              <Link
                href="/auth/login"
                className="text-zinc-900 dark:text-white hover:underline"
              >
                {t('signIn')}
              </Link>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-600">
            © 2026 {companyName}. {t('allRightsReserved')}
          </p>
        </div>
      </div>
      </>
      )}
    </main>
  );
}

export default memo(RegisterPage);