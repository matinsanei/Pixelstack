import { NextResponse } from 'next/server'

// Liveness probe for Docker / Traefik healthchecks.
// (Explicit route wins over Payload's [...slug] catch-all, which 404s here.)
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'payload-cms',
    timestamp: new Date().toISOString(),
  })
}
