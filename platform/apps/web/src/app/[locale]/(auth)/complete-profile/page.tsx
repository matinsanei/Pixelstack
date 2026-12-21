"use client";

import React, { useState, useCallback, useEffect, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiAward, FiArrowLeft, FiArrowRight, FiUser, FiCheckCircle, FiXCircle, FiLoader } from 'react-icons/fi';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import toast from 'react-hot-toast';
import api from '@/services/api';
import { useAuth } from '@/core/providers/AuthContext';
import { useShop } from '@/core/providers/ShopContext';
import { useTranslations, useLocale } from 'next-intl';
import Logo from '@/shared/layout/navbarcomponents/Logo';
import { branding } from '@/config/branding';

interface ApiError {
  response?: {
    status?: number;
    data?: {
      message?: string;
      error?: string;
      code?: string;
    };
  };
  message: string;
}

// Mirrors the backend USERNAME_RE (platform-profile.service.js) for instant
// client-side feedback. The server re-validates — this is UX only.
const HANDLE_RE = /^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$/;

type Availability = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'reserved';

const CompleteProfileFormContent: React.FC = () => {
  const t = useTranslations('auth.completeProfile');
  const locale = useLocale();
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;
  const [username, setUsername] = useState<string>('');
  const [bio, setBio] = useState<string>('');
  const [availability, setAvailability] = useState<Availability>('idle');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { login, updateUser, accessToken, isLoading: authLoading } = useAuth();
  // Social home (apex) has no shop dashboard — land on the feed instead.
  // Locale-prefixed: plain '/feed' via next/navigation misses the [locale]
  // segment and the nav dies silently after a successful claim.
  const shop = useShop();
  const homeAfterLogin = `/${locale}${shop.id === 'artemify' ? '/feed' : '/dashboard'}`;

  // OTP-completion mode carries ?token= (no session yet). Session mode is for
  // already-logged-in users (Google OAuth, password) with no handle.
  const completionToken = searchParams.get('token');
  const sessionMode = !completionToken;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const probeSeqRef = useRef(0);

  // No token AND no session → nothing to complete with. Send back to login.
  useEffect(() => {
    if (sessionMode && !authLoading && !accessToken) {
      router.replace(`/${locale}/auth`);
    }
  }, [sessionMode, authLoading, accessToken, router, locale]);

  const probeAvailability = useCallback(async (value: string) => {
    const clean = value.trim().toLowerCase();
    const seq = ++probeSeqRef.current;
    if (!clean) {
      setAvailability('idle');
      return;
    }
    if (!HANDLE_RE.test(clean)) {
      setAvailability('invalid');
      return;
    }
    setAvailability('checking');
    try {
      const res = await api.get('/api/auth/username/available', { params: { username: clean } });
      if (probeSeqRef.current !== seq) return; // stale probe
      if (res.data?.available) {
        setAvailability('available');
      } else {
        const reason = res.data?.reason;
        setAvailability(reason === 'reserved' ? 'reserved' : 'taken');
      }
    } catch {
      if (probeSeqRef.current !== seq) return;
      // Advisory probe — a network error must not block the submit attempt;
      // the atomic claim endpoint is authoritative and returns 409/400.
      setAvailability('idle');
    }
  }, []);

  const handleChange = useCallback((value: string) => {
    setUsername(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => probeAvailability(value), 450);
  }, [probeAvailability]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const submitProfile = useCallback(async () => {
    const clean = username.trim().toLowerCase();
    if (!clean) {
      toast.error(t('usernameEmpty'));
      return;
    }
    setIsLoading(true);
    const cleanBio = bio.trim().slice(0, 280);
    try {
      if (sessionMode) {
        // Logged-in session claim (Google/password users). api client carries
        // the session Authorization header from AuthContext.
        const response = await api.post('/api/auth/profile/username', { username: clean, bio: cleanBio || undefined });
        const claimed = response.data?.profile?.username ?? clean;
        updateUser({ username: claimed, hasUsername: true });
        toast.success(t('success'));
        router.replace(homeAfterLogin);
        return;
      }

      // OTP-completion mode: completion token mints the user row + session.
      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post(
        '/api/auth/complete-profile',
        { username: clean, bio: cleanBio || undefined },
        {
          headers: {
            Authorization: `Bearer ${completionToken}`,
            'x-device-id': deviceId,
          },
        }
      );

      await login(response.data.accessToken);
      // login() owns SSR session-cookie persistence (single ownership).
      toast.success(t('success'));
      router.replace(homeAfterLogin);
    } catch (error: unknown) {
      const err = error as ApiError;
      const status = err.response?.status;
      const code = err.response?.data?.code;
      const serverMessage = err.response?.data?.error || err.response?.data?.message;
      if (status === 409 || code === 'TAKEN') {
        // Lost the race between probe and claim (or stale probe) — the UNIQUE
        // index decided. Stay on the page, mark taken, let them pick another.
        setAvailability('taken');
        toast.error(serverMessage || t('taken'));
      } else if (status === 400) {
        setAvailability(code === 'TAKEN' ? 'taken' : 'invalid');
        toast.error(serverMessage || t('error'));
      } else {
        toast.error(serverMessage || err.message || t('error'));
      }
      console.error('Complete profile error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [username, bio, sessionMode, completionToken, api, login, updateUser, router, t, homeAfterLogin]);

  const handleSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitProfile();
  }, [submitProfile]);

  const statusLine = (() => {
    switch (availability) {
      case 'checking':
        return { icon: FiLoader, cls: 'text-gray-500 dark:text-gray-400', spin: true, text: t('checking') };
      case 'available':
        return { icon: FiCheckCircle, cls: 'text-emerald-600 dark:text-emerald-400', spin: false, text: t('available') };
      case 'taken':
        return { icon: FiXCircle, cls: 'text-red-500 dark:text-red-400', spin: false, text: t('taken') };
      case 'reserved':
        return { icon: FiXCircle, cls: 'text-red-500 dark:text-red-400', spin: false, text: t('reserved') };
      case 'invalid':
        return { icon: FiXCircle, cls: 'text-amber-600 dark:text-amber-400', spin: false, text: t('invalidShape') };
      default:
        return null;
    }
  })();

  const canSubmit = !isLoading && availability === 'available';

  return (
    <main className="min-h-screen flex flex-col lg:flex-row from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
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

          {/* Form Card */}
          <div className="bg-white dark:bg-[#0a0a0a] rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.09)] p-6 sm:p-7 border border-gray-200 dark:border-white/10">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-zinc-100 dark:bg-white/30 rounded-full mb-4">
                <FiUser size={30} className="text-zinc-900 dark:text-white" />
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
                  onChange={(e) => handleChange(e.target.value)}
                  placeholder={t('usernamePlaceholder')}
                  aria-label={t('usernameLabel')}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full h-12 px-4 rounded-xl bg-gray-100 dark:bg-[#18181f]
                           border border-[#C4BBAA] dark:border-[#524940]
                           text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400
                           focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E]
                           hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all text-sm"
                />
                <div className="mt-2 min-h-4 text-xs">
                  {statusLine ? (
                    <span className={`inline-flex items-center gap-1.5 ${statusLine.cls}`}>
                      <statusLine.icon size={14} className={statusLine.spin ? 'animate-spin' : ''} />
                      {statusLine.text}
                    </span>
                  ) : (
                    <span className="text-gray-500">{t('usernameHint')}</span>
                  )}
                </div>
              </div>

              <div>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t('bioPlaceholder')}
                  aria-label={t('bioLabel')}
                  maxLength={280}
                  rows={2}
                  className="w-full px-4 py-3 rounded-xl bg-gray-100 dark:bg-[#18181f]
                           border border-[#C4BBAA] dark:border-[#524940]
                           text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400
                           focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E]
                           hover:border-[#A89E8B] dark:hover:border-[#6B6156] transition-all text-sm resize-none"
                />
                <p className="mt-1 text-right text-[11px] text-gray-400">{bio.trim().length}/280 · {t('bioOptional')}</p>
              </div>

              <button
                type="submit"
                className="w-full h-12 rounded-xl px-4 bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200
                         text-white dark:text-black font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.25)] dark:shadow-[0_8px_20px_rgba(0,0,0,0.55)]
                         active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                disabled={!canSubmit}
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
      <div className="flex items-center justify-center min-h-screen from-indigo-50 via-white to-purple-50 dark:from-[#101015] dark:via-[#101015] dark:to-[#101015]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-zinc-500 border-t-transparent mx-auto mb-4"></div>
        </div>
      </div>
    }>
      <CompleteProfileFormContent />
    </Suspense>
  );
};

export default CompleteProfilePage;
