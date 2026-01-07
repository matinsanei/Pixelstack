// src/app/page.tsx

import DynamicPageClient from '@/components/DynamicPageClient';
import { logger } from '@/lib/logger';
// src/app/page.tsx
// src/app/page.tsx 

// ✅ آدرس API - در SSR از آدرس داخلی، در browser از آدرس عمومی
const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER 
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')  // SSR: آدرس داخلی
  : 'http://api.ignitestack.cloud';  // Browser: آدرس عمومی

async function getPageLayout(slug: string) {
  logger.log('Fetching layout for slug:', slug);

  try {
    // ✅ تغییر آدرس درخواست به Endpoint سرور Express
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

  return <DynamicPageClient initialLayout={initialLayout} />;
}