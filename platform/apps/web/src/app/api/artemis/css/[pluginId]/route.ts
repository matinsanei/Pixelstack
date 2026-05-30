// app/api/artemis/css/[pluginId]/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pluginId: string }> },
) {
  const { pluginId } = await params;
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';

  try {
    const response = await fetch(
      `${artemisApiUrl}/api/publish/component/${pluginId}`,
      { cache: 'no-store' },
    );

    if (!response.ok) {
      return new NextResponse('Plugin CSS not found', { status: 404 });
    }

    const data = await response.json();

    if (!data.css) {
      // پلاگین CSS ندارد – فایل خالی با MIME صحیح برگردان
      return new NextResponse('', {
        status: 200,
        headers: {
          'Content-Type': 'text/css; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    return new NextResponse(data.css, {
      status: 200,
      headers: {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error(`Failed to fetch CSS for plugin ${pluginId}:`, error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}