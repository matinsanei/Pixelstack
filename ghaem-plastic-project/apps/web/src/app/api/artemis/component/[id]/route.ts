/**
 * @fileoverview Artemis Component API Route
 * @route /api/artemis/component/[id]
 * 
 * Fetches component code from Artemis ComponentVault by ID or snapshot_id
 */

import { NextRequest, NextResponse } from 'next/server';

const ARTEMIS_API_URL = process.env.ARTEMIS_API_URL || 'http://localhost:3100';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    // Fetch component from Artemis API
    const response = await fetch(`${ARTEMIS_API_URL}/api/publish/component/${id}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store', // Always get latest version
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch component from Artemis: ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Return component metadata
    return NextResponse.json({
      componentName: data.componentName || id,
      code: data.code,
      versionHash: data.versionHash,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error(`[Artemis API] Error fetching component "${id}":`, error);
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    // Check if component exists
    const response = await fetch(`${ARTEMIS_API_URL}/api/publish/component/${id}`, {
      method: 'HEAD',
    });

    return new NextResponse(null, { status: response.status });
  } catch (error) {
    return new NextResponse(null, { status: 500 });
  }
}
