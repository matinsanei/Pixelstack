'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isFaPathname, errorStrings } from '@/shared/system/error-page-strings';
import { ThreadedNeedleIcon } from '@/shared/ui/EmbroideryIcons';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname() || '';
  const isFa = isFaPathname(pathname);
  const t = errorStrings[isFa ? 'fa' : 'en'];

  useEffect(() => {
    console.error('Global error:', error);
  }, [error]);

  return (
    <html lang={isFa ? 'fa' : 'en'} dir={isFa ? 'rtl' : 'ltr'}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t=localStorage.getItem('theme');if(t==='dark'){document.documentElement.classList.add('dark')}})();`,
          }}
        />
      </head>
      <body className="bg-[#FAF7F2] dark:bg-[#1c261a] text-[#172118] dark:text-[#d7d7cb] antialiased">
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg text-center overflow-hidden rounded-[24px] border border-[#DCD5C6] dark:border-[#454d42] bg-[#F5F2DF] dark:bg-[#262f25] p-8 sm:p-11">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-3 rounded-[16px] border border-dashed border-[#DCD5C6] dark:border-[#454d42]/80"
            />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DCD5C6] dark:border-[#454d42] bg-[#FAF7F2] dark:bg-[#1c261a] text-[#9E5B43] dark:text-[#d7d7cb]">
                <ThreadedNeedleIcon size={30} />
              </div>

              <span className="mb-4 inline-flex items-center rounded-lg border border-[#DCD5C6] dark:border-[#454d42] bg-[#FAF7F2] dark:bg-[#1c261a] px-3 py-1 text-xs font-medium text-[#9E5B43] dark:text-[#d7d7cb]/85">
                {t.code}
              </span>

              <h1 className="mb-3 text-2xl sm:text-3xl font-medium leading-[1.4]">
                {t.title}
              </h1>
              <p className="mb-8 max-w-sm text-sm sm:text-base leading-[1.8] text-[#535C52] dark:text-[#d7d7cb]/75">
                {t.description}
              </p>

              <button
                type="button"
                onClick={reset}
                className="rounded-xl bg-[#5B7344] dark:bg-[#d7d7cb] px-8 py-3 text-sm font-medium text-[#FAF7F2] dark:text-[#1c261a] transition-colors hover:bg-[#425531] dark:hover:bg-[#d7d7cb]/90"
              >
                {t.tryAgain}
              </button>

              {error.digest && (
                <p className="mt-6 text-xs text-[#535C52] dark:text-[#d7d7cb]/55 font-mono">
                  {t.errorId} {error.digest}
                </p>
              )}
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
