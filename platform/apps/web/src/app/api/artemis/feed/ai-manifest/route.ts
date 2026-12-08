import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const artemisUrl = process.env.ARTEMIS_API_URL || 'http://artemis-api:3100';
  const apiKey = getArtemisApiKey();
  try {
    const res = await fetch(`${artemisUrl}/api/feed/ai-manifest`, {
      headers: { 'x-api-key': apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return NextResponse.json({ manifest: null });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ manifest: null });
  }
}
