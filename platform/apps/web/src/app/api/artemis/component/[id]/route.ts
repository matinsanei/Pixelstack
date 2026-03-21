/**
 * @fileoverview Artemis Component API Route
 * @route /api/artemis/component/[id]
 *
 * Enterprise‑grade endpoint for fetching component metadata and source code
 * from the Artemis ComponentVault. Supports both component `id` and
 * `snapshot_id` identifiers. Implements strict no‑cache behavior to ensure
 * the latest published artifact is always returned.
 */

import { NextRequest, NextResponse } from 'next/server';

const ARTEMIS_API_URL =
  process.env.ARTEMIS_API_URL || 'http://localhost:3100';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    /**
     * Fetch component metadata + code from Artemis.
     * `cache: no-store` ensures every call retrieves the latest version,
     * avoiding Next.js route cache persistence.
     */
    const response = await fetch(
      `${ARTEMIS_API_URL}/api/publish/component/${id}`,
      {
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: 'Failed to fetch component from Artemis',
          details: response.statusText,
        },
        { status: response.status }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      componentName: data.componentName || id,
      code: data.code,
      versionHash: data.versionHash,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error(
      `[Artemis API] Component fetch failed (${id}):`,
      error
    );

    return NextResponse.json(
      {
        error: 'Internal server error',
        message:
          error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    );
  }
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    /**
     * HEAD request performs an existence check without retrieving
     * the payload. Used by orchestration systems and deployment pipelines.
     */
    const response = await fetch(
      `${ARTEMIS_API_URL}/api/publish/component/${id}`,
      { method: 'HEAD' }
    );

    return new NextResponse(null, { status: response.status });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
