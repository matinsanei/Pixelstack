import { draftMode } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { WEBSITE_URL } from '@/config/domains';

const PREVIEW_SECRET = process.env.PREVIEW_SECRET;

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const secret = searchParams.get('secret');
  const url = searchParams.get('url');
  const status = searchParams.get('status') || 'draft';

  if (!PREVIEW_SECRET || secret !== PREVIEW_SECRET) {
    return NextResponse.json(
      { error: 'Invalid or missing preview secret' },
      { status: 401 }
    );
  }

  if (!url) {
    return NextResponse.json(
      { error: 'Missing required url parameter' },
      { status: 400 }
    );
  }

  const draft = await draftMode();
  draft.enable();

  const publicUrl = process.env.PREVIEW_PUBLIC_URL || WEBSITE_URL || '';

  const response = NextResponse.redirect(new URL(url, publicUrl));

  response.cookies.set('preview_status', status, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60,
    path: '/',
  });

  response.cookies.set('preview_secret', PREVIEW_SECRET!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60,
    path: '/',
  });

  return response;
}
