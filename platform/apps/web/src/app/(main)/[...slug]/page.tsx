// src/app/(main)/[...slug]/page.tsx

import { notFound } from "next/navigation";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";

// This is the same function from your homepage, now used here as well.
const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud";

async function getPageLayout(slug: string) {
  logger.log("Fetching layout for slug:", slug);
  try {
    const response = await fetch(`${API_BASE_URL}/api/layout/${slug}`, {
      cache: "no-store",
    });
    if (response.status === 404) {
      return null; // Handle 404 gracefully
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch layout data for slug: ${slug}, status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error("Layout fetch error:", error);
    return null; // Return null on error
  }
}

interface DynamicSlugPageProps {
  params: Promise<{ slug: string[] }>; // ✅ Changed to Promise for Next.js 15+
}

/**
 * This is the Server Component responsible for rendering all other dynamic pages
 * based on the URL slug (e.g., /about, /terms-of-service, etc.).
 */
export default async function DynamicSlugPage({ params }: DynamicSlugPageProps) {
  // ✅ Step 1: Await params to unwrap the Promise
  const { slug: slugArray } = await params;
  
  // ✅ Step 2: Convert the array slug into a single string path
  // e.g., ['about', 'team'] -> 'about/team'
  const slug = slugArray.join('/');

  // --- STEP 3: Fetch the base layout from your CMS using the dynamic slug ---
  const baseLayout = await getPageLayout(slug);

  // If the CMS returns no layout for this slug, show a 404 page.
  if (!baseLayout) {
    notFound();
  }

  // --- STEP 4: Pass the raw layout to the Artemis orchestrator for enrichment ---
  const enrichedLayout = await enrichLayoutWithArtemisCode(baseLayout);

  // --- STEP 5: Pass the final, enriched layout to the client renderer ---
  return (
    <main>
      <DynamicPageClient initialLayout={enrichedLayout} />
    </main>
  );
}