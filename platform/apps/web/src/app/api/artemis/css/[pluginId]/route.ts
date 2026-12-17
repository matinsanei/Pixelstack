// app/api/artemis/css/[pluginId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { cachedArtemisResource } from '@/lib/artemisResourceCache';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pluginId: string }> },
) {
  const { pluginId } = await params;
  if (!/^[a-zA-Z0-9_-]+$/.test(pluginId)) {
    return new NextResponse('Invalid plugin ID', { status: 400 });
  }
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
  const baseDir = path.resolve(process.cwd(), '.artemis', 'components');
  const cssPath = path.resolve(baseDir, `${pluginId}.css`);
  if (!cssPath.startsWith(baseDir + path.sep)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  try {
    // Resolve via upstream + fs fallback, cached in-process (10 min TTL,
    // stale served on Artemis failure) so every browser hit does not become
    // an upstream request — see artemisResourceCache for the 429 rationale.
    const css = await cachedArtemisResource(`css:${pluginId}`, async () => {
      try {
        const response = await fetch(
          `${artemisApiUrl}/api/artemis/css/${encodeURIComponent(pluginId)}`,
          { cache: 'no-store' },
        );
        if (response.ok) {
          return await response.text();
        }
      } catch {
        // fall through to the fs copy below
      }
      return await fs.readFile(cssPath, 'utf-8');
    });

    return new NextResponse(css, {
      status: 200,
      headers: {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      return new NextResponse('', {
        status: 200,
        headers: {
          'Content-Type': 'text/css; charset=utf-8',
        },
      });
    }

    console.error(`Failed to read CSS for plugin ${pluginId}:`, error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
