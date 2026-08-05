/**
 * Media URL Utility
 * 
 * Provides correct media server URL based on execution context:
 * - Server-side (SSR/ISR): Uses internal MinIO hostname (minio-lb:9000)
 * - Client-side: Uses public domain (media.pixelstack.cloud)
 * 
 * This fixes 403 Forbidden errors when Next.js tries to optimize images
 * from media.pixelstack.cloud through Traefik reverse proxy.
 */

/**
 * Check if code is running on server (Node.js) or client (browser)
 */
export const isServer = typeof window === 'undefined';

/**
 * Get the appropriate media server URL based on execution context
 * @returns Media server base URL (without trailing slash)
 */
export function getMediaUrl(): string {
  if (isServer) {
    // Server-side: use internal MinIO hostname
    return process.env.INTERNAL_MEDIA_URL || 'http://minio-lb:9000';
  }
  
  // Client-side: use public domain
  return process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '');
}

/**
 * Convert a media path or full URL to use the correct media server
 * 
 * @param urlOrPath - Full URL or path to media file
 * @returns Full URL with correct media server for current context
 * 
 * @example
 * // Server-side: returns http://minio-lb:9000/saleor-media/products/image.jpg
 * // Client-side: returns http://media.pixelstack.cloud/saleor-media/products/image.jpg
 * getMediaImageUrl('/saleor-media/products/image.jpg')
 * 
 * @example
 * // Handles full URLs by extracting path
 * getMediaImageUrl('http://media.pixelstack.cloud/saleor-media/products/image.jpg')
 */
export function getMediaImageUrl(urlOrPath: string): string {
  if (!urlOrPath) return '';
  
  let path = urlOrPath;
  
  // If it's a full URL, extract the pathname
  if (urlOrPath.startsWith('http://') || urlOrPath.startsWith('https://')) {
    try {
      const url = new URL(urlOrPath);
      path = url.pathname;
    } catch {
      // If URL parsing fails, use as-is
      return urlOrPath;
    }
  }
  
  // Ensure path starts with /
  if (!path.startsWith('/')) {
    path = `/${path}`;
  }
  
  // Return full URL with appropriate base
  return `${getMediaUrl()}${path}`;
}

/**
 * Get media URL for Saleor product images
 * @param path - Path relative to saleor-media bucket (e.g., 'thumbnails/products/image.png')
 */
export function getSaleorMediaUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return getMediaImageUrl(`/saleor-media${cleanPath}`);
}
