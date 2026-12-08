import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * POST /api/artemis/ai/sessions/:id/publish-feed — the Composer bridge.
 *
 * Server-side (artemis) this:
 *   1. Bundles the session's Component.tsx through the Challenger pipeline
 *   2. Runs the owner-side security guard
 *   3. Stores the bundle in the component vault (delivery-servable)
 *   4. Upserts the owner's feed_plugins row + publishes an immutable version
 *
 * Safe metadata only returns to the browser (slug, name, version, schema,
 * prop defaults) — source code never crosses back to the feed user.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const apiKey = getArtemisApiKey();
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    /* {} fine */
  }
  try {
    const upstream = await fetch(
      `${artemisUrl}/api/ai/sessions/${encodeURIComponent(id)}/publish-feed`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, ...ownerAssertionHeaders(session) },
        body: JSON.stringify(body),
        // Challenge bundling can take a few seconds on a cold container.
        signal: AbortSignal.timeout(120000),
      },
    );
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'proxy failed' }, { status: 502 });
  }
}
