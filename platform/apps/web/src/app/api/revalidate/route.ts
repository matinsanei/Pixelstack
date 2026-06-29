/**
 * Next.js On-Demand Revalidation Endpoint
 *
 * Called by the Custom API cache-purge controller to invalidate ISR pages
 * immediately after a Strapi/Artemis content change.
 *
 * POST /api/revalidate?secret=<REVALIDATE_SECRET>&path=<url-path>
 *
 * Env: REVALIDATE_SECRET — shared secret between custom-api and web-frontend.
 *      Set it in .env and in both service environment blocks in docker-compose.
 */

import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get('secret');
  const path   = req.nextUrl.searchParams.get('path');

  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ error: 'Invalid or missing revalidation secret' }, { status: 401 });
  }

  if (!path) {
    return NextResponse.json({ error: 'Missing required query param: path' }, { status: 400 });
  }

  try {
    revalidatePath(path);
    return NextResponse.json({ revalidated: true, path, ts: Date.now() });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
