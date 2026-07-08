import React, { memo } from "react";
import ReactDOM from "react-dom";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { extractHeroPreloadUrls } from "@/lib/hero-preload";

// Dynamic rendering: every request fetches fresh data from API.
// API has its own multi-tier Redis cache (L1 in-memory + L2 Redis),
// so there's no performance loss. This ensures cache purge works
// correctly across all Node.js cluster workers (ISR was per-worker).
export const dynamic = 'force-dynamic';

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud";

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
          Coming Soon
        </h1>
        <p className="text-sm sm:text-base text-neutral-500 dark:text-neutral-400 mb-10 leading-relaxed max-w-sm mx-auto">
          This section is being prepared. Our team is working on something great for you.
        </p>

        <a
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-xl text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
          Back to Home
        </a>
      </div>
    </div>
  );
});

async function getPageLayout(slug: string) {
  logger.log("Fetching layout for slug:", slug);
  try {
    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data)) {
      logger.error(
        `Failed to fetch layout data for slug: ${slug}, status: ${response.status}`,
        { data },
      );
      return [];
    }
    return data;
  } catch (error) {
    console.error("Layout fetch error:", error);
    return [];
  }
}

export default async function HomePage() {
  const baseLayout = await getPageLayout("homepage");

  if (!baseLayout || baseLayout.length === 0) {
    return <LayoutErrorFallback />;
  }

  const enrichedLayout = await enrichLayoutWithArtemisCode(baseLayout);

  // Inject <link rel="preload"> for hero LCP images into the HTML head.
  // The browser starts downloading before any JS executes — biggest LCP win.
  // Both mobile (?w=640) and desktop (?w=1920) variants are preloaded so
  // whichever viewport matches, the image is already cached.
  const heroUrls = extractHeroPreloadUrls(enrichedLayout);
  if (heroUrls.desktop) {
    const desktopUrl = new URL(heroUrls.desktop);
    desktopUrl.searchParams.set("w", "1920");
    desktopUrl.searchParams.set("q", "85");
    ReactDOM.preload(desktopUrl.toString(), {
      as: "image",
      fetchPriority: "high",
    });

    const mobileUrl = new URL(heroUrls.desktop);
    mobileUrl.searchParams.set("w", "640");
    mobileUrl.searchParams.set("q", "85");
    ReactDOM.preload(mobileUrl.toString(), {
      as: "image",
      fetchPriority: "high",
    });
  }

  return (
    <>
      <OrganizationSchema
        name="Pixel Stack"
        url="https://pixelstack.cloud"
        logo="https://pixelstack.cloud/logo.png"
        telephone="+98-21-12345678"
        socialLinks={[
          "https://instagram.com/ghaemplastic",
          "https://twitter.com/ghaemplastic",
        ]}
      />

      <DynamicPageClient initialLayout={enrichedLayout} />
    </>
  );
}
