/**
 * Robots.txt Configuration
 * 
 * Controls how search engine crawlers access the site
 * 
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */

import { MetadataRoute } from 'next';
import { WEBSITE_URL } from '@/config/domains';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = WEBSITE_URL || process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || '';
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',           // Block API endpoints
          '/admin/',         // Block admin pages
          '/dashboard/',     // Block user dashboard
          '/checkout/',      // Block checkout pages (sensitive)
          '/cart/',          // Block cart pages
          '/auth',           // Block login/register flows
          '/order-success',  // Transactional page, no SEO value
          '/invoice-preview',// Transactional page, no SEO value
          '/*?*sort=*',      // Block query parameter variations
          '/*?*page=*',      // Block pagination variations (use canonical instead)
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/api/', '/admin/', '/dashboard/', '/checkout/', '/auth', '/order-success', '/invoice-preview'],
      },
      {
        userAgent: 'Googlebot-Image',
        allow: '/',
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
