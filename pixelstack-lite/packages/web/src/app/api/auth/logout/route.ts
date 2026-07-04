import { NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

const EXPIRED_COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  expires: new Date(0),
  maxAge: 0,
};

export async function POST(request: Request) {
  const cookieHeader = request.headers.get('cookie') || '';

  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
      cache: 'no-store',
    });
  } catch {
  }

  const response = NextResponse.json({ success: true });

  response.cookies.set('session-token', '', EXPIRED_COOKIE_OPTIONS);
  response.cookies.set('refreshToken', '', EXPIRED_COOKIE_OPTIONS);
  response.cookies.set('refresh-token', '', EXPIRED_COOKIE_OPTIONS);

  return response;
}
