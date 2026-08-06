'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Icon from '@/shared/ui/AppIcon';
import { isFaPathname, errorStrings } from '@/shared/system/error-page-strings';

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
      <body className="bg-white dark:bg-[#0c0f13] text-gray-900 dark:text-white antialiased">
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-lg text-center bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-2xl rounded-2xl p-8 md:p-12">
            <div className="bg-red-100 dark:bg-red-900/20 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-red-200 dark:border-red-900/30">
              <Icon name="AlertOctagon" className="w-10 h-10 text-red-600 dark:text-red-400" />
            </div>

            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-xs font-medium text-red-600 dark:text-red-400 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              {t.code}
            </span>

            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
              {t.title}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm md:text-base mb-8 max-w-[32ch] mx-auto leading-relaxed">
              {t.description}
            </p>

            <button
              onClick={reset}
              className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/30 transition-all duration-200 hover:scale-[1.02]"
            >
              <Icon name="RefreshCw" className="w-5 h-5" />
              {t.tryAgain}
            </button>

            {error.digest && (
              <p className="mt-6 text-xs text-gray-400 dark:text-gray-500 font-mono">
                {t.errorId} {error.digest}
              </p>
            )}

            {process.env.NODE_ENV === 'development' && (
              <div className="mt-8 text-left">
                <details className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl p-4 text-sm text-gray-700 dark:text-gray-300">
                  <summary className="cursor-pointer font-medium hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                    {t.details}
                  </summary>
                  <pre className="mt-3 whitespace-pre-wrap bg-white dark:bg-[#101015] p-3 rounded-lg border border-gray-200 dark:border-white/5 text-xs text-gray-800 dark:text-gray-200 overflow-x-auto">
                    {error.message}
                    {'\n'}
                    {error.stack}
                  </pre>
                </details>
              </div>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}