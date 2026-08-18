'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || ''
    : process.env.API_BASE_URL || 'http://custom-api:3000';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('auth.verifyEmail');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setStatus('error');
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/verify-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          setStatus('success');
          setTimeout(() => router.push(`/${locale}/auth/login?verified=1`), 3000);
        } else {
          setStatus('error');
        }
      } catch {
        setStatus('error');
      }
    };

    verify();
  }, [searchParams, router, locale]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#101015]" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-sm p-8 rounded-2xl bg-[#141419] border border-white/10 text-center">
        {status === 'loading' && (
          <>
            <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h1 className="text-xl font-bold text-white mb-2">{t('verifying')}</h1>
            <p className="text-sm text-gray-400">{t('waiting')}</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="text-5xl mb-4">&#10003;</div>
            <h1 className="text-xl font-bold text-green-400 mb-2">{t('verified')}</h1>
            <p className="text-sm text-gray-400 mb-4">{t('verifiedDesc')}</p>
            <p className="text-xs text-gray-500">{t('redirecting')}</p>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="text-5xl mb-4">&#10007;</div>
            <h1 className="text-xl font-bold text-red-400 mb-2">{t('failed')}</h1>
            <p className="text-sm text-gray-400 mb-4">
              {searchParams.get('token') ? t('failedDesc') : t('noToken')}
            </p>
            <Link
              href="/auth/login"
              className="inline-block bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold py-2 px-6 rounded-xl transition-colors"
            >
              {t('goToLogin')}
            </Link>
          </>
        )}
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#101015]">
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
