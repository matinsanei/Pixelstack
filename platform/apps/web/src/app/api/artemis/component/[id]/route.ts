// File: src/app/api/artemis/component/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getArtemisComponentCode } from '@/modules/artemis/lib/api';
import { cachedArtemisResource } from '@/lib/artemisResourceCache';
import { logger } from '@/lib/logger';

/**
 * Artemis Component API Route (Next.js 16 compatible)
 * @route /api/artemis/component/[id]
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }  // correct type for Next.js 16
) {
  // Must await params (the most important change)
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9._-]{1,128}$/.test(id) || id.includes('..')) {
    return NextResponse.json({ error: 'Invalid component ID' }, { status: 400 });
  }

  try {
    // In-process TTL cache (stale-on-error): plugin code is immutable per
    // deploy; serving it from cache keeps the browser-side reload loops from
    // hammering Artemis's per-IP rate limiter. See artemisResourceCache.
    const raw = await cachedArtemisResource(`code:${id}`, async () => {
      const { code: componentCode, css } = await getArtemisComponentCode(id);
      return JSON.stringify({ code: componentCode, css });
    });
    const { code: componentCode, css } = JSON.parse(raw) as { code: string; css: string };

    return NextResponse.json({
      code: componentCode,
      css,
      componentName: id,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`[API Route /api/artemis/component] Failed to get component '${id}':`, error);

    // Probe semantics: a missing or unreachable component is an EMPTY SLOT,
    // not a page error — the caller renders its quiet empty state. Always
    // 200 here: browsers print every 4xx/5xx as a console error and a promo
    // probe must never pollute the console. The server log above keeps the
    // signal for operators.
    return NextResponse.json(
      {
        code: null,
        missing: true,
      },
      { status: 200 }
    );
  }
}
