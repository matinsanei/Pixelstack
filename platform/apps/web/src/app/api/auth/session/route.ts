import { NextResponse } from 'next/server';
import { MOCK_TOKEN } from '@/mocks/social-mock';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

// Shared-domain session: apex + www + shop subdomains are ONE product, so
// the SSR cookie must travel across them (Domain=.artemify.cloud). Host-only
// cookies would log the user out on every host hop (apex -> www -> shop).
// The domain is applied ONLY when the request host actually belongs to the
// base domain — on localhost/dev the cookie stays host-only, otherwise the
// browser would silently drop it and dev login would break.
function sessionCookieDomain(requestHost: string): string | undefined {
  const base = (process.env.DOMAIN_NAME || process.env.NEXT_PUBLIC_DOMAIN_NAME || '')
    .toLowerCase().replace(/^\.+/, '');
  if (!base) return undefined;
  const host = requestHost.toLowerCase().split(':')[0] || '';
  if (host === base || host.endsWith(`.${base}`)) return `.${base}`;
  return undefined;
}

function cookieOptionsFor(host: string, maxAge: number) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge,
    ...(sessionCookieDomain(host) ? { domain: sessionCookieDomain(host)! } : {}),
  };
}

// POST /api/auth/session — Store accessToken as a cookie on the frontend domain
export async function POST(request: Request) {
  try {
    const { accessToken } = await request.json();

    if (!accessToken) {
      return NextResponse.json({ success: false, message: 'accessToken is required' }, { status: 400 });
    }

    // Mocked dev loop: accept the mock token without calling custom-api.
    if (process.env.NEXT_PUBLIC_MOCKED === '1' && accessToken === MOCK_TOKEN) {
      const host = new URL(request.url).hostname;
      const response = NextResponse.json({ success: true, mocked: true });
      response.cookies.set('session-token', accessToken, cookieOptionsFor(host, 30 * 24 * 60 * 60));
      return response;
    }

    // Validate the token by calling /api/auth/me on the API
    const userResponse = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });

    if (!userResponse.ok) {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }

    const host = new URL(request.url).hostname;
    const response = NextResponse.json({ success: true });
    // 30 days - must match refresh token (was 7d)
    response.cookies.set('session-token', accessToken, cookieOptionsFor(host, 30 * 24 * 60 * 60));
    return response;
  } catch {
    return NextResponse.json({ success: false, message: 'Session setup failed' }, { status: 500 });
  }
}

// DELETE /api/auth/session — Clear the session cookie
export async function DELETE(request: Request) {
  const host = new URL(request.url).hostname;
  const response = NextResponse.json({ success: true });
  response.cookies.set('session-token', '', cookieOptionsFor(host, 0));
  return response;
}
