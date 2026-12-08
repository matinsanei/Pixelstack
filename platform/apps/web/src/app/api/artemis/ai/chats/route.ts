import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/artemis/ai/chats — list the user's server-side AI chat sessions.
 * POST /api/artemis/ai/chats — create one ({ title? }).
 *
 * Owner is asserted via x-assert-owner (HMAC) so artemis scopes every row
 * to the real storefront user.
 */
export async function GET() {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const apiKey = getArtemisApiKey();
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  try {
    const upstream = await fetch(`${artemisUrl}/api/ai/chats`, {
      headers: { 'x-api-key': apiKey, ...ownerAssertionHeaders(session) },
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'proxy failed' }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const apiKey = getArtemisApiKey();
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    /* {} is fine */
  }
  try {
    const upstream = await fetch(`${artemisUrl}/api/ai/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, ...ownerAssertionHeaders(session) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'proxy failed' }, { status: 502 });
  }
}
