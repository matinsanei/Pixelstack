import React, { memo } from "react";
import ReactDOM from "react-dom";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { extractHeroPreloadUrls } from "@/lib/hero-preload";
import BorderGlow from "@/shared/ui/BorderGlow";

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
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4">
      <BorderGlow
        animated={true}
        edgeSensitivity={30}
        glowColor="260 80 70"
        backgroundColor="#120F17"
        borderRadius={24}
        glowRadius={40}
        glowIntensity={1.2}
        coneSpread={25}
        colors={['#6366f1', '#a855f7', '#38bdf8']}
      >
        <div className="text-center px-12 py-16">
          <div className="text-7xl font-bold text-white/[0.06] mb-4 select-none">404</div>
          <h1 className="text-xl font-medium text-white mb-2">
            This page doesn&apos;t exist yet
          </h1>
          <p className="text-neutral-500 text-sm mb-8 max-w-xs mx-auto leading-relaxed">
            It looks like this page hasn&apos;t been configured or the required content is missing.
          </p>
          <a
            href="/"
            className="inline-block px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors"
          >
            Go to Homepage
          </a>
        </div>
      </BorderGlow>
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
