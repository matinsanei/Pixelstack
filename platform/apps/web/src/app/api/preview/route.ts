import { draftMode } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { WEBSITE_URL } from '@/config/domains';

/**
 * Draft-mode entry for SIGNED Payload previews.
 *
 * The iframe (or editor link) arrives from payload-cms /api/preview-go with:
 *   ?url=/<slug>?cms=payload&collection=..&t=..&exp=..&sig=..
 * This route enables draftMode and redirects to the inner URL. The proof
 * (t/collection/exp/sig) travels IN the URL to the server component, which
 * forwards it server-to-server to custom-api — custom-api VERIFIES the HMAC.
 *
 * There is deliberately NO shared-secret check here: possession of a signed
 * URL *is* the credential (10-min TTL, single document). An unsigned or
 * tampered URL still enables draftMode, but every preview fetch fails closed
 * at custom-api and the page falls back to the published layout — nothing
 * leaks.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json(
      { error: 'Missing required url parameter' },
      { status: 400 }
    );
  }

  // Only allow relative inner URLs (open-redirect guard).
  if (!url.startsWith('/')) {
    return NextResponse.json(
      { error: 'Invalid url parameter' },
      { status: 400 }
    );
  }

  const draft = await draftMode();
  draft.enable();

  const publicUrl = process.env.PREVIEW_PUBLIC_URL || WEBSITE_URL || '';

  const response = NextResponse.redirect(new URL(url, publicUrl));

  response.cookies.set('preview_status', 'draft', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60,
    path: '/',
  });

  return response;
}
