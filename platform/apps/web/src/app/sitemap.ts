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

const API_BASE_URL = process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL;
const BASE_URL = WEBSITE_URL || process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || '';
const LOCALES = ['en', 'fa'] as const;

function localize(path: string, locale: string): string {
  return `${BASE_URL}/${locale}${path}`;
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
    return data?.data?.products?.edges || [];
  } catch (error) {
    console.error('Error fetching products for sitemap:', error);
    return [];
  }
}

async function getAllBlogPosts() {
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') return [];
  try {
    const response = await fetch(`${API_BASE_URL}/api/blog-posts`, { next: { revalidate: 3600 } });
    if (!response.ok) return [];
    const data = await response.json();
    return data?.data || [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getAllProducts();
  const blogPosts = await getAllBlogPosts();
  
  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    ...forEachLocale('', 1, 'daily'),
    ...forEachLocale('/products', 0.9, 'daily'),
    ...forEachLocale('/blog', 0.7, 'daily'),
    ...forEachLocale('/about-us', 0.5, 'monthly'),
    ...forEachLocale('/contact', 0.5, 'monthly'),
  ];
  
  // Product pages — both locales
  const productPages: MetadataRoute.Sitemap = products.flatMap((edge: { 
    node: { slug: string; updatedAt?: string } 
  }) => forEachLocale(`/product/${edge.node.slug}`, 0.8, 'weekly', new Date(edge.node.updatedAt || Date.now())));

  // Blog pages — both locales
  const blogPages: MetadataRoute.Sitemap = (blogPosts as Array<{ slug: string; updatedAt?: string }>).flatMap((post) =>
    forEachLocale(`/blog/${post.slug}`, 0.6, 'weekly', new Date(post.updatedAt || Date.now()))
  );
  
  return [...staticPages, ...productPages, ...blogPages];
}
