import { draftMode } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const draft = await draftMode();
  draft.disable();

  const response = NextResponse.redirect(new URL('/', req.nextUrl.origin));
  response.cookies.delete('preview_status');
  response.cookies.delete('preview_secret');

  return response;
}
