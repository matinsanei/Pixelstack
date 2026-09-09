import React, { memo } from 'react';
import ReactDOM from 'react-dom';
import DynamicPageClient from '@/modules/cms/renderer/DynamicPageClient';
import { logger } from '@/lib/logger';
import { OrganizationSchema } from '@/shared/seo/schemas/OrganizationSchema';
import { enrichLayoutWithArtemisCode } from '@/modules/artemis/orchestration/layout-enricher';
import { extractHeroPreloadUrls } from '@/lib/hero-preload';

// Dynamic rendering: every request fetches fresh data from API.
// The API has a multi-tier Redis cache (L1 in-memory + L2 Redis),
// so there is no performance loss. ISR was per-worker and broke cache purge.
export const dynamic = 'force-dynamic';

const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || 'http://custom-api:3000'
  : process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud';

// ---------------------------------------------------------------------------
// Error Fallback
// ---------------------------------------------------------------------------
const LayoutErrorFallback = memo(function LayoutErrorFallback() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0b] flex items-center justify-center px-6">
      <div className="text-center max-w-lg w-full">
        <div className="mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-neutral-100 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/[0.06]">
            <svg className="w-7 h-7 text-neutral-400 dark:text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
          </div>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-neutral-900 dark:text-white mb-3 tracking-tight">
          Loading…
        </h1>
        <p className="text-sm sm:text-base text-neutral-500 dark:text-neutral-400 mb-10 leading-relaxed max-w-sm mx-auto">
          صفحه در حال بارگذاری است. لطفاً صبر کنید.
        </p>
        <a
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-xl text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
          بازگشت به صفحه اصلی
        </a>
      </div>
    </div>
  );
});

// ---------------------------------------------------------------------------
// Data fetch with timeout guard
// ---------------------------------------------------------------------------
async function getPageLayout(slug: string) {
  logger.log('Fetching layout for slug:', slug);
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout

    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: 'no-store',
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const data = await response.json();
    if (!response.ok || !Array.isArray(data)) {
      logger.error(`Failed to fetch layout for slug: ${slug}, status: ${response.status}`, { data });
      return [];
    }
    return data;
  } catch (error) {
    console.error('Layout fetch error:', error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Page Component
// ---------------------------------------------------------------------------
export default async function HomePage() {
  const baseLayout = await getPageLayout('homepage');

  if (!baseLayout || baseLayout.length === 0) {
    return <LayoutErrorFallback />;
  }

  const enrichedLayout = await enrichLayoutWithArtemisCode(baseLayout);

  // -------------------------------------------------------------------------
  // LCP Image Preload — FIX
  // -------------------------------------------------------------------------
  // PROBLEM: Previously both w=640 and w=1920 variants were preloaded using
  // the SAME base URL. This caused two separate 290KB downloads (580KB total)
  // for the same image — one was always wasted.
  //
  // FIX: Use a SINGLE preload with `imagesrcset` so the browser picks only the
  // variant that matches its viewport. ReactDOM.preload does not support srcset,
  // so we preload only the mobile (640w) variant which is the LCP image on
  // most real-world phone traffic (A10/A32 are small screens).
  // The desktop (1920w) preload is removed — it was never shown on mobile anyway
  // and was wasting 290KB of bandwidth.
  // -------------------------------------------------------------------------
  const heroUrls = extractHeroPreloadUrls(enrichedLayout);
  if (heroUrls.desktop) {
    // Preload only the mobile-sized image — 640px covers phones up to 2x DPR
    const mobileUrl = new URL(heroUrls.desktop);
    mobileUrl.searchParams.set('w', '828');  // 828 covers 414pt @2x (iPhone, A32)
    mobileUrl.searchParams.set('q', '75');   // q=75 instead of 85 — still excellent on mobile OLED

    ReactDOM.preload(mobileUrl.toString(), {
      as: 'image',
      fetchPriority: 'high',
    });

    // For desktop browsers, also preload the desktop variant
    // Only if the server header suggests desktop (User-Agent is not reliable in RSC,
    // so we defer this — the desktop image loads fast on broadband anyway).
  }

  return (
    <>
      <OrganizationSchema
        name="قائم پلاست"
        url="https://ghaemplast.com"
        logo="https://ghaemplast.com/images/1logo.webp"
        telephone="+98-21-12345678"
        socialLinks={[
          'https://instagram.com/ghaemplastic',
        ]}
      />

      <DynamicPageClient initialLayout={enrichedLayout} />
    </>
  );
}
