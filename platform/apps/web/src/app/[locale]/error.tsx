'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ThreadedNeedleIcon } from '@/shared/ui/EmbroideryIcons';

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
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF7F2] dark:bg-[#1c261a] px-4 py-12 text-[#172118] dark:text-[#d7d7cb]">
      <div className="relative z-10 mx-auto w-full max-w-lg text-center">
        <div className="mb-8 flex justify-center" dir="ltr">
          <Image
            src="/images/sara-logo-forest.png"
            alt="Sara Studio"
            width={132}
            height={46}
            unoptimized
            className="h-11 w-auto object-contain dark:hidden"
          />
          <Image
            src="/images/sara-logo-cream.png"
            alt="Sara Studio"
            width={132}
            height={46}
            unoptimized
            className="h-11 w-auto object-contain hidden dark:block"
          />
        </div>

        <div className="relative overflow-hidden rounded-[24px] border border-[#DCD5C6] dark:border-[#454d42] bg-[#F5F2DF] dark:bg-[#262f25] p-8 sm:p-11">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-[16px] border border-dashed border-[#DCD5C6] dark:border-[#454d42]/80"
          />

          <div className="relative z-10 flex flex-col items-center">
            <span className="mb-5 inline-flex items-center gap-2 rounded-lg border border-[#DCD5C6] dark:border-[#454d42] bg-[#FAF7F2] dark:bg-[#1c261a] px-3 py-1 text-xs font-medium text-[#9E5B43] dark:text-[#d7d7cb]/85">
              {t('errorCode', { code: 500 })}
            </span>

            <div className="mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DCD5C6] dark:border-[#454d42] bg-[#FAF7F2] dark:bg-[#1c261a] text-[#9E5B43] dark:text-[#d7d7cb]">
              <ThreadedNeedleIcon size={30} />
            </div>

            <h1 className="mb-3 font-heading text-2xl sm:text-3xl font-medium leading-[1.4] tracking-normal text-[#172118] dark:text-[#d7d7cb]">
              {t('title')}
            </h1>
            <p className="mx-auto mb-8 max-w-sm text-sm sm:text-base leading-[1.8] text-[#535C52] dark:text-[#d7d7cb]/75">
              {t('description')}
            </p>

            <div className="flex w-full max-w-xs flex-col items-center gap-3 sm:max-w-none sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={reset}
                className="w-full sm:w-auto rounded-xl bg-[#5B7344] dark:bg-[#d7d7cb] px-8 py-3 text-sm font-medium text-[#FAF7F2] dark:text-[#1c261a] transition-[background-color,transform] duration-150 ease-out hover:bg-[#425531] dark:hover:bg-[#d7d7cb]/90 active:scale-[0.96]"
              >
                {t('tryAgain')}
              </button>
              <Link
                href="/"
                className="w-full sm:w-auto rounded-xl border border-[#DCD5C6] dark:border-[#454d42] px-7 py-3 text-sm font-medium text-[#172118] dark:text-[#d7d7cb] transition-colors hover:bg-[#EFEAD9] dark:hover:bg-[#363e33]"
              >
                {t('backToHome')}
              </Link>
            </div>

            {process.env.NODE_ENV === 'development' && (
              <div className="mt-8 w-full text-start">
                <details className="rounded-xl border border-[#DCD5C6] dark:border-[#454d42] bg-[#FAF7F2] dark:bg-[#1c261a] p-4 text-sm text-[#172118] dark:text-[#d7d7cb]">
                  <summary className="cursor-pointer font-medium">
                    {t('details')}
                  </summary>
                  <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-[#DCD5C6] dark:border-[#363e33] bg-[#F5F2DF] dark:bg-[#262f25] p-3 text-xs">
                    {error.message}
                  </pre>
                  {error.digest && (
                    <p className="mt-2 font-mono text-xs text-[#535C52] dark:text-[#d7d7cb]/60">
                      {t('errorId')} {error.digest}
                    </p>
                  )}
                </details>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
