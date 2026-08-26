import React from "react";
import ReactDOM from "react-dom";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { extractHeroPreloadUrls } from "@/lib/hero-preload";
import { fetchLayoutForPreview } from "@/lib/draft-helpers";
import LayoutErrorFallback from "@/shared/system/LayoutErrorFallback";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { branding } from "@/config/branding";
import { WEBSITE_URL } from "@/config/domains";

// ISR: cache for 60s, revalidate in background on next request
export const revalidate = 60;

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || '';

async function getPageLayout(slug: string) {
  logger.log("Fetching layout for slug:", slug);
  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: "force-cache",
      next: { revalidate: 60 },
    });
    if (!response.ok) {
      throw new Error(
        `Failed to fetch layout data for slug: ${slug}, status: ${response.status}`,
      );
    }
    return await response.json();
  } catch (error) {
    console.error("Layout fetch error:", error);
    return [];
  }
}

export default async function HomePage() {
  const previewLayout = await fetchLayoutForPreview('homepage');
  const baseLayout = previewLayout || await getPageLayout("homepage");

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
        name={branding.companyName}
        url={WEBSITE_URL}
        logo={process.env.NEXT_PUBLIC_MEDIA_URL ? `${process.env.NEXT_PUBLIC_MEDIA_URL}/logo.png` : '/logo.png'}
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
