import { NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

const COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 30 * 24 * 60 * 60, // 30 days - must match refresh token (was 7d)
};

const CLEAR_COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 0,
};

// POST /api/auth/session — Store accessToken as a cookie on the frontend domain
export async function POST(request: Request) {
  try {
    const { accessToken } = await request.json();

    if (!accessToken) {
      return NextResponse.json({ success: false, message: 'accessToken is required' }, { status: 400 });
    }

    // Validate the token by calling /api/auth/me on the API
    const userResponse = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });

    if (!userResponse.ok) {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set('session-token', accessToken, COOKIE_OPTIONS);
    return response;
  } catch {
    return NextResponse.json({ success: false, message: 'Session setup failed' }, { status: 500 });
  }
}

// DELETE /api/auth/session — Clear the session cookie
export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set('session-token', '', CLEAR_COOKIE_OPTIONS);
  return response;
}
