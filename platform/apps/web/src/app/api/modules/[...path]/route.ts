import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const modulePath = path.join("/");
  
  const backendUrl = process.env.ARTEMIS_API_URL || "http://artemis-api:3100";
  const url = `${backendUrl}/api/modules/${modulePath}`;

  console.log(`[Module Proxy] 🔄 Proxying module request: ${modulePath} -> ${url}`);

  try {
    const res = await fetch(url, {
      headers: {
        'Accept': 'application/javascript, */*',
      },
      cache: 'no-store' // For debugging, prevent any cache issues
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[Module Proxy] ❌ Backend returned ${res.status}: ${errorText}`);
      return new Response(`Module not found on backend: ${res.statusText}`, { 
        status: res.status,
        headers: { 'Content-Type': 'text/plain' }
      });
    }

    const contentType = res.headers.get("Content-Type") || "application/javascript";
    console.log(`[Module Proxy] ✅ Success: ${modulePath} (${contentType})`);

    // Use ArrayBuffer for binary safety (js modules are text but just in case)
    const data = await res.arrayBuffer();

    return new Response(data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Artemis-Proxy": "hit"
      },
    });
  } catch (error: any) {
    console.error(`[Module Proxy] 🚨 Fatal error: ${error.message}`);
    return new Response(`Proxy fatal error: ${error.message}`, { 
      status: 500,
      headers: { 'Content-Type': 'text/plain' }
    });
  }
}
