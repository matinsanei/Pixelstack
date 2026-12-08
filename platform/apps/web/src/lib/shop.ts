import { headers } from 'next/headers';
import type { ShopBrand, ShopProfile, ShopSettings } from '@/config/shops';
import { LEGACY_SHOP } from '@/core/providers/ShopContext';

function parseFullProfile(h: Awaited<ReturnType<typeof headers>>): { brand: ShopBrand; settings: ShopSettings } | null {
  try {
    const raw = h.get('x-shop-profile');
    if (!raw) return null;
    const json = Buffer.from(raw, 'base64url').toString('utf8');
    const p = JSON.parse(json);
    if (!p || typeof p !== 'object') return null;
    return {
      brand: p.brand && typeof p.brand === 'object' ? p.brand : {},
      settings: p.settings && typeof p.settings === 'object' ? p.settings : {},
    };
  } catch {
    return null;
  }
}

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
    const full = parseFullProfile(h);
    const settings: ShopSettings = {
      currency: typeof full?.settings.currency === 'string' ? full.settings.currency : 'IRT',
      authMethods: Array.isArray(full?.settings.authMethods) ? full.settings.authMethods : ['otp', 'email'],
      requireCheckoutOtp: full?.settings.requireCheckoutOtp !== false,
      themePreset: typeof full?.settings.themePreset === 'string' ? full.settings.themePreset : 'starter',
    };
    return {
      id,
      mode,
      locales: locales.length ? locales : (['fa', 'en'] as const as ShopProfile['locales']),
      channelSlug: h.get('x-shop-channel') || 'default-channel',
      domains: [],
      brand: {
        ...(h.get('x-shop-brand') ? { name: h.get('x-shop-brand')! } : {}),
        ...(full?.brand || {}),
      },
      settings,
      // Fail-open: absent header (old proxy) means known.
      known: h.get('x-shop-known') !== '0',
    };
  } catch {
    return LEGACY_SHOP;
  }
}
