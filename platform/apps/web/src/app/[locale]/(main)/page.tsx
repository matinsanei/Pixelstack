import React from "react";
import ReactDOM from "react-dom";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { extractHeroPreloadUrls } from "@/lib/hero-preload";
import { fetchLayoutForPreview } from "@/lib/draft-helpers";
import LayoutErrorFallback from "@/shared/system/LayoutErrorFallback";
import { apiFetch } from "@/lib/shop-fetch";
import { getShopProfile } from "@/lib/shop";
import { WEBSITE_URL } from "@/config/domains";
import { MOCK_HOME_LAYOUT } from "@/mocks/layout-mock";

// ISR: cache for 60s, revalidate in background on next request
export const revalidate = 60;

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || '';

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function getPageLayout(slug: string, draft?: { documentId?: string; v?: string }) {
  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    return MOCK_HOME_LAYOUT;
  }
  logger.log("Fetching layout for slug:", slug);
  try {
    const isDraft = Boolean(draft?.documentId);
    const url = isDraft
      ? `${API_BASE_URL}/api/layout/draft/${slug}?documentId=${encodeURIComponent(draft!.documentId!)}&v=${encodeURIComponent(draft?.v || String(Date.now()))}`
      : `${API_BASE_URL}/api/layout/${slug}`;
    const response = await apiFetch(
      url,
      isDraft
        ? { cache: "no-store" }
        : { cache: "force-cache", next: { revalidate: 60 } },
    );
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

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = (await searchParams) || {};
  const isDraftPreview = firstParam(sp.preview) === 'true' && firstParam(sp.status) === 'draft';
  const draftDocId = isDraftPreview ? firstParam(sp.documentId) : undefined;
  const draftV = isDraftPreview ? firstParam(sp.v) : undefined;
  const previewLayout = await fetchLayoutForPreview('home', {
    cms: firstParam(sp.cms),
    collection: firstParam(sp.collection),
    t: firstParam(sp.t),
    exp: firstParam(sp.exp),
    sig: firstParam(sp.sig),
  });
  const fetched = previewLayout || await getPageLayout("home", draftDocId ? { documentId: draftDocId, v: draftV } : undefined);
  const isMocked = process.env.NEXT_PUBLIC_MOCKED === '1' || process.env.NODE_ENV === 'development';
  const baseLayout = (fetched && fetched.length > 0)
    ? fetched
    : (isMocked ? MOCK_HOME_LAYOUT : []);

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
    try {
      if (heroUrls.desktop.startsWith("http://") || heroUrls.desktop.startsWith("https://")) {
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
      } else {
        ReactDOM.preload(heroUrls.desktop, {
          as: "image",
          fetchPriority: "high",
        });
      }
    } catch (_) {}
  }

  const shop = await getShopProfile().catch(() => null);
  const brand = shop?.brand || {};
  const schemaSocial = [brand.social?.instagram, brand.social?.twitter, brand.social?.telegram].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );

  return (
    <>
      <OrganizationSchema
        name={brand.name || brand.seoTitle || "سارا استادیو"}
        url={WEBSITE_URL}
        logo={brand.logoUrl || (process.env.NEXT_PUBLIC_MEDIA_URL ? `${process.env.NEXT_PUBLIC_MEDIA_URL}/logo.png` : '/images/logo.png')}
        telephone={brand.supportPhone || undefined}
        socialLinks={schemaSocial}
      />

      <DynamicPageClient initialLayout={enrichedLayout} />
    </>
  );
}
