import React, { memo } from "react";
import ReactDOM from "react-dom";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { extractHeroPreloadUrls } from "@/lib/hero-preload";
import { FiAlertTriangle, FiRefreshCw } from "react-icons/fi";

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
    <div className="min-h-screen bg-gray-50 dark:bg-[#0c0c0e] flex items-center justify-center relative overflow-hidden transition-colors duration-300">
      <div className="absolute inset-0 bg-gradient-to-br from-gray-100 via-gray-50 to-gray-100 dark:from-neutral-950 dark:via-[#0c0c0e] dark:to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />
      <div className="relative z-10 text-center px-6 py-12 sm:px-8 max-w-md w-full mx-4">
        <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 mb-6 sm:mb-8">
          <FiAlertTriangle className="w-7 h-7 sm:w-8 sm:h-8 text-red-500 dark:text-red-400" />
        </div>
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white mb-2 sm:mb-3 tracking-tight">
          Unable to Load Page
        </h1>
        <p className="text-sm sm:text-base text-gray-500 dark:text-neutral-400 mb-6 sm:mb-8 leading-relaxed">
          We couldn&apos;t fetch the layout for this page. Please check your
          connection or try again in a moment.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <a
            href="/"
            className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-indigo-500/20 text-center"
          >
            Go to Homepage
          </a>
          <a
            href="/"
            className="w-full sm:w-auto px-6 py-3 bg-gray-200 dark:bg-white/5 border border-gray-300 dark:border-white/10 hover:bg-gray-300 dark:hover:bg-white/10 text-gray-700 dark:text-neutral-300 rounded-xl text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
          >
            <FiRefreshCw className="w-4 h-4" />
            Retry
          </a>
        </div>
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
