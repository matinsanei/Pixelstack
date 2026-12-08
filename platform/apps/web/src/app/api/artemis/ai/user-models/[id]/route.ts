import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/** DELETE /api/artemis/ai/user-models/:id — remove one of the user's custom models. */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const { id } = await ctx.params;

  try {
    const res = await fetch(`${artemisUrl}/api/ai/me/models/${encodeURIComponent(id)}`, {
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
