import { NextRequest, NextResponse } from 'next/server';
import { getArtemisApiKey } from '@/modules/artemis/lib/api-key-runtime';
import { getArtemisSession, ownerAssertionHeaders } from '@/modules/artemis/lib/artemis-auth';

export const dynamic = 'force-dynamic';

/**
 * POST /api/artemis/ai/sessions/:id/files — write one generated file
 * { path, content } into the session workspace (server-side only; the
 * browser never holds the deploy token longer than the current flow).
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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  try {
    const upstream = await fetch(`${artemisUrl}/api/ai/sessions/${encodeURIComponent(id)}/files`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, ...ownerAssertionHeaders(session) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'proxy failed' }, { status: 502 });
  }
}
