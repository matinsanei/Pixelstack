import { readFileSync } from 'fs';
import path from 'path';

/**
 * Current running build id.
 *
 * Serves the Next.js BUILD_ID of the server actually answering this request.
 * The client CacheBuster compares it against the id stored in
 * localStorage('ps_build_id') — a mismatch means this tab is still running a
 * previous build's client router (the cause of broken `_rsc` requests after
 * every deploy; see vercel/next.js#91872) and it reloads itself once.
 *
 * `no-store` is essential: a cached/cold-started CDN下去 of a previous build
 * id would keep forcing spurious reloads.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  let buildId: string | null = null;
  try {
    // Runner layout: server.js sits next to .next/BUILD_ID (standalone);
    // dev/source layout keeps it at .next/BUILD_ID from the project root.
    buildId = readFileSync(path.join(process.cwd(), '.next', 'BUILD_ID'), 'utf8').trim();
  } catch {
    // build metadata unavailable (unusual runner layout) — report unknown
    // so the client CacheBuster stays silent instead of reload-looping.
    buildId = null;
  }
  return Response.json(
    { v: buildId },
    { headers: { 'Cache-Control': 'no-store, must-revalidate' } },
  );
}
