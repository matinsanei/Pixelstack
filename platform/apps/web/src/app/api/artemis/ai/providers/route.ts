import { NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/artemis/ai/providers — per-connection status for the logged-in
 * user (byok/server/missing) + endpoint slots. Asserts the real owner.
 */
export async function GET() {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  try {
    const res = await fetch(`${artemisUrl}/api/ai/providers`, {
      headers: { 'x-api-key': getArtemisApiKey(), ...ownerAssertionHeaders(session) },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'artemis unreachable' }, { status: 502 });
  }
}
