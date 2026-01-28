/**
 * Custom Image Loader for Next.js
 * 
 * Solves 403 Forbidden issue when Next.js server tries to optimize images
 * from media.ignitestack.cloud domain. 
 * 
 * Problem: web-frontend container accessing media.ignitestack.cloud via 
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
  
  // Get the appropriate base URL
  const baseUrl = isServer 
    ? process.env.INTERNAL_MEDIA_URL || 'http://minio-lb:9000'
    : process.env.NEXT_PUBLIC_MEDIA_URL || 'http://media.ignitestack.cloud';
  
  // If src is already a full URL, extract the path
  let imagePath = src;
  if (src.startsWith('http')) {
    try {
      const url = new URL(src);
      imagePath = url.pathname;
    } catch {
      // If URL parsing fails, use src as-is
      imagePath = src;
    }
  }
  
  // Ensure path starts with /
  if (!imagePath.startsWith('/')) {
    imagePath = `/${imagePath}`;
  }
  
  // Use Next.js built-in image optimization
  // Format: /_next/image?url=<encoded_url>&w=<width>&q=<quality>
  const params = new URLSearchParams({
    url: `${baseUrl}${imagePath}`,
    w: width.toString(),
    q: (quality || 75).toString(),
  });
  
  return `/_next/image?${params.toString()}`;
}

/**
 * Direct image loader (no optimization)
 * Use for already-optimized images or when optimization is not needed
 */
export function directImageLoader({ src }: ImageLoaderProps): string {
  const isServer = typeof window === 'undefined';
  
  const baseUrl = isServer 
    ? process.env.INTERNAL_MEDIA_URL || 'http://minio-lb:9000'
    : process.env.NEXT_PUBLIC_MEDIA_URL || 'http://media.ignitestack.cloud';
  
  // If src is already a full URL, return as-is
  if (src.startsWith('http')) {
    return src;
  }
  
  // Ensure path starts with /
  const imagePath = src.startsWith('/') ? src : `/${src}`;
  
  return `${baseUrl}${imagePath}`;
}
