/**
 * OptimizedImage Component
 * 
 * Wrapper around Next.js Image component that automatically handles
 * internal/external URL routing for MinIO media server.
 * 
 * Fixes 403 Forbidden errors when server-side rendering tries to fetch
 * images from media.ignitestack.cloud through Traefik.
 */

import Image, { ImageProps } from 'next/image';
import imageLoader from '@/lib/image-loader';

type OptimizedImageProps = Omit<ImageProps, 'loader'> & {
  /**
   * Use direct loading without Next.js optimization
   * Useful for already-optimized images or when you want to bypass the image optimizer
   */
  direct?: boolean;
};

/**
 * Optimized Image component with automatic internal/external URL handling
 * 
 * @example
 * ```tsx
 * <OptimizedImage 
 *   src="/saleor-media/products/image.jpg"
 *   alt="Product"
 *   width={500}
 *   height={500}
 * />
 * ```
 */
export function OptimizedImage({ direct = false, ...props }: OptimizedImageProps) {
  // If direct mode, bypass Next.js image optimization completely
  if (direct) {
    return <Image {...props} unoptimized alt={props.alt || ''} />;
  }
  
  // Use custom loader that handles server/client URL routing
  return <Image {...props} loader={imageLoader} alt={props.alt || ''} />;
}

// Re-export for convenience
export default OptimizedImage;
