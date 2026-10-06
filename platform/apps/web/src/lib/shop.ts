import { headers } from 'next/headers';
import type { ShopProfile } from '@/config/shops';
import { LEGACY_SHOP } from '@/core/providers/ShopContext';

/**
 * Server-side shop reader (RSC). The middleware stamps `x-shop-*` request
 * headers on every page request; this parses them back into a profile.
 * Falls back to legacy (full commerce, fa+en) when headers are absent
 * (tests, direct renders, middleware bypass).
 */
export async function getShopProfile(): Promise<ShopProfile> {
  try {
    const h = await headers();
    const id = h.get('x-shop-id') || 'default';
    const mode = h.get('x-shop-mode') === 'catalog' ? 'catalog' : 'full';
    const locales = (h.get('x-shop-locales') || 'fa,en')
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is 'fa' | 'en' => s === 'fa' || s === 'en');
    return {
      id,
      mode,
      locales: locales.length ? locales : (['fa', 'en'] as const as ShopProfile['locales']),
      channelSlug: h.get('x-shop-channel') || 'default-channel',
      domains: [],
      brand: {
        ...(h.get('x-shop-brand') ? { name: h.get('x-shop-brand')! } : {}),
      },
      // Fail-open: absent header (old proxy) means known.
      known: h.get('x-shop-known') !== '0',
    };
  } catch {
    return LEGACY_SHOP;
  }
}
