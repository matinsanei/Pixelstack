'use client';

import { memo } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { useTranslations } from 'next-intl';

const GoogleLoginButton = memo(function GoogleLoginButton({ className = '' }: { className?: string }) {
  const t = useTranslations('auth.login');
  return (
    <button
      type="button"
      onClick={() => {
        // Return-host hop: the API lands the OAuth callback back on THIS
        // host (apex vs www vs shop domain) instead of a fixed frontend URL.
        // The API allow-lists *.artemify.cloud, so this cannot open-redirect.
        const returnHost =
          typeof window !== 'undefined' ? window.location.hostname : '';
        const qs = returnHost
          ? `?returnHost=${encodeURIComponent(returnHost)}`
          : '';
        window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google${qs}`;
      }}
      className={`w-full flex items-center justify-center gap-3 h-12 rounded-xl px-4
        bg-white dark:bg-[#18181f] border-2 border-gray-400 dark:border-white/25
        text-black dark:text-white font-semibold text-sm
        shadow-[0_2px_8px_rgba(0,0,0,0.08)]
        hover:bg-gray-50 dark:hover:bg-white/[0.08] dark:hover:border-white/40
        hover:shadow-[0_4px_16px_rgba(0,0,0,0.12)] dark:hover:shadow-[0_0_20px_rgba(255,255,255,0.06)]
        active:scale-[0.98]
        transition-all duration-200
        group ${className}`}
    >
      <FcGoogle size={24} className="group-hover:scale-110 transition-transform duration-200" />
      <span>{t('continueWithGoogle')}</span>
    </button>
  );
});

export default GoogleLoginButton;
