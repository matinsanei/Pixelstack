// Health Check Endpoint for Load Balancers and Monitoring
// این endpoint فقط برای health check است و هیچ data fetching انجام نمی‌دهد
// استفاده: HAProxy, Varnish, Docker healthcheck, Kubernetes probes

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  return NextResponse.json(
    { 
      status: 'healthy',
      service: 'pixelstack-frontend',
      timestamp: new Date().toISOString()
    },
    { 
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Content-Type': 'application/json'
      }
    }
  );
}

// Support HEAD requests for minimal overhead checks
export async function HEAD() {
  return new NextResponse(null, { 
    status: 200,
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}
