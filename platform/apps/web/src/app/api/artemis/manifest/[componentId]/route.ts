import { NextRequest, NextResponse } from "next/server";
import { getArtemisApiKey } from "@/modules/artemis/lib/api-key-runtime";

// This route acts as a proxy to the Artemis backend API.
// It's necessary because the browser cannot directly access the backend service
// due to network isolation (e.g., in Docker) and to avoid CORS issues.
// The Next.js app (port 3000) can talk to the backend API (port 3100) server-side.

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ componentId: string }> }
) {
  const { componentId } = await params;
  if (!componentId || !/^[a-zA-Z0-9._-]{1,128}$/.test(componentId) || componentId.includes('..')) {
    return NextResponse.json({ error: 'Invalid component ID' }, { status: 400 });
  }

  const backendUrl = process.env.ARTEMIS_API_URL || "http://artemis-api:3100";
  const url = `${backendUrl}/api/publish/component/${encodeURIComponent(componentId)}/manifest`;

  console.log(`[Manifest Proxy] 🔄 Proxying manifest request for ${componentId} -> ${url}`);

  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': getArtemisApiKey(),
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      console.warn(`[Manifest Proxy] ⚠️ Component '${componentId}' has no manifest (HTTP ${res.status}). This is expected if the component was published without external dependencies.`);
      return NextResponse.json(null, { status: 200 });
    }

    const data = await res.json();
    console.log(`[Manifest Proxy] ✅ Success: Received manifest for ${componentId}`);
    return NextResponse.json(data);
  } catch (error: any) {
    console.warn(`[Manifest Proxy] ⚠️ Could not reach Artemis backend for manifest of '${componentId}': ${error.message}. Continuing without manifest.`);
    return NextResponse.json(null, { status: 200 });
  }
}
