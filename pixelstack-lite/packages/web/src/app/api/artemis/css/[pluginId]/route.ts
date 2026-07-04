// app/api/artemis/css/[pluginId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pluginId: string }> },
) {
  const { pluginId } = await params;
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
  const cssPath = path.join(process.cwd(), '.artemis', 'components', `${pluginId}.css`);

  try {
    const response = await fetch(
      `${artemisApiUrl}/api/artemis/css/${encodeURIComponent(pluginId)}`,
      { cache: 'no-store' },
    );

    if (response.ok) {
      return new NextResponse(await response.text(), {
        status: 200,
        headers: {
          'Content-Type': 'text/css; charset=utf-8',
          'Cache-Control': response.headers.get('Cache-Control') || 'public, max-age=31536000, immutable',
        },
      });
    }

    const css = await fs.readFile(cssPath, 'utf-8');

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
