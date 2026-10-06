/**
 * Robots.txt Configuration
 * 
 * Controls how search engine crawlers access the site
 * 
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */

import { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { WEBSITE_URL } from '@/config/domains';

/**
 * Per-host robots policy (hub SEO rule):
 * auto-subdomain shops (<slug>.artemify.cloud) → disallow EVERYTHING
 * (X-Robots-Tag in the proxy is the enforcement; this keeps robots.txt
 * consistent for crawlers that check it first). Custom domains + platform
 * apexes keep the normal rules.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = WEBSITE_URL;
  try {
    const host = ((await headers()).get('host') || '').toLowerCase().split(':')[0];
    const hubBase = (process.env.NEXT_PUBLIC_HUB_BASE_DOMAIN || 'artemify.cloud').toLowerCase();
    if (host.endsWith(`.${hubBase}`)) {
      return { rules: [{ userAgent: '*', disallow: '/' }] };
    }
  } catch {
    // Outside request scope (static generation) → default rules below.
  }
  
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
