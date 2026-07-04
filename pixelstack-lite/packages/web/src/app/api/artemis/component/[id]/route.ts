// File: src/app/api/artemis/component/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getArtemisComponentCode } from '@/modules/artemis/lib/api';
import { logger } from '@/lib/logger';

/**
 * Artemis Component API Route (Next.js 16 compatible)
 * @route /api/artemis/component/[id]
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }  // ✅ تایپ درست برای Next.js 16
) {
  // ✅ await کردن params (مهم‌ترین تغییر)
  const { id } = await context.params;

  try {
    const componentCode = await getArtemisComponentCode(id);

    return NextResponse.json({
      code: componentCode,
      componentName: id,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`[API Route /api/artemis/component] Failed to get component '${id}':`, error);

    return NextResponse.json(
      {
        error: 'Failed to retrieve component.',
      },
      { status: 500 }
    );
  }
}