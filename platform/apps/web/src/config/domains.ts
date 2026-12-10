/**
 * Centralized Domain & URL Configuration
 *
 * Single source of truth for every public/internal URL used by the frontend.
 * All values are read from the environment (.env) — NO hardcoded domains.
 *
 * Priority for the base domain:
 *   1. NEXT_PUBLIC_DOMAIN_NAME      (explicit)
 *   2. DOMAIN_NAME                  (shared root .env)
 *   3. Derived from NEXT_PUBLIC_API_URL hostname (e.g. api.example.com -> example.com)
 */

function resolveBaseDomain(): string {
  const explicit = process.env.NEXT_PUBLIC_DOMAIN_NAME || process.env.DOMAIN_NAME;
  if (explicit) return explicit.replace(/^www\./, '');

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (apiUrl) {
    try {
      const host = new URL(apiUrl).hostname;
      const prefix = host.split('.')[0];
      if (['api', 'cms', 'media', 'admin', 'dashboard', 'artemis', 'auth', 'mail', 'haproxy'].includes(prefix)) {
        return host.split('.').slice(1).join('.');
      }
      return host;
    } catch {
      /* fall through */
    }
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const h = window.location.hostname.replace(/^www\./, '');
    if (h && h !== 'localhost' && h !== '127.0.0.1') {
      return h;
    }
  }

  return '';
}

/** Base domain — e.g. "artemify.cloud" (empty if not configured). */
export const DOMAIN_NAME = resolveBaseDomain();

/** Public website URL. */
function resolveWebsiteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_WEBSITE_URL || process.env.NEXT_PUBLIC_BASE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');

  // Derive from the public API host (e.g. api.example.com -> example.com).
  // NOTE: never string-replace '/api' — that mangles 'https://api...' into
  // 'https:/...' and produced invalid sitemap/robots/canonical URLs.
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
  if (apiUrl) {
    try {
      const url = new URL(apiUrl);
      const host = url.hostname
        .replace(/^www\./, '')
        .replace(
          /^(api|cms|media|admin|dashboard|artemis|auth|mail|haproxy)\./,
          '',
        );
      return `${url.protocol}//${host}`;
    } catch {
      /* fall through */
    }
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }

  return '';
}

export const WEBSITE_URL = resolveWebsiteUrl();

/** Public platform logo URL. */
export const PLATFORM_LOGO = process.env.NEXT_PUBLIC_LOGO_URL || '';

/** Public API (browser-facing gateway). */
export const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || '';

/** Internal API (server-side, Docker service mesh). */
export const INTERNAL_API_URL = process.env.API_BASE_URL || '';

/** Public media (MinIO) URL. */
export const MEDIA_URL = process.env.NEXT_PUBLIC_MEDIA_URL || '';

/** Public Strapi CMS URL. */
export const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL || '';

/** Public Saleor GraphQL URL. */
export const SALEOR_URL = process.env.NEXT_PUBLIC_SALEOR_URL || '';

/**
 * Resolve the correct API base URL for the current execution context.
 * Server-side uses the internal service mesh; browser uses the public gateway.
 */
export function resolveApiBaseUrl(): string {
  const IS_SERVER = typeof window === 'undefined';
  if (IS_SERVER) {
    return INTERNAL_API_URL || PUBLIC_API_URL;
  }
  return PUBLIC_API_URL;
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0']);

/**
 * Browser-safe public API base URL.
 *
 * `NEXT_PUBLIC_API_URL` is baked at dev/build start — in `dev:mocked` it is
 * `http://localhost:3001`. A phone opening the site over LAN would then
 * resolve `localhost` to *itself* and every request (incl. mocks) fails.
 * When the configured host is loopback, swap it with the page's hostname
 * at runtime. Non-loopback hosts (staging/prod gateways) pass through
 * untouched. Use this for every browser-side API base URL.
 */
export function publicApiUrl(): string {
  const configured = (PUBLIC_API_URL || '').replace(/\/+$/, '');
  if (typeof window === 'undefined' || !configured) return configured;
  try {
    const u = new URL(configured, window.location.origin);
    if (!LOOPBACK_HOSTS.has(u.hostname)) return configured;
    // Same dev server serves page + API → same origin keeps cookies simple.
    if (!u.port || u.port === window.location.port) return window.location.origin;
    u.hostname = window.location.hostname;
    return u.toString().replace(/\/+$/, '');
  } catch {
    return configured;
  }
}

/** Normalize a URL by trimming the trailing slash. */
export function normalizeUrl(url: string): string {
  return url.replace(/\/$/, '');
}