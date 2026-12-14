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

  const expectedSecret = process.env.PREVIEW_SECRET;
  if (expectedSecret) {
    const secret = searchParams.get('secret');
    if (!secret || secret !== expectedSecret) {
      return NextResponse.json(
        { error: 'Invalid preview secret' },
        { status: 401 }
      );
    }
  }

  // Only allow relative same-origin inner URLs (open-redirect guard).
  const publicUrl = process.env.PREVIEW_PUBLIC_URL || WEBSITE_URL || req.nextUrl.origin;
  let target: URL;
  try {
    const base = new URL(publicUrl);
    target = new URL(url, base);
    if (
      !url.startsWith('/') ||
      url.startsWith('//') ||
      url.includes('\\') ||
      target.origin !== base.origin
    ) {
      return NextResponse.json(
        { error: 'Invalid url parameter' },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: 'Invalid url parameter' },
      { status: 400 }
    );
  }

  const draft = await draftMode();
  draft.enable();

  const response = NextResponse.redirect(target);

  response.cookies.set('preview_status', 'draft', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60,
    path: '/',
  });

  return response;
}
