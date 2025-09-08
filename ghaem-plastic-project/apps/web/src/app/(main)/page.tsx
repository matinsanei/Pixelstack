// src/app/page.tsx

import DynamicPageClient from '@/components/DynamicPageClient';
// src/app/page.tsx
// src/app/page.tsx

// ✅ آدرس سرور Express خود را اینجا وارد کنید
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || process.env.API_BASE_URL || 'http://custom-api:3000'; // پورت خود را وارد کنید

async function getPageLayout(slug: string) {
  console.log('Fetching layout for slug:', slug);

  try {
    // ✅ تغییر آدرس درخواست به Endpoint سرور Express
    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: 'no-store',
    });

    console.log('Response Status:', response.status);

    if (!response.ok) {
      throw new Error(`Failed to fetch layout data for slug: ${slug}, Status: ${response.status}`);
    }

    const data = await response.json();
    console.log('Received data:', data);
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