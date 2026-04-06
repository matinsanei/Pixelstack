// src/app/page.tsx

import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { OrganizationSchema } from "@/shared/seo/schemas/OrganizationSchema";

/**
 * =========================================================
 *  PixelStack Dynamic Page System
 *  Enterprise-grade runtime page rendering
 *  Developed & maintained by PixelStack
 * =========================================================
 */

/**
 * ISR configuration
 * revalidate: 0 forces runtime rendering to ensure fresh data
 * on every request while still leveraging Next.js optimizations.
 */
export const revalidate = 0;

/**
 * API base URL resolution
 *
 * Server-side rendering uses the internal container/network URL.
 * Browser requests use the public API endpoint.
 */
const IS_SERVER = typeof window === "undefined";

const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000" // Internal API (SSR)
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud"; // Public API (Browser)

/**
 * Fetch page layout definition from the backend layout service.
 * The layout describes which blocks/components should be rendered.
 */
async function getPageLayout(slug: string) {
  logger.log("Fetching layout for slug:", slug);

  try {
    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: "no-store",
    });

    logger.log("Response status:", response.status);

    if (!response.ok) {
      throw new Error(
        `Failed to fetch layout data for slug: ${slug}, status: ${response.status}`
      );
    }

    const data = await response.json();
    logger.log("Layout payload received:", data);

    return data;
  } catch (error) {
    console.error("Layout fetch error:", error);
    return [];
  }
}

/**
 * Root homepage renderer
 *
 * The page structure is resolved dynamically from the backend
 * layout service and rendered on the client through
 * DynamicPageClient.
 */
export default async function HomePage() {
  const initialLayout = await getPageLayout("homepage");

  return (
    <>
      {/* Organization structured data for SEO */}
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

      {/* Dynamic page content rendered from layout configuration */}
      <DynamicPageClient initialLayout={initialLayout} />
    </>
  );
}
