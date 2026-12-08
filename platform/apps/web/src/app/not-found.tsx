'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Icon from '@/shared/ui/AppIcon';
import { isFaPathname, notFoundStrings } from '@/shared/system/error-page-strings';

/**
 * Root 404 Not Found Page — Clean monochromatic enterprise design.
 * Strict black, white, and zinc palette with zero gradient effects and zero search button.
 */
export default function NotFound() {
  const pathname = usePathname() || '';
  const isFa = isFaPathname(pathname);
  const t = notFoundStrings[isFa ? 'fa' : 'en'];
  const storeName = isFa ? 'فروشگاه اینترنتی' : 'Online store';

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-white px-4 py-8 text-zinc-900 dark:bg-black sm:px-6 sm:py-12 dark:text-zinc-50">
      <div className="relative z-10 mx-auto w-full max-w-xl text-center">
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-9 md:p-12 dark:border-zinc-800 dark:bg-zinc-950">
          {/* 404 watermark */}
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap text-[clamp(6rem,20vw,11rem)] font-extrabold leading-none text-zinc-100 dark:text-zinc-900"
          >
            404
          </span>

          <div className="relative z-10 flex flex-col items-center">
            {/* Status chip */}
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-100 px-3.5 py-1 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-500 dark:bg-zinc-400" />
              {t.errorCode}
            </span>

            {/* Glyph */}
            <div className="mb-5 inline-flex rounded-2xl border border-zinc-200 bg-zinc-100 p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <Icon
                name="Coffee"
                className="h-10 w-10 sm:h-12 sm:w-12 text-zinc-800 dark:text-zinc-200"
              />
            </div>

            <h1 className="mb-2.5 text-xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-3xl md:text-4xl">
              {t.title}
            </h1>

            <p className="mb-7 max-w-md text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-400">
              {t.description}
            </p>

            <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-3 sm:max-w-sm">
              <Link
                href="/"
                className="w-full rounded-full bg-zinc-900 px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 sm:w-auto sm:px-12 sm:text-base dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100"
              >
                {t.backHome}
              </Link>
              <Link
                href="/support"
                className="w-full rounded-full border border-zinc-300 px-6 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 sm:w-auto sm:px-8 sm:text-base dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
              >
                {t.visitSupport}
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-6 select-none text-xs text-zinc-400 dark:text-zinc-600">
          © {new Date().getFullYear()} {storeName}
        </p>
      </div>
    </div>
  );
}
