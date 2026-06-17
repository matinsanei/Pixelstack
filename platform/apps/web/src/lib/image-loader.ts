'use client';

import type { ImageLoaderProps } from 'next/image';

/**
 * Custom image loader for Next.js.
 *
 * Why this exists: Next.js 16 SSRF protection blocks upstream hostnames that
 * resolve to private IPs inside Docker (e.g. media.pixelstack.cloud → 172.x.x.x
 * via extra_hosts). Returning src unchanged makes the *browser* fetch it directly
 * via Traefik, bypassing the server-side proxy.
 *
 * Robustness fixes:
 * - Relative paths (/fallback.jpg, /images/logo.png) are returned as-is —
 *   the original version appended "?w=...&q=..." which broke local assets.
 * - URLs that already have query params are handled via the URL API so we
 *   never produce a double "?" (was causing intermittent 400 errors).
 * - Blob / data URIs are returned as-is.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  // Relative paths and data/blob URIs — return unchanged.
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }

  // Absolute URL — append sizing hints using the URL API so existing
  // query strings are merged correctly, not duplicated.
  try {
    const url = new URL(src);
    url.searchParams.set('w', String(width));
    url.searchParams.set('q', String(quality ?? 75));
    return url.toString();
  } catch {
    // Malformed URL — return src unchanged rather than crashing.
    return src;
  }
}

export const directImageLoader = imageLoader;
