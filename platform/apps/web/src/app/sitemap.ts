/**
 * Dynamic Sitemap for Next.js
 * 
 * Automatically generates sitemap.xml with all pages, products, and categories
 * Revalidates every hour to include new content
 * 
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap
 */

import { MetadataRoute } from 'next';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';
const BASE_URL = process.env.NEXT_PUBLIC_WEBSITE_URL || process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'https://pixelstack.cloud';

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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getAllProducts();
  
  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/products`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/about-us`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];
  
  // Product pages
  const productPages: MetadataRoute.Sitemap = products.map((edge: { 
    node: { slug: string; updatedAt?: string } 
  }) => ({
    url: `${BASE_URL}/product/${edge.node.slug}`,
    lastModified: new Date(edge.node.updatedAt || Date.now()),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));
  
  return [...staticPages, ...productPages];
}
