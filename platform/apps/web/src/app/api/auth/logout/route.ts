import { NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

// Must mirror session/route.ts: the session cookie may be scoped to the
// shared base domain (.artemify.cloud) — clearing without the same domain
// leaves it alive and logout silently fails. Clear BOTH variants to also
// retire host-only cookies minted before the shared-domain change.
function expiredVariants(host: string) {
  const base = (process.env.DOMAIN_NAME || process.env.NEXT_PUBLIC_DOMAIN_NAME || '')
    .toLowerCase().replace(/^\.+/, '');
  const bareHost = host.toLowerCase().split(':')[0] || '';
  const baseOpts: {
    path: string;
    httpOnly: boolean;
    sameSite: 'lax';
    secure: boolean;
    expires: Date;
    maxAge: number;
    domain?: string;
  } = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(0),
    maxAge: 0,
  };
  const variants = [{ ...baseOpts }];
  if (base && (bareHost === base || bareHost.endsWith(`.${base}`))) {
    variants.push({ ...baseOpts, domain: `.${base}` });
  }
  return variants;
}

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

  const host = new URL(request.url).hostname;
  const response = NextResponse.json({ success: true });

  for (const opts of expiredVariants(host)) {
    response.cookies.set('session-token', '', opts);
    response.cookies.set('refreshToken', '', opts);
    response.cookies.set('refresh-token', '', opts);
  }

  return response;
}
