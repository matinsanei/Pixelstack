'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Icon from '@/shared/ui/AppIcon';
import { isFaPathname, notFoundStrings } from '@/shared/system/error-page-strings';

export default function NotFound() {
  const pathname = usePathname() || '';
  const t = notFoundStrings[isFaPathname(pathname) ? 'fa' : 'en'];

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-white dark:bg-[#0c0f13] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 overflow-hidden">
      {/* Decorative background */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 via-white to-neutral-100 dark:from-neutral-950 dark:via-[#0c0f13] dark:to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.08),transparent_50%)]" />
      <div className="absolute inset-0 opacity-20 dark:opacity-10" style={{ backgroundImage: 'radial-gradient(circle, rgba(0,0,0,0.1) 1px, transparent 1px)', backgroundSize: '50px 50px' }} />

      <div className="relative z-10 w-full max-w-2xl mx-auto text-center">
        <div className="relative backdrop-blur-xl bg-white/70 dark:bg-white/[0.03] rounded-3xl shadow-2xl shadow-indigo-500/10 p-6 sm:p-10 md:p-14 border border-gray-200/80 dark:border-white/10 overflow-hidden">
          {/* 404 watermark */}
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[clamp(6rem,20vw,12rem)] font-extrabold text-gray-200/70 dark:text-white/[0.03] select-none pointer-events-none z-0 leading-none whitespace-nowrap">
            404
          </span>

          <div className="relative z-10 flex flex-col items-center">
            {/* Status badge */}
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-medium text-amber-600 dark:text-amber-400 mb-6 sm:mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {t.errorCode}
            </span>

            {/* Icon */}
            <div className="mb-6 sm:mb-8 p-4 sm:p-6 bg-indigo-500/10 dark:bg-indigo-500/10 rounded-full inline-flex shadow-inner border border-indigo-500/10">
              <Icon name="Search" className="w-10 h-10 sm:w-14 sm:h-14 md:w-16 md:h-16 text-indigo-500 dark:text-indigo-400" />
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-gray-900 dark:text-white mb-3 sm:mb-4">
              {t.title}
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400 max-w-md leading-relaxed mb-8 sm:mb-10">
              {t.description}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full max-w-xs sm:max-w-none">
              <Link
                href="/"
                className="w-full sm:w-auto px-6 py-2.5 sm:px-8 sm:py-3 rounded-full font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl shadow-indigo-500/20 transition-all hover:scale-105 active:scale-95 text-sm sm:text-base text-center"
              >
                {t.backHome}
              </Link>
              <Link
                href="/support"
                className="w-full sm:w-auto px-6 py-2.5 sm:px-8 sm:py-3 rounded-full font-medium border-2 border-gray-300 dark:border-white/15 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-all hover:scale-105 active:scale-95 text-sm sm:text-base text-center"
              >
                {t.visitSupport}
              </Link>
            </div>

            <div className="mt-6 sm:mt-8 pt-6 sm:pt-8 border-t border-gray-200/60 dark:border-white/10 w-full max-w-md">
              <Link
                href="/search"
                className="inline-flex items-center justify-center gap-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors text-sm sm:text-base"
              >
                <Icon name="Search" className="w-4 h-4 sm:w-5 sm:h-5" />
                {t.searchHint}
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-6 sm:mt-8 text-xs text-gray-400 dark:text-gray-500 select-none">
          © {new Date().getFullYear()} PixelStack
        </p>
      </div>
    </div>
  );
}