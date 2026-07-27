/**
 * Robots.txt Configuration
 * 
 * Controls how search engine crawlers access the site
 * 
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */

import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_WEBSITE_URL || process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'https://pixelstack.cloud';
  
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
          '/*?*sort=*',      // Block query parameter variations
          '/*?*page=*',      // Block pagination variations (use canonical instead)
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/api/', '/admin/', '/dashboard/', '/checkout/'],
      },
      {
        userAgent: 'Googlebot-Image',
        allow: '/',
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
