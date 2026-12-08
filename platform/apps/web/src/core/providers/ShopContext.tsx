'use client';

/**
 * Client-side shop context. Fed once by the (main) server layout from the
 * middleware-resolved profile — components read `mode`/`brand`/locales via
 * `useShop()` instead of prop-drilling. Outside a resolved request (tests,
 * storybook) it falls back to the legacy full-commerce profile.
 */
import React, { createContext, useContext } from 'react';
import type { ShopProfile } from '@/config/shops';

export const LEGACY_SHOP: ShopProfile = {
  id: 'default',
  mode: 'full',
  locales: ['fa', 'en'],
  channelSlug: 'default-channel',
  domains: [],
  brand: {},
  settings: { currency: 'IRT', authMethods: ['otp', 'email'], requireCheckoutOtp: true, themePreset: 'starter' },
  known: true,
};

const ShopContext = createContext<ShopProfile>(LEGACY_SHOP);

export function ShopProvider({
  profile,
  children,
}: {
  profile?: ShopProfile | null;
  children: React.ReactNode;
}) {
  return <ShopContext.Provider value={profile ?? LEGACY_SHOP}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopProfile {
  return useContext(ShopContext);
}

/** Convenience: catalog shops have no cart/checkout/accounts. */
export function useIsCatalog(): boolean {
  return useContext(ShopContext).mode === 'catalog';
}
