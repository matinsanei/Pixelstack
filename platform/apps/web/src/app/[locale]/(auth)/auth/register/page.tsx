'use client';

import React, { useState, useEffect, memo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { FiArrowLeft, FiEye, FiEyeOff, FiCheck, FiX } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import GoogleLoginButton from '@/shared/auth/GoogleLoginButton';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || ''
    : process.env.API_BASE_URL || 'http://custom-api:3000';

type ApiErr = { response?: { data?: { message?: string } }; message?: string };

// Memoised password rule indicator
const PasswordRule = memo(function PasswordRule({ met, label }: { met: boolean; label: string }) {
  return (
    <li className={`flex items-center gap-1.5 text-xs ${met ? 'text-purple-400' : 'text-gray-500'}`}>
      {met ? <FiCheck size={12} /> : <FiX size={12} />}
      {label}
    </li>
  );
});

function RegisterPage() {
  const router = useRouter();
  const locale = useLocale();
  const { accessToken, login, isLoading: authLoading } = useAuth();

  const [form, setForm] = useState({
    full_name: '',
    username: '',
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

  const passwordRules = {
    minLength: form.password.length >= 8,
    hasNumber: /\d/.test(form.password),
    hasLetter: /[a-zA-Z]/.test(form.password),
  };

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && accessToken) {
      router.replace('/dashboard');
    }
  }, [accessToken, authLoading, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const validate = (): string | null => {
    if (!form.full_name.trim()) return t('fullNameRequired');
    if (!form.username.trim()) return t('usernameRequired');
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
          username: form.username,
          full_name: form.full_name,
        }),
      });

      if (!registerRes.ok) {
        const data = await registerRes.json().catch(() => ({}));
        setError(data?.message || t('registrationFailed'));
        return;
      }

      const registerData = await registerRes.json();

      // Step 2: If register returns a token, use it; otherwise call login
      let token: string | null = registerData?.accessToken || null;

      if (!token) {
        const loginRes = await fetch(`${API_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email: form.email, password: form.password }),
        });

        if (!loginRes.ok) {
          // Registration succeeded but auto-login failed; redirect to login page
          router.push('/auth/login?registered=1');
          return;
        }

        const loginData = await loginRes.json();
        token = loginData?.accessToken || null;
      }

      if (!token) {
        router.push('/auth/login?registered=1');
        return;
      }

      await login(token);
      router.replace('/dashboard');
    } catch (err: unknown) {
      const apiErr = err as ApiErr;
      setError(apiErr?.response?.data?.message || apiErr?.message || t('registrationFailed'));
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
            <div className="mt-8 flex items-center gap-3">
              <Logo showText={false} size={48} />
              <span className="text-3xl font-bold text-white">{companyName}</span>
            </div>
          </div>
          <div className="max-w-md">
            <h1 className="text-5xl font-bold mb-6 leading-tight text-white animate-fadeInUp">
              {t('createYourAccount')}
            </h1>
            <p className="text-xl text-gray-300 leading-relaxed animate-fadeInUp" style={{ animationDelay: '0.1s' }}>
              {t('joinDescription')}
            </p>
          </div>
          <p className="text-sm text-gray-500 animate-fadeIn" style={{ animationDelay: '0.2s' }}>
            © {new Date().getFullYear()} {companyName}. {t('allRightsReserved')}
          </p>
        </div>
      </div>

      {/* Right side – form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]">
        <div className="w-full max-w-sm sm:max-w-md">
          {/* Mobile brand + back link */}
          <div className="lg:hidden mb-6 flex flex-col items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-300 transition-colors duration-200 text-sm self-start"
            >
              <FiArrowLeft size={16} />
              {t('backToHome')}
            </Link>
            <div className="mt-4 flex items-center gap-3">
              <Logo showText={false} size={44} />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{companyName}</h1>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('fillDetails')}</p>
          </div>

          <div className="rounded-2xl shadow-[0_0_35px_rgba(99,102,241,0.1)] bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 p-5 sm:p-6">
            <div className="text-center mb-5 sm:mb-6 animate-fadeInUp">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1 sm:mb-2">
                {t('title')}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                {t('fillDetails')}
              </p>
            </div>

            {error && (
              <div className="mb-4 sm:mb-5 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 rounded-xl text-sm text-red-600 dark:text-red-300 animate-shake">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div className="animate-slideUp" style={{ animationDelay: '0.05s' }}>
                <label htmlFor="full_name" className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('fullName')}
                </label>
                <input
                  id="full_name"
                  name="full_name"
                  type="text"
                  value={form.full_name}
                  onChange={handleChange}
                  placeholder={t('fullNamePlaceholder')}
                  autoComplete="name"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                />
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.1s' }}>
                <label htmlFor="username" className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('username')}
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  value={form.username}
                  onChange={handleChange}
                  placeholder={t('usernamePlaceholder')}
                  autoComplete="username"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                />
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.15s' }}>
                <label htmlFor="email" className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('email')}
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder={t('emailPlaceholder')}
                  autoComplete="email"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                />
              </div>

              <div className="animate-slideUp" style={{ animationDelay: '0.2s' }}>
                <label htmlFor="password" className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('password')}
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={handleChange}
                    placeholder={t('passwordPlaceholder')}
                    autoComplete="new-password"
                    required
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-gray-100 dark:bg-[#18181f] border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-purple-300 transition-colors duration-200 active:scale-90"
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

              <div className="animate-slideUp" style={{ animationDelay: '0.25s' }}>
                <label htmlFor="confirmPassword" className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('confirmPassword')}
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirm ? 'text' : 'password'}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder={t('confirmPasswordPlaceholder')}
                    autoComplete="new-password"
                    required
                    className={`w-full px-3.5 py-2.5 pr-11 rounded-xl bg-gray-100 dark:bg-[#18181f] border text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:border-transparent hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 text-sm ${
                      form.confirmPassword && form.password !== form.confirmPassword
                        ? 'border-red-400 focus:ring-red-500'
                        : 'border-gray-200 dark:border-white/10 focus:ring-purple-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-purple-300 transition-colors duration-200 active:scale-90"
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
                className="w-full rounded-xl py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2 text-sm animate-slideUp"
                style={{ animationDelay: '0.3s' }}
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

            <div className="my-4 sm:my-5 flex items-center animate-fadeIn" style={{ animationDelay: '0.35s' }}>
              <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
              <span className="px-4 text-sm text-gray-500 dark:text-gray-400">{t('or')}</span>
              <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
            </div>

            <div className="animate-slideUp" style={{ animationDelay: '0.4s' }}>
              <GoogleLoginButton />
            </div>
          </div>

          <div className="mt-5 sm:mt-6 text-center text-sm text-gray-500 animate-fadeIn" style={{ animationDelay: '0.45s' }}>
            {t('alreadyHaveAccount')}{' '}
            <Link
              href="/auth/login"
              className="text-purple-400 hover:underline font-medium"
            >
              {t('signIn')}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default memo(RegisterPage);