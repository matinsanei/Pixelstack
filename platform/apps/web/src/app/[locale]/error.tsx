'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';
import { useTranslations } from 'next-intl';

/**
 * Locale error screen — same brand anatomy as not-found.tsx: zinc mono on
 * hard black, single orange accent (status chip + glyph bloom). No purple
 * shadows, no mixed palettes.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('error');

  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white p-4 text-zinc-900 transition-colors duration-300 dark:bg-[#101015] dark:text-zinc-50">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(600px 320px at 50% 24%, var(--color-active-soft), transparent 70%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.18] dark:opacity-[0.12]"
        style={{
          backgroundImage:
            'radial-gradient(circle, color-mix(in srgb, currentColor 18%, transparent) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(420px 300px at 50% 40%, black, transparent)',
        }}
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-zinc-200 bg-white/80 p-8 text-center shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#1c1c22]/80 md:p-12 tab-swap">
        {/* Status chip */}
        <span
          className="mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
          style={{
            background: 'var(--color-active-soft)',
            color: 'var(--color-active)',
            boxShadow: '0 0 18px var(--color-active-glow)',
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--color-active)' }} />
          {t('errorCode', { code: 500 })}
        </span>

        <div
          className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl"
          style={{
            background: 'var(--color-active-soft)',
            boxShadow: 'inset 0 0 0 1px var(--color-border), 0 10px 30px var(--color-active-soft)',
          }}
        >
          <Icon name="XCircle" className="h-10 w-10 dark:text-white" color="var(--color-active)" />
        </div>

        <h1 className="mb-2 text-2xl font-bold md:text-3xl">{t('title')}</h1>
        <p className="mx-auto mb-8 max-w-[32ch] text-sm leading-relaxed text-zinc-500 md:text-base dark:text-zinc-400">
          {t('description')}
        </p>

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            onClick={reset}
            className="w-full rounded-xl bg-zinc-900 text-white shadow-lg transition-transform hover:scale-[1.02] sm:w-auto dark:bg-white dark:text-black"
            iconName="RefreshCw"
            iconPosition="right"
          >
          {t('tryAgain')}
          </Button>
          <Button
            as={Link}
            href="/"
            className="w-full rounded-xl bg-zinc-100 text-zinc-700 transition-colors hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/20"
            iconName="Home"
            iconPosition="right"
          >
            {t('backToHome')}
          </Button>
        </div>

        {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 text-left">
            <details className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300">
              <summary className="cursor-pointer font-medium transition-colors hover:text-zinc-900 dark:hover:text-white">
                {t('details')}
              </summary>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-800 dark:border-white/10 dark:bg-black dark:text-zinc-200">
                {error.message}
              </pre>
              {error.digest && (
                <p className="mt-2 font-mono text-xs text-zinc-500">{t('errorId')} {error.digest}</p>
              )}
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
