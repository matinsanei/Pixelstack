import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * POST /api/artemis/ai/keys — store a BYOK slot for the LOGGED-IN user.
 * Body: { provider: 'openai'|'anthropic'|'google', apiKey, label?, baseUrl? }
 * artemis enforces owner = asserted email (self-service), never another user.
 */
export async function POST(req: NextRequest) {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const res = await fetch(`${artemisUrl}/api/ai/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': getArtemisApiKey(),
        ...ownerAssertionHeaders(session),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'artemis unreachable' }, { status: 502 });
  }
}
