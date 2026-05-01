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

export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  // برای ارضای الزام Next.js، پارامتر width را به URL اضافه می‌کنیم
  // MinIO query string را نادیده می‌گیرد و تصویر اصلی (یا variant موجود) را برمی‌گرداند
  const params = new URLSearchParams({
    w: width.toString(),
    q: (quality || 75).toString(),
  });
  return `${src}?${params.toString()}`;
}

export const directImageLoader = imageLoader;