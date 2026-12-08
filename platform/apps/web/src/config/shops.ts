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

const LEGACY_PROFILE: ShopProfile = {
  id: 'default',
  mode: 'full',
  locales: ['fa', 'en'],
  channelSlug: 'default-channel',
  domains: [],
  brand: {},
  settings: { currency: 'IRT', authMethods: ['otp', 'email'], requireCheckoutOtp: true, themePreset: 'starter' },
  known: true,
};

// Artemify social home (apex). Multi-tenancy is parked: the apex host never
// hits the shop registry — it is the English-only social product with its
// own brand, email+Google auth (same as the hub) and no shop chrome.
const ARTEMIFY_SOCIAL_PROFILE: ShopProfile = {
  id: 'artemify',
  mode: 'full',
  // Single 'en' locale: canonical URLs stay prefixless AND every /fa URL
  // redirects to the clean form (proxy single-locale branch). English locked.
  locales: ['en'],
  channelSlug: 'default-channel',
  domains: [],
  // NOTE: no brand.logoUrl here on purpose. The house mark ships as a
  // white/dark twin pair and <Logo> swaps them per theme; pinning the white
  // /images/logo.png as a "custom" logo disables the swap and renders the
  // mark white-on-white in light mode (header + /auth).
  brand: { name: 'Artemify' },
  settings: { currency: 'IRT', authMethods: ['email'], requireCheckoutOtp: true, themePreset: 'starter' },
  known: true,
};

function apexHost(): string {
  const base = (process.env.NEXT_PUBLIC_DOMAIN_NAME || process.env.DOMAIN_NAME || 'artemify.cloud')
    .toLowerCase().replace(/^www\./, '');
  return base;
}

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

/** Resolve the shop owning `host` (server-only — uses internal API URL). */
export async function resolveShop(host: string): Promise<ShopProfile> {
  const key = (host || '').toLowerCase().split(':')[0] || 'default';
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.profile;
  // Apex is the social product, not a shop — short-circuit before the registry.
  if (key === apexHost()) {
    cache.set(key, { at: Date.now(), profile: ARTEMIFY_SOCIAL_PROFILE });
    return ARTEMIFY_SOCIAL_PROFILE;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(
        `${apiBase()}/api/shops/resolve?host=${encodeURIComponent(key)}`,
        { signal: controller.signal, cache: 'no-store' },
      );
      if (res.ok) {
        const profile = sanitize(await res.json().catch(() => null));
        if (profile) {
          cache.set(key, { at: Date.now(), profile });
          return profile;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    /* fail-open to legacy below */
  }
  cache.set(key, { at: Date.now(), profile: LEGACY_PROFILE });
  return LEGACY_PROFILE;
}

/** For tests/dev: bypass the cache. */
export function clearShopCache(): void {
  cache.clear();
}
