// src/lib/strapi.ts

// چون فایل .env درسته، این مقادیر دقیق و صحیح میان
const PUBLIC_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://cms.ignitestack.cloud';
const INTERNAL_URL = process.env.STRAPI_API_URL || 'http://strapi-enterprise:1337';

export function getStrapiBaseUrl(): string {
  // سمت سرور (داکر) -> آدرس داخلی
  if (typeof window === 'undefined') {
    return INTERNAL_URL;
  }
  // سمت مرورگر -> آدرس دامنه
  return PUBLIC_URL;
}

export function getStrapiMediaUrl(pathOrUrl?: string | null | undefined): string {
  if (!pathOrUrl) return '';

  // اگر آدرس کامل بود (مثلا از CDN یا جای دیگه)، دست نزن
  if (pathOrUrl.startsWith('http')) {
    // ⚠️ گارد کوچک: اگر به هر دلیلی هنوز localhost برگشت، اصلاحش کن (محض احتیاط)
    if (pathOrUrl.includes('localhost:1337')) {
      return pathOrUrl.replace('http://localhost:1337', PUBLIC_URL);
    }
    return pathOrUrl;
  }

  // اگر مسیر نسبی بود (/uploads/...)، دامنه رو بچسبون
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  
  // اگر داریم در مرورگر اجرا میشیم یا آدرس عمومی می‌خوایم
  return `${PUBLIC_URL}${cleanPath}`;
}