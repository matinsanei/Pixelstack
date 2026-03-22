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
  'https://example.com',
]

const RATE_LIMIT_WINDOW = 60 // seconds
const RATE_LIMIT_MAX = 100 // max requests per window

const MAX_REQUEST_SIZE_BYTES = 1_048_576 // 1MB limit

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
// HELPER FUNCTIONS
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
  return ALLOWED_ORIGINS.includes(origin)
}

function generateRequestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    // fallback for environments without crypto.randomUUID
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

// Simulated rate limiter storage, replace with real Redis/Upstash
const rateLimiterStore: Map<string, { count: number; windowStart: number }> = new Map()
function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const record = rateLimiterStore.get(ip)

  if (!record) {
    rateLimiterStore.set(ip, { count: 1, windowStart: now })
    return true
  }

  if (now - record.windowStart > RATE_LIMIT_WINDOW * 1000) {
    // reset window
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
// MAIN PROXY FUNCTION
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
  // WAF: Block restricted paths
  // ------------------------------
  for (const blockedPath of WAF_BLOCKED_PATHS) {
    if (pathname.startsWith(blockedPath)) {
      logRequest({
        type: 'waf_block',
        requestId,
        ip,
        path: pathname,
        message: `Blocked by WAF rule: ${blockedPath}`,
      })
      return new NextResponse('Forbidden', { status: 403 })
    }
  }

  // ------------------------------
  // Request size validation (for POST/PUT/PATCH)
  // ------------------------------
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    const contentLength = request.headers.get('content-length')
    if (contentLength && Number(contentLength) > MAX_REQUEST_SIZE_BYTES) {
      logRequest({
        type: 'request_too_large',
        requestId,
        ip,
        path: pathname,
        size: contentLength,
      })
      return new NextResponse('Payload Too Large', { status: 413 })
    }
  }

  // ------------------------------
  // Rate Limit
  // ------------------------------
  if (!checkRateLimit(ip)) {
    logRequest({
      type: 'rate_limit_exceeded',
      requestId,
      ip,
      path: pathname,
    })
    return new NextResponse('Too Many Requests', { status: 429 })
  }

  // ------------------------------
  // Bot Detection (basic)
  // ------------------------------
  if (isBot(userAgent)) {
    logRequest({
      type: 'bot_block',
      requestId,
      ip,
      path: pathname,
      ua: userAgent,
    })
    return new NextResponse('Forbidden - Bot Detected', { status: 403 })
  }

  const response = NextResponse.next()

  // ------------------------------
  // Headers: Request context
  // ------------------------------

  response.headers.set('x-request-id', requestId)
  response.headers.set('x-forwarded-for', ip)

  // ------------------------------
  // Security Headers
  // ------------------------------

  response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('X-DNS-Prefetch-Control', 'on')

  response.headers.set(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  )

  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "img-src 'self' data: https:",
      "script-src 'self'",
      //"script-src-attr 'none'", // block inline script attributes
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "connect-src 'self' https:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
    ].join('; ')
  )

  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  )

  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none')

  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin')

  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin')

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
      return new NextResponse(null, { status: 204, headers: response.headers })
    }
  }

  // ------------------------------
  // Cache-Control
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
  // Logging structured
  // ------------------------------

  logRequest({
    type: 'edge_request',
    requestId,
    ip,
    method,
    path: pathname,
    ua: userAgent,
  })

  // ------------------------------
  // Server-Timing measurement
  // ------------------------------

  const duration = performance.now() - start
  response.headers.set('Server-Timing', `edge;dur=${duration.toFixed(1)}`)

  return response
}

// ------------------------------
// MATCHER
// ------------------------------
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}