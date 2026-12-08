'use client';

import type { ImageLoaderProps } from 'next/image';

/**
 * ENTERPRISE IMAGE LOADER — server-side optimization for every remote image.
 *
 * Previously this returned `src` unchanged, so the browser downloaded the FULL
 * native-resolution original from MinIO on every device (MinIO ignores
 * ?w=/?q=; the media origin does no resizing). That was a site-wide LCP /
 * bandwidth penalty on mobile: an LCP hero meant to be ~180x268px pulled the
 * full multi-hundred-KB JPEG.
 *
 * Now the loader returns the Next.js optimizer URL (/_next/image?url=...). The
 * server-side optimizer resizes to the exact `w`/`q` and serves WebP/AVIF per
 * `next.config` (formats/qualities). The optimizer result is cached for
 * `minimumCacheTTL` (4h), so only the first request per size hits MinIO.
 *
 * SSRF: the optimizer must fetch the upstream image. media.<domain> resolves to
 * a private Docker IP (extra_hosts → host-gateway), so next.config sets
 * `dangerouslyAllowLocalIP` and `remotePatterns` pins the optimizer to the
 * trusted media / internal-minio hosts only (no arbitrary fetch).
 *
 * Local/static/data URLs keep the default loader path (already optimized).
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }
  const params = new URLSearchParams({
    url: src,
    w: String(width),
    q: String(quality ?? 85),
  });
  return `/_next/image?${params.toString()}`;
}

export const directImageLoader = imageLoader;
