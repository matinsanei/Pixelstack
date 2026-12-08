import { NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * POST /api/artemis/ai/sessions — create a deploy session for the logged-in
 * user (owner asserted). Returns { session: { id, deployToken, ... } }.
 */
export async function POST() {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const apiKey = getArtemisApiKey();
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  try {
    const upstream = await fetch(`${artemisUrl}/api/ai/sessions`, {
      method: 'POST',
      headers: { 'x-api-key': apiKey, ...ownerAssertionHeaders(session) },
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'proxy failed' }, { status: 502 });
  }
}
