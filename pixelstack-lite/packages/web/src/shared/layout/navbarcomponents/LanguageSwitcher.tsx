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
    router.replace(pathname, {locale: next});
  };

  return (
    <button
      onClick={toggleLocale}
      className="px-3 py-1.5 text-sm font-medium rounded-lg border border-border
                 hover:bg-surface-hover transition-colors cursor-pointer
                 text-text-secondary hover:text-text-primary"
      aria-label={locale === 'fa' ? 'Switch to English' : 'تغییر به فارسی'}
    >
      {locale === 'fa' ? 'EN' : 'FA'}
    </button>
  );
}
