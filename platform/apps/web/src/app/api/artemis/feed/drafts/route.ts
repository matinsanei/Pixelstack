import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import {
  assertCredentialSafeArtemisUrl,
  getArtemisSession,
  ownerAssertionHeaders,
} from '@/modules/artemis/lib/artemis-auth';

import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const session = await getArtemisSession();
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let artemisUrl: string;
  try {
    artemisUrl = assertCredentialSafeArtemisUrl(
      process.env.ARTEMIS_API_URL || 'http://artemis-api:3100',
    );
  } catch (err) {
    console.error('[artemis/drafts] unsafe ARTEMIS_API_URL', err);
    return NextResponse.json({ error: 'Artemis is not configured for a secure hop' }, { status: 500 });
  }
  const apiKey = getArtemisApiKey();
  try {
    const body = await req.json();
    const res = await fetch(`${artemisUrl}/api/feed/drafts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
        'x-api-key': apiKey,
        ...ownerAssertionHeaders(session),
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: 'Failed to create draft' }, { status: 500 });
  }
}
