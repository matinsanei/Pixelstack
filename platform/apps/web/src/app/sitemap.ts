/**
 * Dynamic Sitemap for Next.js
 * 
 * Automatically generates sitemap.xml with all pages, products, and categories
 * Revalidates every hour to include new content
 * 
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap
 */

import { MetadataRoute } from 'next';
import { WEBSITE_URL, INTERNAL_API_URL, PUBLIC_API_URL } from '@/config/domains';
import { buildProductSlug } from '@/shared/utils/product-url';
import { buildCategorySlug } from '@/shared/utils/category-url';

const API_BASE_URL = process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL;
const BASE_URL = WEBSITE_URL;
const LOCALES = ['en', 'fa'] as const;

function localize(path: string, locale: string): string {
  // as-needed prefixes: default locale (fa) is prefixless, others prefixed.
  // Keeps canonicals clean (/about) while /en/about stays addressable.
  return locale === 'fa' ? `${BASE_URL}${path}` : `${BASE_URL}/${locale}${path}`;
}

function forEachLocale(
  path: string,
  priority: number,
  changeFrequency: string = 'weekly',
  lastModified: Date = new Date()
): MetadataRoute.Sitemap {
  return LOCALES.map((locale) => ({
    url: localize(path, locale),
    lastModified,
    changeFrequency: changeFrequency as 'weekly' | 'daily' | 'monthly',
    priority,
  }));
}

async function getAllProducts() {
  // Skip during build time — API (custom-api) is only available at runtime
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') {
    return [];
  }
  try {
    const response = await fetch(`${API_BASE_URL}/api/products`,
 {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first: 100, // Get top 100 products for sitemap
        sortBy: { field: 'CREATED_AT', direction: 'DESC' },
        filter: {},
      }),
      next: { revalidate: 3600 }, // Revalidate every hour
    });
    
    if (!response.ok) {
      console.warn('Failed to fetch products for sitemap');
      return [];
    }
    
    const data = await response.json();
    return data?.data?.products || [];
  } catch (error) {
    console.error('Error fetching products for sitemap:', error);
    return [];
  }
}

async function getAllBlogPosts() {
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') return [];
  try {
    const response = await fetch(`${API_BASE_URL}/api/blog`, { next: { revalidate: 3600 } });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : (data?.data || []);
  } catch {
    return [];
  }
}

// CMS-driven pages rendered by (main)/[...slug] — slugs listed by the API
async function getAllCmsPages() {
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') return [];
  try {
    const response = await fetch(`${API_BASE_URL}/api/layout`, { next: { revalidate: 3600 } });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data?.data) ? data.data : [];
  } catch {
    return [];
  }
}

async function getAllCategories() {
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') return [];
  try {
    const res = await fetch(`${API_BASE_URL}/api/filters/metadata`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentFilters: {} }),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json?.data?.categories || [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Hub SEO rule: auto-subdomain shops publish NO sitemap (nothing to
  // index — X-Robots-Tag + robots.txt already deny; an empty sitemap
  // closes the last discovery path).
  try {
    const { headers } = await import('next/headers');
    const host = ((await headers()).get('host') || '').toLowerCase().split(':')[0];
    const hubBase = (process.env.NEXT_PUBLIC_HUB_BASE_DOMAIN || 'artemify.cloud').toLowerCase();
    if (host.endsWith(`.${hubBase}`)) return [];
  } catch {
    // Outside request scope → full sitemap below.
  }
  const [products, blogPosts, cmsPages, categories] = await Promise.all([
    getAllProducts(),
    getAllBlogPosts(),
    getAllCmsPages(),
    getAllCategories(),
  ]);

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    ...forEachLocale('', 1, 'daily'),
    ...forEachLocale('/products', 0.9, 'daily'),
    ...forEachLocale('/categories', 0.8, 'daily'),
    ...forEachLocale('/blog', 0.7, 'daily'),
    ...forEachLocale('/about', 0.5, 'monthly'),
    ...forEachLocale('/support', 0.5, 'monthly'),
    ...forEachLocale('/faq', 0.5, 'monthly'),
  ];
  
  // Product pages — both locales. Canonical id-based URLs; the slug segment is
  // cosmetic and derived from seoTitle → name (same rule as the SEO guard).
  const productPages: MetadataRoute.Sitemap = products.flatMap((p: {
    globalId?: string;
    id?: string | number;
    name: string;
    seoTitle?: string | null;
    updatedAt?: string;
  }) =>
    forEachLocale(
      `/product/${encodeURIComponent(p.globalId || String(p.id))}/${buildProductSlug(p)}`,
      0.8,
      'weekly',
      new Date(p.updatedAt || Date.now())
    )
  );

  // Blog pages — both locales
  const blogPages: MetadataRoute.Sitemap = (blogPosts as Array<{ slug: string; updatedAt?: string }>).flatMap((post) =>
    forEachLocale(`/blog/${post.slug}`, 0.6, 'weekly', new Date(post.updatedAt || Date.now()))
  );

  // CMS [...slug] pages — both locales
  const cmsPagesEntries: MetadataRoute.Sitemap = (cmsPages as Array<{ slug: string; updatedAt?: string | null }>)
    .filter((p) => p.slug && !['home', 'homepage'].includes(p.slug))
    .flatMap((page) =>
      forEachLocale(`/${page.slug}`, 0.6, 'weekly', new Date(page.updatedAt || Date.now()))
    );

  // Category pages — Digikala-style /category/{id}/{persianSlug} (ID is truth, Persian slug is cosmetic)
  const categoryPages: MetadataRoute.Sitemap = (categories as Array<{ id: string; categoryId: string; name: string; slug: string }>).flatMap((cat) =>
    forEachLocale(
      `/category/${encodeURIComponent(cat.id || cat.categoryId)}/${encodeURIComponent(buildCategorySlug({ name: cat.name }))}`,
      0.8,
      'weekly',
      new Date()
    )
  );

  return [...staticPages, ...productPages, ...blogPages, ...cmsPagesEntries, ...categoryPages];
}
