// src/app/(main)/page.tsx

import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";

// =========================================================================
// +++ ARTEMIS INTEGRATION +++
// Import the orchestrator function we created. This is the heart of the BFF logic.
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
// =========================================================================


/**
 * =========================================================
 *  PixelStack Dynamic Page System
 *  Enterprise-grade runtime page rendering
 *  Developed & maintained by PixelStack
 * =========================================================
 */

export const revalidate = 0;

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud";

/**
 * Fetch page layout definition from the backend layout service.
 * This function remains UNCHANGED. It only fetches the raw layout.
 */
async function getPageLayout(slug: string) {
  logger.log("Fetching layout for slug:", slug);
  try {
    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: "no-store",
    });
    logger.log("Response status:", response.status);
    if (!response.ok) {
      throw new Error(`Failed to fetch layout data for slug: ${slug}, status: ${response.status}`);
    }
    const data = await response.json();
    /*
    logger.log("Layout payload received:", data);
    */
    return data;
  } catch (error) {
    console.error("Layout fetch error:", error);
    return [];
  }
}

/**
 * Root homepage renderer
 *
 * The page structure is resolved dynamically and now enriched with Artemis components
 * on the server before being passed to the client renderer.
 */
export default async function HomePage() {
  // --- STEP 1: Fetch the base layout from your CMS (Your existing code) ---
  const baseLayout = await getPageLayout("homepage");

  // If the layout is empty or couldn't be fetched, we can handle it here.
  if (!baseLayout || baseLayout.length === 0) {
    // Optionally render a fallback or an error message
    return <div>Could not load page layout.</div>;
  }

  // =========================================================================
  // +++ ARTEMIS INTEGRATION STEP +++
  // --- STEP 2: Pass the raw layout to the Artemis orchestrator. ---
  // This server-side function will find any 'slots.artemis' blocks,
  // securely fetch their source code, and inject it into the layout.
  const enrichedLayout = await enrichLayoutWithArtemisCode(baseLayout);
  // =========================================================================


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

      {/* --- STEP 3: Pass the FINAL, enriched layout to the client component --- */}
      {/* DynamicPageClient now receives a layout that includes the source code */}
      {/* for dynamic components, enabling instant rendering on the client. */}
      <DynamicPageClient initialLayout={enrichedLayout} />
    </>
  );
}
