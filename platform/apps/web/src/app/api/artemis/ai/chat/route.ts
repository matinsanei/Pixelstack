import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Proxy for Artemis AI chat — keeps API keys server-side.
 * Supports both streaming (SSE) and non-streaming responses.
 *
 * POST /api/artemis/ai/chat
 * Body: { provider, model, messages, stream?, params?, baseUrl? }
 *
 * The real user identity is asserted (verified HMAC, artemis-side scoped as
 * plain 'user') so artemis resolves the USER's BYOK key + custom endpoints —
 * not the anonymous service identity.
 */
export async function POST(req: NextRequest) {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const apiKey = getArtemisApiKey();
  const session = await getArtemisSession();
  if (!session) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const isStream = (body as any)?.stream === true;

  try {
    const upstream = await fetch(`${artemisUrl}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        ...ownerAssertionHeaders(session),
      },
      body: JSON.stringify(body),
      // No AbortSignal.timeout for streams — the client controls the lifecycle
      ...(isStream ? {} : { signal: AbortSignal.timeout(60000) }),
    });

    if (!upstream.ok) {
      const err = await upstream.json().catch(() => ({ error: 'AI request failed' }));
      return NextResponse.json(err, { status: upstream.status });
    }

    if (isStream && upstream.body) {
      return new Response(upstream.body, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    const data = await upstream.json();
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'AI request failed' }, { status: 500 });
  }
}
