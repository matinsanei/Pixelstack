/**
 * Custom Image Loader for Next.js 16
 *
 * Problem: Next.js 16 SSRF protection blocks requests where the upstream hostname
 * resolves to a private IP. Inside Docker, media.pixelstack.cloud resolves to
 * 172.17.0.1 (Docker bridge) via extra_hosts — which Next.js blocks.
 * minio-lb:9000 is also not reachable from the web-frontend container.
 *
 * Solution: Return the src URL unchanged so the BROWSER fetches it directly
 * from media.pixelstack.cloud (accessible publicly via Traefik).
 * Strapi already serves large_/medium_/small_ size variants, so no quality loss.
 *
 * This is the correct approach: browser-side loading with Strapi-managed variants.
 */

'use client';

import type { ImageLoaderProps } from 'next/image';

export default function imageLoader({ src }: ImageLoaderProps): string {
  // Return URL unchanged — browser fetches directly, bypassing Next.js server fetch
  return src;
}

/**
 * Alias for backwards compatibility
 */
export const directImageLoader = imageLoader;
