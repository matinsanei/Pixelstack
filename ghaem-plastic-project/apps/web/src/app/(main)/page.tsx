// src/app/page.tsx

import DynamicPageClient from '@/components/DynamicPageClient';
import { logger } from '@/lib/logger';
import { OrganizationSchema } from '@/components/schemas/OrganizationSchema';

// ✅ ISR with runtime-only rendering (revalidate: 0)
// Ensures fresh data on every request while maintaining performance
export const revalidate = 0; 

// ✅ آدرس API - در SSR از آدرس داخلی، در browser از آدرس عمومی
const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER 
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')  // SSR: آدرس داخلی
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.ignitestack.cloud');  // Browser: آدرس عمومی

async function getPageLayout(slug: string) {
  logger.log('Fetching layout for slug:', slug);

  try {
    // ✅ Fetch from Express API with no caching (revalidate: 0)
    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: 'no-store',
    });

    logger.log('Response Status:', response.status);

    if (!response.ok) {
      throw new Error(`Failed to fetch layout data for slug: ${slug}, Status: ${response.status}`);
    }

    const data = await response.json();
    logger.log('Received data:', data);
    return data;
  } catch (error) {
    console.error('Error fetching layout:', error);
    return [];
  }
}

export default async function HomePage() {
  const initialLayout = await getPageLayout('homepage');

  return (
    <>
      {/* ✅ Organization Schema for SEO */}
      <OrganizationSchema 
        name="فروشگاه پلاستیک قائم"
        url="https://ignitestack.cloud"
        logo="https://ignitestack.cloud/logo.png"
        telephone="+98-21-12345678"
        socialLinks={[
          'https://instagram.com/ghaemplastic',
          'https://twitter.com/ghaemplastic',
        ]}
      />
      
      {/* محتوای داینامیک */}
      <DynamicPageClient initialLayout={initialLayout} />
    </>
  );
}