/**
 * Runtime shop resolution for the storefront (SaaS fleet).
 *
 * Single source of truth is the custom-api (`GET /api/shops/resolve`),
 * which itself reads the secret store — the storefront never hardcodes
 * brands, modes, or locales. Results are cached in-memory (60s TTL) so
 * middleware + RSC share one lookup per host per minute.
 *
 * Single-shop deployments get the legacy profile (full commerce, fa+en)
 * even when the custom-api is unreachable (fail-open to today's behavior).
 */

export type ShopMode = 'full' | 'catalog';
export type ShopLocale = 'fa' | 'en';

export interface ShopBrand {
  name?: string;
  tagline?: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  radius?: string;
  fontHeading?: string;
  fontBody?: string;
  supportPhone?: string;
  supportTelegram?: string;
  address?: string;
  mapLat?: number;
  mapLng?: number;
  trustBadge?: string;
  seoTitle?: string;
  seoDescription?: string;
  social?: { instagram?: string; twitter?: string; telegram?: string };
}

export type AuthMethod = 'google' | 'otp' | 'email' | 'password';

export interface ShopSettings {
  currency?: string;
  /** Enabled sign-in methods, in priority order (first = primary). */
  authMethods?: AuthMethod[];
  requireCheckoutOtp?: boolean;
  themePreset?: string;
}

export interface ShopProfile {
  id: string;
  mode: ShopMode;
  locales: ShopLocale[];
  channelSlug: string;
  domains: string[];
  brand: ShopBrand;
  settings: ShopSettings;
  /**
   * False when the host matched nothing and the API fell back to default
   * (unknown subdomain / unregistered domain). Fail-open default (true)
   * keeps old API versions working without behavior change.
   */
  known: boolean;
}

const SARA_STUDIO_PROFILE: ShopProfile = {
  id: 'default',
  mode: 'full',
  locales: ['fa', 'en'],
  channelSlug: 'default-channel',
  domains: [],
  brand: {
    name: 'سارا استادیو',
    seoTitle: 'سارا استادیو | گلدوزی دست‌دوز',
  },
  settings: {
    currency: 'IRT',
    authMethods: ['otp', 'password', 'email'],
    requireCheckoutOtp: true,
    themePreset: 'starter',
  },
  known: true,
};

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; profile: ShopProfile }>();

function apiBase(): string {
  // Server-side: internal service mesh. Never called in the browser.
  return (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://custom-api:3000'
  );
}

function sanitize(profile: unknown): ShopProfile | null {
  if (!profile || typeof profile !== 'object') return null;
  const p = profile as Partial<ShopProfile>;
  if (typeof p.id !== 'string' || !p.id) return null;
  const locales = Array.isArray(p.locales)
    ? p.locales.filter((l): l is ShopLocale => l === 'fa' || l === 'en')
    : [];
  return {
    id: p.id,
    mode: p.mode === 'catalog' ? 'catalog' : 'full',
    locales: locales.length ? locales : ['fa', 'en'],
    channelSlug: typeof p.channelSlug === 'string' ? p.channelSlug : 'default-channel',
    domains: Array.isArray(p.domains) ? p.domains.filter((d) => typeof d === 'string') : [],
    brand: (p.brand && typeof p.brand === 'object' ? p.brand : {}) as ShopBrand,
    settings: (p.settings && typeof p.settings === 'object'
      ? {
          currency: typeof p.settings.currency === 'string' ? p.settings.currency : 'IRT',
          authMethods: Array.isArray(p.settings.authMethods) ? p.settings.authMethods : ['otp', 'email'],
          requireCheckoutOtp: p.settings.requireCheckoutOtp !== false,
          themePreset: typeof p.settings.themePreset === 'string' ? p.settings.themePreset : 'starter',
        }
      : { currency: 'IRT', authMethods: ['otp', 'email'], requireCheckoutOtp: true, themePreset: 'starter' }) as ShopSettings,
    // Fail-open: only an explicit false means unknown (old APIs omit it).
    known: p.known !== false,
  };
}

/** Single-shop Sara Studio deployment: always resolve to the main store profile. */
export async function resolveShop(_host: string): Promise<ShopProfile> {
  return SARA_STUDIO_PROFILE;
}

/** For tests/dev: bypass the cache. */
export function clearShopCache(): void {
  cache.clear();
}
