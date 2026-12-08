import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * DELETE /api/artemis/ai/keys/:provider?baseUrl=<endpoint-slot>
 * Removes a stored key SLOT for the logged-in user (owner enforced by
 * artemis self-service path). Protected by the same-origin BFF + session.
 */
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const { provider } = await ctx.params;
  const baseUrl = req.nextUrl.searchParams.get('baseUrl') || '';

  try {
    const url = new URL(`${artemisUrl}/api/ai/keys/${encodeURIComponent(provider)}`);
    if (baseUrl) url.searchParams.set('baseUrl', baseUrl);
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { 'x-api-key': getArtemisApiKey(), ...ownerAssertionHeaders(session) },
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'artemis unreachable' }, { status: 502 });
  }
}
