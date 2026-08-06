'use client';

import { memo } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { useTranslations } from 'next-intl';

const GoogleLoginButton = memo(function GoogleLoginButton({ className = '' }: { className?: string }) {
  const t = useTranslations('auth.login');
  return (
    <button
      type="button"
      onClick={() =>
        (window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`)
      }
      className={`w-full flex items-center justify-center gap-3 rounded-xl py-3 px-4
        bg-white dark:bg-[#18181f] border border-gray-300 dark:border-white/10
        text-gray-700 dark:text-gray-100 font-medium
        hover:bg-gray-50 dark:hover:bg-white/[0.06] dark:hover:border-white/20
        hover:shadow-[0_0_20px_rgba(0,0,0,0.05)] dark:hover:shadow-[0_0_20px_rgba(255,255,255,0.04)]
        active:scale-[0.98]
        transition-all duration-200
        group ${className}`}
    >
      <FcGoogle size={22} className="group-hover:scale-110 transition-transform duration-200" />
      <span className="text-sm sm:text-base">{t('continueWithGoogle')}</span>
    </button>
  );
});

export default GoogleLoginButton;
