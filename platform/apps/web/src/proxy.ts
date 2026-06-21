// ============================================================================
// ENTERPRISE EDGE PROXY (Optimized for Performance)
// ============================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// ------------------------------
// CONFIGURATION
// ------------------------------

const API_PREFIX = '/api/';

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://pixelstack.cloud',
  'https://pixelstack.cloud',
];

const EXTRA_ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

const WAF_BLOCKED_PATHS = ['/wp-admin', '/phpmyadmin', '/.env', '/.git'];

// ------------------------------
// HELPERS (Lightweight)
// ------------------------------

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

// ✅ لاگ فقط در حالت development (نه production)
const isDev = process.env.NODE_ENV === 'development';

function logRequest(data: object) {
  if (isDev) {
    console.log(JSON.stringify(data));
  }
}

// ------------------------------
// MAIN PROXY
// ------------------------------

export async function proxy(request: NextRequest) {
  const start = performance.now();
  const requestId = generateRequestId();
  const { pathname } = request.nextUrl;
  const method = request.method;
  const ip = getClientIP(request);
  const origin = request.headers.get('origin');

  // ------------------------------
  // WAF (سبک و سریع)
  // ------------------------------
  for (const blockedPath of WAF_BLOCKED_PATHS) {
    if (pathname.startsWith(blockedPath)) {
      logRequest({ type: 'waf_block', requestId, ip, path: pathname });
      return new NextResponse('Forbidden', { status: 403 });
    }
  }

  // ------------------------------
  // Payload size (فقط درخواست‌های سنگین)
  // ------------------------------
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    const contentLength = request.headers.get('content-length');
    if (contentLength && Number(contentLength) > 1_048_576) {
      return new NextResponse('Payload Too Large', { status: 413 });
    }
  }

  // ------------------------------
  // پاسخ اصلی
  // ------------------------------
  const response = NextResponse.next();

  // ------------------------------
  // Request ID
  // ------------------------------
  response.headers.set('x-request-id', requestId);
  response.headers.set('x-forwarded-for', ip);

  // ------------------------------
  // Security Headers (فشرده‌تر)
  // ------------------------------
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-DNS-Prefetch-Control', 'on');

  // HSTS (فقط HTTPS)
  if (request.nextUrl.protocol === 'https:') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
    response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  }

  // ✅ CSP فشرده‌تر (یک خط)
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https: http: *.pixelstack.cloud; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https: http:; frame-ancestors 'self'; base-uri 'self'"
  );

  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  );

  // ------------------------------
  // CORS (فقط برای API)
  // ------------------------------
  if (pathname.startsWith(API_PREFIX)) {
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
      return new NextResponse(null, {
        status: 204,
        headers: response.headers,
      });
    }
  }

  // ------------------------------
  // Cache (بهینه)
  // ------------------------------
  if (pathname.match(/\.(jpg|jpeg|png|webp|avif|svg|ico|woff|woff2)$/)) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  if (pathname === '/') {
    response.headers.set(
      'Cache-Control',
      'public, s-maxage=60, stale-while-revalidate=300'
    );
  }

  // ------------------------------
  // Logging (فقط در dev)
  // ------------------------------
  logRequest({
    type: 'edge_request',
    requestId,
    ip,
    method,
    path: pathname,
  });

  const duration = performance.now() - start;
  response.headers.set('Server-Timing', `edge;dur=${duration.toFixed(1)}`);

  return response;
}

// ------------------------------
// MATCHER (بهینه‌شده - فقط مسیرهای ضروری)
// ------------------------------
export const config = {
  matcher: [
    /*
     * ✅ فقط مسیرهایی که واقعاً نیاز به Middleware دارند:
     * - صفحات اصلی (برای کش و هدرها)
     * - API (برای CORS)
     * - ❌ حذف فایل‌های استاتیک و تصاویر (برای کاهش بار)
     */
    '/',
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|public|health).*)',
  ],
};