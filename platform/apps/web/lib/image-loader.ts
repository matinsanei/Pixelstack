/**
 * Custom Image Loader for Next.js
 * 
 * Solves 403 Forbidden issue when Next.js server tries to optimize images
 * from media.pixelstack.cloud domain. 
 * 
 * Problem: web-frontend container accessing media.pixelstack.cloud via 
 * extra_hosts (172.17.0.1) gets 403 Forbidden from Traefik/MinIO.
 * 
 * Solution: Use internal MinIO hostname (minio-lb:9000) for server-side 
 * image optimization, keep public URL for client-side requests.
 */

import type { ImageLoaderProps } from 'next/image';

/**
 * Custom image loader that uses internal MinIO URL for server-side optimization
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  // Check if running on server (Node.js) or client (browser)
  const isServer = typeof window === 'undefined';
  const baseUrl = isServer
    ? process.env.INTERNAL_MEDIA_URL || 'http://minio-lb:9000'
    : process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '');

  let imagePath = src;
  if (src.startsWith('http')) {
    try {
      const url = new URL(src);
      imagePath = url.pathname;
    } catch {
      imagePath = src;
    }
  }
  if (!imagePath.startsWith('/')) {
    imagePath = `/${imagePath}`;
  }

  const params = new URLSearchParams({
    url: `${baseUrl}${imagePath}`,
    w: width.toString(),
    q: (quality || 75).toString(),
  });
  return `/_next/image?${params.toString()}`;
}

export function directImageLoader({ src, width, quality }: ImageLoaderProps): string {
  const baseUrl = typeof window === 'undefined'
    ? process.env.INTERNAL_MEDIA_URL || 'http://minio-lb:9000'
    : process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '');

  // If src is an absolute URL, append width and quality to the query string
  if (src.startsWith('http')) {
    const params = new URLSearchParams({
      w: width.toString(),
      q: (quality || 75).toString(),
    });
    return `${src}?${params.toString()}`;
  }

  // Otherwise, complete the path first and then append the query string
  const imagePath = src.startsWith('/') ? src : `/${src}`;
  const fullUrl = `${baseUrl}${imagePath}`;
  const params = new URLSearchParams({
    w: width.toString(),
    q: (quality || 75).toString(),
  });
  return `${fullUrl}?${params.toString()}`;
}
