// ============================================================================
// ENTERPRISE EDGE PROXY + i18n ROUTING
// ============================================================================

import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { DOMAIN_NAME } from './config/domains';
import { resolveShop } from './config/shops';
import type { ShopProfile } from './config/shops';

const FALLBACK_SHOP: ShopProfile = {
  id: 'default',
  mode: 'full',
  locales: ['fa', 'en'],
  channelSlug: 'default-channel',
  domains: [],
  brand: {},
  settings: { currency: 'IRT', authMethods: ['otp', 'email'], requireCheckoutOtp: true, themePreset: 'starter' },
  known: true,
};

const DOMAIN = DOMAIN_NAME;

const handleI18nRouting = createMiddleware({
  ...routing,
  // Always default to Persian (fa) on first visit instead of detecting
  // the browser's Accept-Language header (which would route English
  // browsers to /en). Bilingual switching still works via /fa and /en.
  localeDetection: false,
});

const API_PREFIX = '/api/';

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  `http://${DOMAIN}`,
  `https://${DOMAIN}`,
  `http://www.${DOMAIN}`,
  `https://www.${DOMAIN}`,
];

const EXTRA_ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

const WAF_BLOCKED_PATHS = ['/wp-admin', '/phpmyadmin', '/.env', '/.git'];

// ---------------------------------------------------------------------------
// SHARED-CACHE POLICY (Varnish / CDN / browser)
// ---------------------------------------------------------------------------
// next-intl's middleware reads the NEXT_LOCALE cookie on every request, which
// opts every route into DYNAMIC rendering — Next then emits
// `Cache-Control: no-store` for all pages. That silently disables the ENTIRE
// cache chain (Next ISR → Varnish → browser) and forces a full backend render
// on every single request: the #1 cause of slowdown under load.
//
// These rules re-assert an explicit cache policy per route, matching each
// page's ISR revalidate window, so the HTML can be served from Varnish/CDN.
// Rules are evaluated top-down; the first match wins. Dynamic/authenticated
// routes (auth, dashboard, cart, checkout, payment, blog, search, API) are
// intentionally ABSENT → they keep `no-store` and are never cached.
const CACHE_POLICY: Array<{ pattern: RegExp; value: string }> = [
  // Home — ISR revalidate 60s
  { pattern: /^\/(fa|en)\/?$/, value: 'public, max-age=60, s-maxage=60, stale-while-revalidate=300' },
  // Product list — ISR revalidate 60s
  { pattern: /^\/(fa|en)\/products/, value: 'public, max-age=60, s-maxage=60, stale-while-revalidate=300' },
  // Product detail — ISR revalidate 300s
  { pattern: /^\/(fa|en)\/product\//, value: 'public, max-age=300, s-maxage=300, stale-while-revalidate=600' },
  // Categories varies by User-Agent (mobile vs desktop) while NGINX micro-cache
  // does not include User-Agent in its key; intentionally omitted to retain no-store.
  // Static content pages (FAQ / support / license)
  { pattern: /^\/(fa|en)\/faq$/, value: 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' },
  // CMS content pages ([...slug], ISR revalidate 120s) — excludes every
  // dynamic / authenticated route via negative lookahead.
  {
    pattern: /^\/(fa|en)\/(?!auth\/|dashboard|account|cart|checkout|payment|blog|search|order-success|products|product\/|categories)([\w-]+)(\/|$)/,
    value: 'public, max-age=120, s-maxage=120, stale-while-revalidate=600',
  },
];

function getClientIP(req: NextRequest): string {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown'
  );
}

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (EXTRA_ALLOWED_ORIGIN && origin === EXTRA_ALLOWED_ORIGIN) return true;
  return false;
}

function generateRequestId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

// Harden the NEXT_LOCALE cookie (audit [999961]/[95]) without disturbing the
// existing attributes next-intl emits (Path, SameSite). HttpOnly is always safe
// — routing reads it server-side. Secure only when the edge request is HTTPS.
// Max-Age is added so the cookie is not a session cookie (browser-closing
// would otherwise never persist it and it shows no expiry in devtools).
function hardenLocaleCookie(cookie: string, isHttps: boolean): string {
  const lower = cookie.toLowerCase();
  const extras: string[] = [];
  if (!lower.includes('httponly')) extras.push('HttpOnly');
  if (isHttps && !lower.includes('secure')) extras.push('Secure');
  if (!lower.includes('max-age') && !lower.includes('expires')) {
    extras.push('Max-Age=31536000'); // 1 year
  }
  return extras.length ? `${cookie}; ${extras.join('; ')}` : cookie;
}

const isDev = process.env.NODE_ENV === 'development';

function logRequest(data: object) {
  if (isDev) {
    console.log(JSON.stringify(data));
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ------------------------------
  // WAF
  // ------------------------------
  for (const blockedPath of WAF_BLOCKED_PATHS) {
    if (pathname.startsWith(blockedPath)) {
      return new NextResponse('Forbidden', { status: 403 });
    }
  }

  // ------------------------------
  // Canonical social home: www is not a shop — everything on www belongs
  // on the apex (path + query preserved). Runs before shop resolution so
  // no registry lookup is wasted on the alias host.
  // ------------------------------
  const edgeHost = (request.headers.get('host') || '').toLowerCase().split(':')[0] || '';
  const apexHost = DOMAIN.toLowerCase();
  if (edgeHost === `www.${apexHost}`) {
    const url = request.nextUrl.clone();
    url.hostname = apexHost;
    url.port = '';
    url.protocol = 'https:';
    return NextResponse.redirect(url);
  }

  // ------------------------------
  // API routes: no i18n, just proxy logic
  // ------------------------------
  if (pathname.startsWith(API_PREFIX)) {
    const response = NextResponse.next();
    const method = request.method;
    const ip = getClientIP(request);
    const origin = request.headers.get('origin');
    const requestId = generateRequestId();

    response.headers.set('x-request-id', requestId);
    // NOTE: X-Forwarded-For is a REQUEST header. Never reflect it back to the
    // browser — doing so leaks the client IP and assists origin discovery.
    // (see security audit finding [999979]). The IP stays available via
    // getClientIP() for server-side logging below.
    if (isDev) logRequest({ method, ip, requestId });

    if (isAllowedOrigin(origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin!);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    }
    response.headers.set(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    );
    response.headers.set(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, x-device-id, x-request-id'
    );
    response.headers.set('Vary', 'Origin');

    if (method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: response.headers });
    }

    return response;
  }

  // ------------------------------
  // Non-API: resolve shop, stamp headers, locale + mode guards
  // ------------------------------
  const host = request.headers.get('host') || '';
  const shop: ShopProfile = await resolveShop(host).catch(() => FALLBACK_SHOP);

  // Unknown shop address (e.g. a typo'd `<slug>.artemify.cloud`): render a
  // branded "store not found" page instead of silently serving the wrong
  // shop. Scoped to the managed subdomain space only — apex, custom (BYOD)
  // and local/dev hosts keep the legacy fallback and never 404 here.
  const bareHost = host.toLowerCase().split(':')[0] || '';
  // SEO policy (hub): auto-subdomain shops (<slug>.artemify.cloud) are
  // ALWAYS noindex — the operator takes no indexing risk for shops without
  // their own domain. Custom-domain shops are indexable. Applied as
  // X-Robots-Tag (covers every response incl. cached/edge) — page-level
  // robots meta is a second layer, not the enforcement.
  const hubBase = (process.env.NEXT_PUBLIC_HUB_BASE_DOMAIN || 'artemify.cloud').toLowerCase();
  const noIndexHost = bareHost.endsWith(`.${hubBase}`);
  const applyNoIndex = (res: NextResponse): NextResponse => {
    if (noIndexHost) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  };
  if (
    !shop.known &&
    bareHost.endsWith(`.${hubBase}`) &&
    pathname !== '/store-not-found' &&
    !pathname.startsWith('/store-not-found/')
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/store-not-found';
    url.search = '';
    return applyNoIndex(NextResponse.rewrite(url));
  }

  // Apex home is the social product (feed/messenger), not the shop
  // storefront: artemify.cloud/ lands on the feed. Scoped to the bare apex
  // host only — shop subdomains and custom domains keep their own home.
  // Prefixless /feed resolves to the default locale via the i18n rewrite
  // below; an explicit /fa|/en prefix is preserved.
  // Disabled on localhost and in mocked mode so shop development and local storefront testing work correctly.
  const isLocalOrMocked = bareHost === 'localhost' || bareHost === '127.0.0.1' || process.env.NEXT_PUBLIC_MOCKED === '1';
  if (!isLocalOrMocked && bareHost === apexHost && (pathname === '/' || /^\/(fa|en)\/?$/.test(pathname))) {
    const m = pathname.match(/^\/(fa|en)(?=\/|$)/);
    const url = request.nextUrl.clone();
    url.pathname = m ? `/${m[1]}/feed` : '/feed';
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  // Apex auth is hub-style (email OTP + Google on /auth): the password form
  // at /auth/login is disabled for the social profile, so deep links land
  // on the working page instead of a "method locked" wall. Locale prefix
  // and query string are preserved.
  if (bareHost === apexHost) {
    const loginMatch = pathname.match(/^\/(fa|en)\/auth\/login(\/|$)/) || pathname.match(/^\/auth\/login(\/|$)/);
    if (loginMatch) {
      const url = request.nextUrl.clone();
      url.pathname = pathname.replace('/auth/login', '/auth').replace(/\/+$/, '') || '/auth';
      url.search = request.nextUrl.search;
      return NextResponse.redirect(url);
    }
  }
  const shopHeaders = new Headers(request.headers);
  shopHeaders.set('x-shop-id', shop.id);
  shopHeaders.set('x-shop-mode', shop.mode);
  shopHeaders.set('x-shop-locales', shop.locales.join(','));
  shopHeaders.set('x-shop-channel', shop.channelSlug);
  shopHeaders.set('x-shop-known', shop.known ? '1' : '0');
  if (shop.brand.name) shopHeaders.set('x-shop-brand', shop.brand.name);
  // Full profile as one header (base64url JSON, ~1-2KB): downstream RSC
  // parse brand + settings without another API round-trip. Granular
  // x-shop-* headers above stay for backward compat.
  try {
    const profileJson = JSON.stringify({ brand: shop.brand || {}, settings: shop.settings || {} });
    shopHeaders.set('x-shop-profile', Buffer.from(profileJson, 'utf8').toString('base64url'));
  } catch {
    /* profile travels light — granular headers still apply */
  }

  const withShopHeaders = (res: NextResponse): NextResponse => {
    // Propagate to the client where useful (branding CSS var).
    if (shop.brand.primaryColor) {
      res.headers.set('x-shop-primary-color', shop.brand.primaryColor);
    }
    return res;
  };

  const applySecurityHeaders = (res: NextResponse): NextResponse => {
    res.headers.set('x-request-id', generateRequestId());
    res.headers.set('X-Content-Type-Options', 'nosniff');
    res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.headers.set('X-DNS-Prefetch-Control', 'on');
    if (request.nextUrl.protocol === 'https:') {
      res.headers.set(
        'Strict-Transport-Security',
        'max-age=63072000; includeSubDomains; preload'
      );
      res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    }
    res.headers.set(
      'Content-Security-Policy',
      `default-src 'self'; img-src 'self' data: blob: https://images.unsplash.com https://api.${DOMAIN} https://media.${DOMAIN} https://api-saleor.${DOMAIN} https://*.googleusercontent.com; media-src 'self' blob: https://media.${DOMAIN}; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' blob: https://api.${DOMAIN} https://media.${DOMAIN} https://api-saleor.${DOMAIN} wss://rt.${DOMAIN} https://rt.${DOMAIN}; frame-ancestors 'self' https://cms.${DOMAIN} http://cms.${DOMAIN}; base-uri 'self'; form-action 'self'`
    );
    res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    return res;
  };

  // Commerce guards for catalog-mode shops (no Saleor accounts/checkout).
  // /cart + /checkout render catalog branches internally; order-success
  // polls the generic payment status (shared tables) so it works too.
  // Only the account dashboard (Saleor-backed) redirects home.
  const barePath = pathname.replace(/^\/(fa|en)(?=\/|$)/, '') || '/';
  if (shop.mode === 'catalog') {
    const first = barePath.split('/')[1] || '';
    if (['dashboard'].includes(first)) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      url.search = '';
      return withShopHeaders(NextResponse.redirect(url));
    }
  }

  // Single-locale shops: canonical URLs carry NO prefix. Rewrite internally
  // to the prefixed route (next-intl keeps working, URL stays clean); foreign
  // prefixes redirect to the clean form.
  if (shop.locales.length === 1) {
    const only = shop.locales[0]!;
    const m = pathname.match(/^\/(fa|en)(?=\/|$)/);
    if (m && m[1] !== only) {
      // Wrong locale → clean URL (which rewrites to the right locale below).
      // 308 permanent: the strip is a property of THIS shop's locale list;
      // caching it spares mobile clients the extra hop on every navigation
      // (stale-tab RSC prefetches hitting /en/* previously chained two 307s
      // each time and mobile browsers surfaced redirect storms).
      const url = request.nextUrl.clone();
      url.pathname = barePath;
      url.search = request.nextUrl.search;
      return withShopHeaders(NextResponse.redirect(url, 308));
    }
    if (m && m[1] === only) {
      // Correct prefix typed/bookmarked → canonical clean URL.
      const url = request.nextUrl.clone();
      url.pathname = barePath;
      url.search = request.nextUrl.search;
      return withShopHeaders(NextResponse.redirect(url));
    }
    const url = request.nextUrl.clone();
    url.pathname = `/${only}${pathname === '/' ? '' : pathname}`;
    const rewritten = applyNoIndex(NextResponse.rewrite(url, { request: { headers: shopHeaders } }));
    // Edge caching must see the EFFECTIVE (prefixed) path — otherwise the
    // shared-cache rules below (which match /fa|en prefixes) never fire and
    // single-locale shops silently lose Varnish/ISR caching.
    for (const rule of CACHE_POLICY) {
      if (rule.pattern.test(url.pathname)) {
        rewritten.headers.set('Cache-Control', rule.value);
        break;
      }
    }
    return applySecurityHeaders(withShopHeaders(rewritten));
  }

  // Multi-locale shops with a non-fa default (e.g. en-first shops):
  // prefixless URL = default locale. Rewrite internally to /{default}
  // BEFORE next-intl (whose global default is fa); default-prefixed URLs
  // 308 to the canonical prefixless form (link equity preserved).
  // Explicit prefix always wins — cookie/account never override a URL.
  const shopDefault = shop.locales[0] || 'fa';
  if (shop.locales.length > 1 && shopDefault !== 'fa') {
    const m = pathname.match(/^\/(fa|en)(?=\/|$)/);
    if (m && m[1] === shopDefault) {
      const url = request.nextUrl.clone();
      url.pathname = barePath;
      url.search = request.nextUrl.search;
      return withShopHeaders(NextResponse.redirect(url, 308));
    }
    if (!m) {
      const url = request.nextUrl.clone();
      url.pathname = `/${shopDefault}${pathname === '/' ? '' : pathname}`;
      const rewritten = applyNoIndex(NextResponse.rewrite(url, { request: { headers: shopHeaders } }));
      const hasAuthCreds = Boolean(
        request.headers.get('authorization') ||
          request.cookies.get('session-token') ||
          request.cookies.get('accessToken') ||
          request.cookies.get('refreshToken') ||
          request.cookies.get('__prerender_bypass') ||
          request.cookies.get('__next_preview_data'),
      );
      if (hasAuthCreds) {
        rewritten.headers.set('Cache-Control', 'private, no-store');
      } else {
        for (const rule of CACHE_POLICY) {
          if (rule.pattern.test(url.pathname)) {
            rewritten.headers.set('Cache-Control', rule.value);
            break;
          }
        }
      }
      return applySecurityHeaders(withShopHeaders(rewritten));
    }
  }
  // ------------------------------
  // Non-API: run i18n routing first
  // ------------------------------
  const i18nResponse = await handleI18nRouting(request);

  // If i18n middleware returned a redirect, forward it
  if (i18nResponse.status >= 300 && i18nResponse.status < 400) {
    return withShopHeaders(i18nResponse);
  }

  // as-needed prefixes resolve prefixless URLs (`/`, `/about`) via an
  // INTERNAL rewrite: status 200 + `x-middleware-rewrite` header, NOT a
  // redirect. No `/` route exists, so dropping this header 404s every
  // prefixless URL. Forward the rewrite with shop headers, cookie
  // hardening, noindex and the shared-cache policy applied to the
  // EFFECTIVE (prefixed) path.
  const rewriteTarget = i18nResponse.headers.get('x-middleware-rewrite');
  if (rewriteTarget) {
    const url = new URL(rewriteTarget, request.nextUrl.origin);
    const rewritten = applyNoIndex(
      NextResponse.rewrite(url, { request: { headers: shopHeaders } }),
    );
    const rewriteHttps = request.nextUrl.protocol === 'https:';
    for (const cookie of i18nResponse.headers.getSetCookie?.() ?? []) {
      if (cookie.startsWith('NEXT_LOCALE=')) {
        rewritten.headers.append('Set-Cookie', hardenLocaleCookie(cookie, rewriteHttps));
      } else {
        rewritten.headers.append('Set-Cookie', cookie);
      }
    }
    for (const rule of CACHE_POLICY) {
      if (rule.pattern.test(url.pathname)) {
        rewritten.headers.set('Cache-Control', rule.value);
        break;
      }
    }
    return applySecurityHeaders(withShopHeaders(rewritten));
  }

  // Merge i18n cookies into the response
  const response = NextResponse.next({
    request: { headers: shopHeaders },
  });

  // Copy Set-Cookie from i18n response, hardening NEXT_LOCALE with the flags
  // the audit flagged ([999961]/[95]): HttpOnly (next-intl reads it server-side
  // via cookies(), so JS access isn't needed) and Secure when on HTTPS.
  const isHttps = request.nextUrl.protocol === 'https:';
  const i18nCookies = i18nResponse.headers.getSetCookie?.() ?? [];
  for (const cookie of i18nCookies) {
    if (cookie.startsWith('NEXT_LOCALE=')) {
      response.headers.append('Set-Cookie', hardenLocaleCookie(cookie, isHttps));
    } else {
      response.headers.append('Set-Cookie', cookie);
    }
  }

  const requestId = generateRequestId();

  response.headers.set('x-request-id', requestId);
  // X-Forwarded-For must not be reflected to the client — see audit [999979].
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-DNS-Prefetch-Control', 'on');

  if (request.nextUrl.protocol === 'https:') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
    response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  }

  response.headers.set(
    'Content-Security-Policy',
    // Tightened per security audit: drop wildcard `https:`/`http:` from
    // connect-src/img-src (those allowed arbitrary exfil + http downgrade).
    // 'unsafe-eval' is required by Artemis (new Function() server-driven UI);
    // 'unsafe-inline' is retained for now — nonce migration is a follow-up task.
    `default-src 'self'; img-src 'self' data: blob: https://images.unsplash.com https://api.${DOMAIN} https://media.${DOMAIN} https://api-saleor.${DOMAIN} https://*.googleusercontent.com; media-src 'self' blob: https://media.${DOMAIN}; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' blob: https://api.${DOMAIN} https://media.${DOMAIN} https://api-saleor.${DOMAIN} wss://rt.${DOMAIN} https://rt.${DOMAIN}; frame-ancestors 'self' https://cms.${DOMAIN} http://cms.${DOMAIN}; base-uri 'self'; form-action 'self'`
  );

  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (pathname.match(/\.(jpg|jpeg|png|webp|avif|svg|ico|woff|woff2)$/)) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  // Re-assert the shared-cache policy per route (overrides Next's no-store that
  // the i18n middleware forces). First matching rule wins.
  for (const rule of CACHE_POLICY) {
    if (rule.pattern.test(pathname)) {
      response.headers.set('Cache-Control', rule.value);
      break;
    }
  }

  return applyNoIndex(response);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|ai-catalog.json|llms.txt|public|images|media|fonts|health|mock|spoiler|wallpaper|emoji|wasm|.well-known|[^/]+\\.(?:js|mjs|wasm|png|jpg|jpeg|webp|avif|svg|ico|woff|woff2|txt|json)).*)',
  ],
};
