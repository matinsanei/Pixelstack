// ===========================================================================
// PROXY - HIGH-PERFORMANCE REQUEST HANDLER (Next.js 16+)
// Renamed from middleware.ts to proxy.ts for clearer network boundary
// Optimized for 1M+ concurrent users
// ===========================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// ===========================================================================
// RATE LIMITING (Simple in-memory - برای production از Redis استفاده کن)
// ===========================================================================

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

// تنظیمات Rate Limit
const RATE_LIMIT = {
  WINDOW_MS: 60000, // 1 minute
  MAX_REQUESTS: 100, // 100 request per minute per IP
};

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  // اگر entry وجود نداره یا expire شده
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, {
      count: 1,
      resetTime: now + RATE_LIMIT.WINDOW_MS,
    });
    return true;
  }

  // اگر limit رو رد کرده
  if (entry.count >= RATE_LIMIT.MAX_REQUESTS) {
    return false;
  }

  // افزایش counter
  entry.count++;
  return true;
}

// Cleanup expired entries هر 5 دقیقه
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap.entries()) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}, 300000);

// ===========================================================================
// PROXY FUNCTION (formerly middleware in Next.js 15)
// ===========================================================================

export async function proxy(request: NextRequest) {
  const startTime = Date.now();
  const { pathname } = request.nextUrl;
  
  // Get IP برای rate limiting
  const ip = request.headers.get('x-forwarded-for') || 
             request.headers.get('x-real-ip') || 
             'unknown';

  // ===========================================================================
  // 1. SECURITY CHECKS
  // ===========================================================================
  
  // Block suspicious user agents
  const userAgent = request.headers.get('user-agent') || '';
  const suspiciousAgents = ['bot', 'crawler', 'spider', 'scraper'];
  const isSuspicious = suspiciousAgents.some(agent => 
    userAgent.toLowerCase().includes(agent)
  );
  
  if (isSuspicious && !userAgent.includes('Googlebot')) {
    console.warn(`🚫 [Middleware] Blocked suspicious agent: ${userAgent}`);
    return new NextResponse('Forbidden', { status: 403 });
  }

  // ===========================================================================
  // 2. RATE LIMITING (فقط برای API routes)
  // ===========================================================================
  
  if (pathname.startsWith('/api/')) {
    if (!checkRateLimit(ip)) {
      console.warn(`🚫 [Middleware] Rate limit exceeded for IP: ${ip}`);
      return new NextResponse(
        JSON.stringify({ error: 'Too many requests' }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '60',
          },
        }
      );
    }
  }

  // ===========================================================================
  // 3. PREVENT PREFETCH FOR MOCK ROUTES (Development)
  // ===========================================================================
  
  if (process.env.NODE_ENV === 'development' && 
      request.headers.get('purpose') === 'prefetch') {
    const mockRoutePatterns = ['/link', '/best', '/bad', '/love', '/me', '/thanks'];
    
    if (mockRoutePatterns.some(pattern => pathname.startsWith(pattern))) {
      return NextResponse.next();
    }
  }

  // ===========================================================================
  // 4. COMPRESSION HINTS
  // ===========================================================================
  
  const response = NextResponse.next();
  
  // Accept-Encoding check
  const acceptEncoding = request.headers.get('accept-encoding') || '';
  
  if (acceptEncoding.includes('br')) {
    response.headers.set('Content-Encoding', 'br');
  } else if (acceptEncoding.includes('gzip')) {
    response.headers.set('Content-Encoding', 'gzip');
  }

  // ===========================================================================
  // 5. CACHE HEADERS (اضافی برای برخی routes)
  // ===========================================================================
  
  // Static pages - aggressive caching
  if (pathname.match(/\.(jpg|jpeg|png|gif|webp|avif|svg|ico|woff|woff2)$/)) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }
  
  // Homepage - short cache
  if (pathname === '/') {
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  }

  // ===========================================================================
  // 6. PERFORMANCE MONITORING
  // ===========================================================================
  
  const duration = Date.now() - startTime;
  
  // Add Server-Timing header برای debugging
  response.headers.set('Server-Timing', `middleware;dur=${duration}`);
  
  // Log slow requests
  if (duration > 100) {
    console.warn(`🐌 [Middleware] Slow request: ${pathname} (${duration}ms)`);
  }

  // ===========================================================================
  // 7. CORS HEADERS (برای API routes)
  // ===========================================================================
  
  if (pathname.startsWith('/api/')) {
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set('Access-Control-Allow-Origin', request.headers.get('origin') || '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-device-id, Cache-Control, Pragma, Expires');
  }

  return response;
}

// ===========================================================================
// MATCHER CONFIG
// ===========================================================================

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};



/*
#این کد خیلی مشکل داره 

import { NextRequest, NextResponse } from "next/server"

export function proxy(request: NextRequest) {
  const start = Date.now()

  const response = NextResponse.next()

  const pathname = request.nextUrl.pathname

 #  ---------------- CORS (API routes only) ---------------- 

  if (pathname.startsWith("/api")) {
    const origin = request.headers.get("origin")

    const allowedOrigins = [
      "https://example.com",
      "https://app.example.com"
    ]

    if (origin && allowedOrigins.includes(origin)) {
      response.headers.set("Access-Control-Allow-Origin", origin)
    }

    response.headers.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    )

    response.headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization"
    )
  }

  /* ---------------- Cache hints ---------------- 

  if (
    pathname.match(/\.(jpg|jpeg|png|webp|svg|ico|woff2?)$/)
  ) {
    response.headers.set(
      "Cache-Control",
      "public, max-age=31536000, immutable"
    )
  }

  if (pathname === "/") {
    response.headers.set(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300"
    )
  }

  /* ---------------- Prefetch control (optional) ---------------- 

  const purpose = request.headers.get("purpose")

  if (purpose === "prefetch") {
    response.headers.set("x-prefetch", "1")
  }

  /* ---------------- Observability ---------------- 

  const duration = Date.now() - start

  response.headers.set(
    "Server-Timing",
    `edge;dur=${duration}`
  )

  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)"
  ]
}

*/