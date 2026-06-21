'use client';

import type { ImageLoaderProps } from 'next/image';

/**
 * Custom image loader for Next.js.
 *
 * Why this exists: Next.js 16 SSRF protection blocks upstream hostnames that
 * resolve to private IPs inside Docker (e.g. media.pixelstack.cloud → 172.x.x.x
 * via extra_hosts). Returning src unchanged makes the *browser* fetch it directly
 * via Traefik, bypassing the server-side proxy.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }

  try {
    const url = new URL(src);
    url.searchParams.set('w', String(width));
    url.searchParams.set('q', String(quality ?? 85));
    return url.toString();
  } catch {
    return src;
  }
}

export const directImageLoader = imageLoader;
