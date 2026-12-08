import { NextResponse } from 'next/server';
import { createHmac, randomBytes } from 'crypto';
import { getArtemisSession, sessionEmail } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

const ARTEMIS_ORIGIN = process.env.ARTEMIS_PUBLIC_URL || 'https://artemis.artemify.cloud';

/**
 * GET /api/artemis/studio-hop — one-click Artemis Studio entry for the
 * storefront session. Bulletproof by design:
 *
 *   Path 1 — delegate to custom-api /api/hub/sso/authorize (Bearer).
 *            Only accepted if the 302 Location points at the ARTEMIS origin.
 *            Any login-bounce / 4xx / 5xx is ignored and we self-mint.
 *   Path 2 — mint the HMAC ticket locally with HUB_SSO_SECRET (same wire
 *            format as custom-api's hub-sso.service.mintTicket). The ticket
 *            is verified by artemis /auth/sso; custom-api is never needed.
 *
 * Graceful outcomes only: the browser NEVER receives a redirect to a login
 * page from this route — unauthenticated callers get a JSON error the tile
 * can render inline.
 */

interface SsoTicketPayload {
  v: 1;
  app: 'artemis';
  email: string;
  role: 'admin' | 'user';
  iat: number;
  exp: number;
  jti: string;
}

function mintTicket(email: string, role: 'admin' | 'user'): string {
  const secret = process.env.HUB_SSO_SECRET;
  if (!secret) throw new Error('HUB_SSO_SECRET not configured — SSO unavailable');
  const now = Math.floor(Date.now() / 1000);
  const payload: SsoTicketPayload = {
    v: 1,
    app: 'artemis',
    email: email.trim().toLowerCase(),
    role,
    iat: now,
    exp: now + 120,
    jti: randomBytes(12).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

async function roleFromCustomApi(apiBaseUrl: string, token: string): Promise<'admin' | 'user'> {
  try {
    const res = await fetch(`${apiBaseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return 'user';
    const body = await res.json().catch(() => null);
    const roles: unknown =
      body?.userProfile?.roles ?? body?.user?.roles ?? body?.profile?.roles ?? body?.roles;
    const isAdmin =
      (Array.isArray(roles) && roles.includes('admin')) ||
      (typeof roles === 'string' && roles.split(',').includes('admin'));
    return isAdmin ? 'admin' : 'user';
  } catch {
    return 'user';
  }
}

export async function GET() {
  const apiBaseUrl = process.env.API_BASE_URL || 'http://custom-api:3000';
  const session = await getArtemisSession();
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }

  // Path 1 — canonical hop via custom-api (only trust an artemis-targeted Location).
  try {
    const res = await fetch(`${apiBaseUrl}/api/hub/sso/authorize?app=artemis`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const location = res.headers.get('location');
    if (location && location.startsWith(ARTEMIS_ORIGIN)) {
      return NextResponse.json({ location });
    }
  } catch {
    // custom-api unreachable — self-mint below
  }

  // Path 2 — self-mint the ticket with the shared SSO secret.
  let resolvedEmail = sessionEmail(session);
  let resolvedRole: 'admin' | 'user' = 'user';
  if (!resolvedEmail) {
    // Session payload lacked an email — pull it from the storefront profile API.
    try {
      const me = await fetch(`${apiBaseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (me.ok) {
        const body = await me.json().catch(() => null);
        const meEmail = body?.userProfile?.email ?? body?.user?.email ?? null;
        if (typeof meEmail === 'string' && meEmail.includes('@')) resolvedEmail = meEmail.toLowerCase();
      }
    } catch {
      // fall through
    }
  }
  if (!resolvedEmail) {
    return NextResponse.json({ error: 'no_email_on_session' }, { status: 401 });
  }
  resolvedRole = await roleFromCustomApi(apiBaseUrl, session.accessToken);

  try {
    const location = `${ARTEMIS_ORIGIN}/auth/sso?ticket=${encodeURIComponent(mintTicket(resolvedEmail, resolvedRole))}`;
    return NextResponse.json({ location, mintedLocally: true });
  } catch (e: any) {
    console.error('[studio-hop] self-mint failed:', e?.message);
    return NextResponse.json(
      { error: e?.message || 'sso unavailable' },
      { status: 502 },
    );
  }
}
