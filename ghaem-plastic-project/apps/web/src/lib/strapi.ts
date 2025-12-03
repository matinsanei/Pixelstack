// ==============================================================================
//  Strapi URL Helper - Smart Resolution for SSR & CSR
// ==============================================================================

// 1. آدرس عمومی (مرورگر): برای زمانی که عکس‌ها در سمت کلاینت لود می‌شوند
const STRAPI_PUBLIC_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://cms.ignitestack.cloud';

// 2. آدرس داخلی (داکر): برای زمانی که خودِ سرور Next.js می‌خواهد دیتا بگیرد
const STRAPI_INTERNAL_URL = process.env.STRAPI_API_URL || 'http://strapi-enterprise:1337';

export function getStrapiBaseUrl(): string {
  // اگر در محیط سرور هستیم (SSR)، از شبکه داخلی داکر استفاده کن (سرعت بالا)
  if (typeof window === 'undefined') {
    return STRAPI_INTERNAL_URL;
  }
  // اگر در مرورگر هستیم، از دامنه عمومی استفاده کن
  return STRAPI_PUBLIC_URL;
}

export function getStrapiMediaUrl(pathOrUrl?: string | null | undefined): string {
  if (!pathOrUrl) return '';

  // 1) If it's a full URL and isn't localhost, return as-is
  if (pathOrUrl.startsWith('http') && !pathOrUrl.includes('localhost')) {
    return pathOrUrl;
  }

  // 2) Rescue: if we see localhost:1337, replace with the public URL
  if (pathOrUrl.includes('localhost:1337')) {
    return pathOrUrl.replace('http://localhost:1337', STRAPI_PUBLIC_URL);
  }

  // 3) If it's a path (e.g. /uploads/...), ensure it starts with a slash and prefix the public URL
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${STRAPI_PUBLIC_URL}${cleanPath}`;
}