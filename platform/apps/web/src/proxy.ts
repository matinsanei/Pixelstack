// ============================================================================
// ENTERPRISE EDGE PROXY + i18n ROUTING
// ============================================================================

import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { DOMAIN_NAME } from './config/domains';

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
  // API routes: no i18n, just proxy logic
  // ------------------------------
  if (pathname.startsWith(API_PREFIX)) {
    const response = NextResponse.next();
    const method = request.method;
    const ip = getClientIP(request);
    const origin = request.headers.get('origin');
    const requestId = generateRequestId();

    response.headers.set('x-request-id', requestId);
    response.headers.set('x-forwarded-for', ip);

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
  // Non-API: run i18n routing first
  // ------------------------------
  const i18nResponse = await handleI18nRouting(request);

  // If i18n middleware returned a redirect/rewrite, forward it
  if (i18nResponse.status >= 300 && i18nResponse.status < 400) {
    return i18nResponse;
  }

  // Merge i18n cookies into the response
  const response = NextResponse.next({
    request: { headers: request.headers },
  });

  // Copy Set-Cookie from i18n response
  const i18nCookies = i18nResponse.headers.getSetCookie?.() ?? [];
  for (const cookie of i18nCookies) {
    response.headers.append('Set-Cookie', cookie);
  }

  const ip = getClientIP(request);
  const requestId = generateRequestId();

  response.headers.set('x-request-id', requestId);
  response.headers.set('x-forwarded-for', ip);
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
    `default-src 'self'; img-src 'self' data: https: http: *.${DOMAIN}; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https: http:; frame-ancestors 'self' https://cms.${DOMAIN} http://cms.${DOMAIN}; base-uri 'self'`
  );

  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (pathname.match(/\.(jpg|jpeg|png|webp|avif|svg|ico|woff|woff2)$/)) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  if (pathname === '/') {
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|public|images|fonts|health|.well-known).*)',
  ],
};
