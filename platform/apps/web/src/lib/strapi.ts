// src/lib/strapi.ts
//
// PixelStack Enterprise Platform
// Production‑grade Strapi URL Resolver
// ------------------------------------------------------------
// This module guarantees consistent and correct Strapi endpoint
// resolution across browser and server (Docker) execution
// environments. It enforces strict separation between the
// internal service network and public-facing URLs.
// ------------------------------------------------------------

const PUBLIC_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  'https://cms.pixelstack.cloud';

const INTERNAL_URL =
  process.env.STRAPI_API_URL ||
  'http://strapi-enterprise:1337';

/**
 * Returns the appropriate Strapi base URL depending on the execution
 * context (server → internal Docker network, browser → public domain).
 */
export function getStrapiBaseUrl(): string {
  // Server-side (including Docker containers)
  if (typeof window === 'undefined') {
    return INTERNAL_URL;
  }
  // Client-side (browser)
  return PUBLIC_URL;
}

/**
 * Resolves Strapi media URLs with full enterprise-grade consistency:
 * - Leaves absolute URLs untouched (CDN or external sources)
 * - Rewrites deprecated localhost URLs to public domain
 * - Ensures correct prefixing of relative media paths
 */
export function getStrapiMediaUrl(
  pathOrUrl?: string | null | undefined
): string {
  if (!pathOrUrl) return '';

  // Absolute URL (CDN, remote provider, etc.)
  if (pathOrUrl.startsWith('http')) {
    // Safety rewrite in case legacy localhost URLs leak from Strapi
    if (pathOrUrl.includes('localhost:1337')) {
      return pathOrUrl.replace('http://localhost:1337', PUBLIC_URL);
    }
    return pathOrUrl;
  }

  // Normalize relative path (/uploads/...)
  const normalizedPath = pathOrUrl.startsWith('/')
    ? pathOrUrl
    : `/${pathOrUrl}`;

  // Always expose public-facing URL for media assets
  return `${PUBLIC_URL}${normalizedPath}`;
}