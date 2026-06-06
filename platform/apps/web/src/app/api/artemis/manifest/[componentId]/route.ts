import { NextRequest, NextResponse } from "next/server";

// This route acts as a proxy to the Artemis backend API.
// It's necessary because the browser cannot directly access the backend service
// due to network isolation (e.g., in Docker) and to avoid CORS issues.
// The Next.js app (port 3000) can talk to the backend API (port 3100) server-side.

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ componentId: string }> }
) {
  const { componentId } = await params;
  
  // Use artemis-api (the Docker service name) as the secondary default
  const backendUrl = process.env.ARTEMIS_API_URL || "http://artemis-api:3100";
  const url = `${backendUrl}/api/publish/component/${componentId}/manifest`;

  console.log(`[Manifest Proxy] 🔄 Proxying manifest request for ${componentId} -> ${url}`);

  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      const errorBody = await res.text();
      console.error(`[Manifest Proxy] ❌ Backend returned ${res.status}: ${errorBody}`);
      return NextResponse.json(
        { error: `Artemis API error: ${res.statusText}. Body: ${errorBody}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    console.log(`[Manifest Proxy] ✅ Success: Received manifest for ${componentId}`);
    return NextResponse.json(data);
  } catch (error: any) {
    console.error(`[Manifest Proxy] 🚨 Fatal error: ${error.message}`);
    return NextResponse.json(
      { error: `Proxy fatal error: ${error.message}` },
      { status: 500 }
    );
  }
}
