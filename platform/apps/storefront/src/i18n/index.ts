import en from '../messages/en.json';
import fa from '../messages/fa.json';

export const LOCALES = ['en', 'fa'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

const dictionaries: Record<Locale, any> = { en, fa };

/**
 * Get the full translation dictionary for a locale
 */
export function getTranslations(locale?: string) {
  const loc: Locale = locale === 'fa' ? 'fa' : 'en';
  const dict = dictionaries[loc] || dictionaries.en;

  return function t(key: string, fallback?: string): string {
    const parts = key.split('.');
    let val: any = dict;
    for (const part of parts) {
      if (val && typeof val === 'object' && part in val) {
        val = val[part];
      } else {
        return fallback || key;
      }
    }
    return typeof val === 'string' ? val : fallback || key;
  };
}

/**
 * Helper to determine direction
 */
export function getDirection(locale?: string): 'ltr' | 'rtl' {
  return locale === 'fa' ? 'rtl' : 'ltr';
}

/**
 * Format localized price
 */
export function formatLocalizedPrice(amount: number, locale: string = 'en'): string {
  if (locale === 'fa') {
    return new Intl.NumberFormat('fa-IR').format(amount) + ' تومان';
  }
  // In USD / Int format (approximate demo conversion rate or clean currency)
  const usdAmount = (amount / 60000).toFixed(2);
  return '$' + new Intl.NumberFormat('en-US').format(Number(usdAmount));
}
