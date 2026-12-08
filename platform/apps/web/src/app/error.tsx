'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';
import { isFaPathname, errorStrings } from '@/shared/system/error-page-strings';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname() || '';
  const t = errorStrings[isFaPathname(pathname) ? 'fa' : 'en'];

  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#101015] p-4 transition-colors duration-300">
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-2xl shadow-sm dark:shadow-sm rounded-2xl p-8 md:p-12 max-w-lg w-full text-center animate-in fade-in zoom-in duration-300">

        <div className="bg-zinc-100 dark:bg-white/20 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-zinc-200 dark:border-white/15">
          <Icon name="XCircle" className="w-10 h-10 text-zinc-900 dark:text-white" />
        </div>

        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
          {t.title}
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm md:text-base mb-8 max-w-[32ch] mx-auto leading-relaxed">
          {t.description}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            onClick={reset}
            className="w-full sm:w-auto bg-zinc-900 hover:bg-zinc-900 text-white rounded-xl shadow-lg shadow-sm transition-all duration-200 hover:scale-[1.02]"
            iconName="RefreshCw"
            iconPosition="right"
          >
            {t.tryAgain}
          </Button>
          <Button
            as={Link}
            href="/"
            className="w-full sm:w-auto bg-gray-100 dark:bg-[#2a2a30] hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl transition-all duration-200"
            iconName="Home"
            iconPosition="right"
          >
            {t.backToHome}
          </Button>
        </div>

        {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 text-left">
            <details className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl p-4 text-sm text-gray-700 dark:text-gray-300 open:ring-1 open:ring-zinc-400/20">
              <summary className="cursor-pointer font-medium hover:text-zinc-900 dark:hover:text-white transition-colors">
                {t.details}
              </summary>
              <pre className="mt-3 whitespace-pre-wrap bg-white dark:bg-[#101015] p-3 rounded-lg border border-gray-200 dark:border-white/5 text-xs text-gray-800 dark:text-gray-200 overflow-x-auto">
                {error.message}
              </pre>
              {error.digest && (
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-500 font-mono">
                  {t.errorId} {error.digest}
                </p>
              )}
            </details>
          </div>
        )}
      </div>
    </div>
  );
}