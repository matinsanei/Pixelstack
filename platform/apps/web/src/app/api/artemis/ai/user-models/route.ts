import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * GET  /api/artemis/ai/user-models — list the logged-in user's custom models.
 * POST /api/artemis/ai/user-models — upsert one: { label, model, provider, baseUrl? }
 */
export async function GET() {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  try {
    const res = await fetch(`${artemisUrl}/api/ai/me/models`, {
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
    const res = await fetch(`${artemisUrl}/api/ai/me/models`, {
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
