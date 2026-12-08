import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['fa', 'en'],
  defaultLocale: 'fa',
  // as-needed: default locale serves prefixless clean URLs (/about),
  // second locale stays prefixed (/en/about). Per-shop defaults beyond
  // fa are handled in proxy.ts (rewrite to /{default} before next-intl).
  localePrefix: 'as-needed'
});
