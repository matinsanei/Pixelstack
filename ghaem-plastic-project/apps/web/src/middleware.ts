import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Prevent prefetching for mock routes in development
  if (process.env.NODE_ENV === 'development' && request.headers.get('purpose') === 'prefetch') {
    const path = request.nextUrl.pathname;
    // Add your mock route patterns here
    const mockRoutePatterns = ['/link', '/best', '/bad', '/love', '/me', '/thanks', '/categories'];
    
    if (mockRoutePatterns.some(pattern => path.startsWith(pattern))) {
      return NextResponse.next();
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Skip all internal paths (_next, api)
    '/((?!_next/static|_next/image|favicon.ico|api).*)',
  ],
};
