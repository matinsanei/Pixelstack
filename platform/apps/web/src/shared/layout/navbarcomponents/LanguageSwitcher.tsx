'use client';

import {useLocale, useTranslations} from 'next-intl';
import {useRouter, usePathname} from '@/i18n/navigation';

export default function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations('common');

  const toggleLocale = () => {
    const next = locale === 'fa' ? 'en' : 'fa';
    const search = typeof window !== 'undefined' ? window.location.search : '';
    router.replace(`${pathname}${search}`, {locale: next});
  };

  return (
    <button
      onClick={toggleLocale}
      className="w-[36px] h-[36px] flex items-center justify-center rounded-xl
                 bg-gray-100 dark:bg-zinc-800
                 hover:bg-gray-200 dark:hover:bg-zinc-700
                 border border-gray-300/60 dark:border-zinc-600/60
                 transition-all duration-200 shadow-sm text-xs font-bold
                 text-gray-700 dark:text-zinc-200"
      aria-label={locale === 'fa' ? 'Switch to English' : 'تغییر به فارسی'}
    >
      {locale === 'fa' ? 'EN' : 'FA'}
    </button>
  );
}
