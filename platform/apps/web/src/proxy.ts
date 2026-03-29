// ============================================================================
// ENTERPRISE EDGE PROXY (Next.js 16)
// High‑performance request boundary
// ============================================================================

import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// ------------------------------
// CONFIGURATION
// ------------------------------

const API_PREFIX = '/api/'

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://pixelstack.cloud',
  'https://pixelstack.cloud',
]

const EXTRA_ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN

const RATE_LIMIT_WINDOW = 60
const RATE_LIMIT_MAX = 100

const MAX_REQUEST_SIZE_BYTES = 1_048_576

const WAF_BLOCKED_PATHS = [
  '/wp-admin',
  '/phpmyadmin',
  '/.env',
  '/.git',
]

const BOT_USER_AGENTS = [
  /bot/i,
  /spider/i,
  /curl/i,
  /wget/i,
  /python-requests/i,
]

// ------------------------------
// HELPERS
// ------------------------------

function getClientIP(req: NextRequest): string {
  const h = req.headers
  return (
    h.get('cf-connecting-ip') ||
    h.get('x-real-ip') ||
    h.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown'
  )
}

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false

  if (ALLOWED_ORIGINS.includes(origin)) return true

  if (EXTRA_ALLOWED_ORIGIN && origin === EXTRA_ALLOWED_ORIGIN) return true

  return false
}

function generateRequestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return Math.random().toString(36).slice(2, 12)
  }
}

function logRequest(data: object) {
  console.log(JSON.stringify(data))
}

function isBot(userAgent: string | null): boolean {
  if (!userAgent) return false
  return BOT_USER_AGENTS.some((regex) => regex.test(userAgent))
}

// ------------------------------
// RATE LIMIT (memory)
// ------------------------------

const rateLimiterStore: Map<string, { count: number; windowStart: number }> = new Map()

function checkRateLimit(ip: string): boolean {

  const now = Date.now()
  const record = rateLimiterStore.get(ip)

  if (!record) {
    rateLimiterStore.set(ip, { count: 1, windowStart: now })
    return true
  }

  if (now - record.windowStart > RATE_LIMIT_WINDOW * 1000) {
    rateLimiterStore.set(ip, { count: 1, windowStart: now })
    return true
  }

  if (record.count >= RATE_LIMIT_MAX) {
    return false
  }

  record.count += 1
  return true
}

// ------------------------------
// MAIN PROXY
// ------------------------------

export async function proxy(request: NextRequest) {

  const start = performance.now()
  const requestId = generateRequestId()

  const { pathname } = request.nextUrl
  const method = request.method
  const ip = getClientIP(request)
  const origin = request.headers.get('origin')
  const userAgent = request.headers.get('user-agent')

  // ------------------------------
  // WAF
  // ------------------------------

  for (const blockedPath of WAF_BLOCKED_PATHS) {

    if (pathname.startsWith(blockedPath)) {

      logRequest({
        type: 'waf_block',
        requestId,
        ip,
        path: pathname,
      })

      return new NextResponse('Forbidden', { status: 403 })

    }

  }

  // ------------------------------
  // Payload size
  // ------------------------------

  if (['POST', 'PUT', 'PATCH'].includes(method)) {

    const contentLength = request.headers.get('content-length')

    if (contentLength && Number(contentLength) > MAX_REQUEST_SIZE_BYTES) {

      return new NextResponse('Payload Too Large', { status: 413 })

    }

  }

  // ------------------------------
  // Rate limit
  // ------------------------------

  if (!checkRateLimit(ip)) {

    return new NextResponse('Too Many Requests', { status: 429 })

  }

  // ------------------------------
  // Bot detection
  // ------------------------------

  if (isBot(userAgent)) {

    return new NextResponse('Forbidden - Bot', { status: 403 })

  }

  const response = NextResponse.next()

  // ------------------------------
  // Request headers
  // ------------------------------

  response.headers.set('x-request-id', requestId)
  response.headers.set('x-forwarded-for', ip)

  // ------------------------------
  // Security headers
  // ------------------------------

  response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  response.headers.set('X-DNS-Prefetch-Control', 'on')

  const isHTTPS = request.nextUrl.protocol === 'https:'

  if (isHTTPS) {

    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    )

    response.headers.set(
      'Cross-Origin-Opener-Policy',
      'same-origin'
    )

  }

  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "img-src 'self' data: https: http: *.pixelstack.cloud;",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "connect-src 'self' https: http:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
    ].join('; ')
  )

  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  )

  // ------------------------------
  // CORS
  // ------------------------------

  if (pathname.startsWith(API_PREFIX)) {

    if (isAllowedOrigin(origin)) {

      response.headers.set('Access-Control-Allow-Origin', origin!)
      response.headers.set('Access-Control-Allow-Credentials', 'true')

    }

    response.headers.set(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    )

    response.headers.set(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, x-device-id, x-request-id'
    )

    response.headers.set('Vary', 'Origin')

    if (method === 'OPTIONS') {

      return new NextResponse(null, {
        status: 204,
        headers: response.headers,
      })

    }

  }

  // ------------------------------
  // Cache
  // ------------------------------

  if (pathname.match(/\.(jpg|jpeg|png|webp|avif|svg|ico|woff|woff2)$/)) {

    response.headers.set(
      'Cache-Control',
      'public, max-age=31536000, immutable'
    )

  }

  if (pathname === '/') {

    response.headers.set(
      'Cache-Control',
      'public, s-maxage=60, stale-while-revalidate=300'
    )

  }

  // ------------------------------
  // Logging
  // ------------------------------

  logRequest({
    type: 'edge_request',
    requestId,
    ip,
    method,
    path: pathname,
    ua: userAgent,
  })

  const duration = performance.now() - start

  response.headers.set(
    'Server-Timing',
    `edge;dur=${duration.toFixed(1)}`
  )

  return response
}

// ------------------------------
// MATCHER (CRITICAL)
// ------------------------------

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - API routes are handled by their own logic
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - health (Varnish health check endpoint)
     * - Other static assets in /public
     */
    '/((?!api|_next/static|_next/image|favicon.ico|health|robots.txt|sitemap.xml|manifest.json|public).*)',
  ],
};