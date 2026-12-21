// src/app/(main)/[...slug]/page.tsx
// PixelStack Enterprise – Dynamic Page Renderer with Artemis Integration
// Production-ready, type-safe, and optimized for performance

import ReactDOM from 'react-dom';
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import { logger } from "@/lib/logger";
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { extractHeroPreloadUrls } from "@/lib/hero-preload";
import { fetchLayoutForPreview } from "@/lib/draft-helpers";
import { getTranslations } from "next-intl/server";
import { apiFetch } from "@/lib/shop-fetch";
import { branding } from "@/config/branding";

export const revalidate = 120;

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || '';

// ------------------------------------------------------------------
// Normalized layout fetching with robust error handling
// ------------------------------------------------------------------
async function fetchLayout(slug: string, draft?: { documentId?: string; v?: string }): Promise<any[] | null> {
  const isDraft = Boolean(draft?.documentId);
  const url = isDraft
    ? `${API_BASE_URL}/api/layout/draft/${slug}?documentId=${encodeURIComponent(draft!.documentId!)}&v=${encodeURIComponent(draft?.v || String(Date.now()))}`
    : `${API_BASE_URL}/api/layout/${slug}`;

  try {
    const response = await apiFetch(
      url,
      isDraft
        ? { cache: "no-store", headers: { Accept: "application/json" } }
        : { next: { revalidate: 120 }, headers: { Accept: "application/json" } },
    );

    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} – ${response.statusText}`);
    }

    const data = await response.json();

    // Normalize different API response shapes
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.data)) return data.data;
    if (data && Array.isArray(data.layout)) return data.layout;
    if (data && Array.isArray(data.blocks)) return data.blocks;

    logger.warn(`Unexpected layout structure for slug: ${slug}`, {
      type: typeof data,
      keys: Object.keys(data ?? {}),
    });
    return [];
  } catch (error) {
    logger.error(`Layout fetch failed for slug: ${slug}`, error);
    return null;
  }
}

// ------------------------------------------------------------------
// SEO Metadata — fetches page title from CMS
// ------------------------------------------------------------------
export async function generateMetadata({ params }: DynamicSlugPageProps): Promise<Metadata> {
  const { slug: slugArray, locale } = await params;
  const slug = slugArray.join("/");
  const t = await getTranslations("common");

  const isFa = locale === "fa";
  const brandTitle = isFa ? branding.companyNameFa : branding.companyName;

  // Home page or case-variant AI Hub routes (/AI -> /ai): skip CMS meta fetch.
  if (!slug || slug.toLowerCase() === 'ai' || slug.toLowerCase().startsWith('ai/')) {
    return {
      title: brandTitle,
      description: t("defaultDescription"),
    };
  }

  const IS_SERVER = typeof window === "undefined";
  const API_BASE_URL = IS_SERVER
    ? process.env.API_BASE_URL || "http://custom-api:3000"
    : process.env.NEXT_PUBLIC_API_URL || '';

  try {
    const res = await apiFetch(`${API_BASE_URL}/api/layout/${slug}/meta`, {
      next: { revalidate: 600 },
    });
    if (res.ok) {
      const meta = await res.json();
      return {
        title: meta.title || brandTitle,
        description: t("defaultDescription"),
        openGraph: {
          title: meta.title || brandTitle,
          description: t("defaultDescription"),
        },
      };
    }
  } catch {
    // Fallback silently
  }

  return {
    title: `${slug.charAt(0).toUpperCase() + slug.slice(1)} | ${brandTitle}`,
    description: t("defaultDescription"),
  };
}

// ------------------------------------------------------------------
// Page component with typed params (Next.js 15+ Promise convention)
// ------------------------------------------------------------------
interface DynamicSlugPageProps {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Promise<{ cms?: string; collection?: string; t?: string; exp?: string; sig?: string; preview?: string; status?: string; documentId?: string; v?: string }>;
}

export default async function DynamicSlugPage({ params, searchParams }: DynamicSlugPageProps) {
  const { slug: slugArray, locale } = await params;
  const slug = slugArray.join("/");

  // Redirect uppercase /AI or /AI/... to canonical lowercase /ai routes instead
  // of treating them as CMS [...slug] pages.
  const lowerSlug = slug.toLowerCase();
  if (lowerSlug === 'ai' || lowerSlug.startsWith('ai/')) {
    redirect(locale === 'fa' ? `/${lowerSlug}` : `/${locale}/${lowerSlug}`);
  }

  const { cms, collection, t, exp, sig, preview, status, documentId, v } = await searchParams;
  const isDraftPreview = preview === 'true' && status === 'draft' && Boolean(documentId);

  // 1. Fetch raw layout from CMS (preview-aware; signed Payload drafts via
  // ?cms=payload&collection=..&t=..&exp=..&sig=.. or ar-cms drafts via
  // ?preview=true&status=draft&documentId=..)
  const previewLayout = await fetchLayoutForPreview(slug, { cms, collection, t, exp, sig });
  const rawLayout = previewLayout || await fetchLayout(slug, isDraftPreview ? { documentId, v } : undefined);
  if (!rawLayout || rawLayout.length === 0) {
    notFound();
  }

  // 2. Enrich Artemis blocks (fetch component code + props)
  let enrichedLayout = rawLayout;
  try {
    enrichedLayout = await enrichLayoutWithArtemisCode(rawLayout);
  } catch (error) {
    // Fallback: serve original layout without dynamic components
    logger.error(`Artemis enrichment failed for slug: ${slug}`, error);
  }

  // 3. Preload hero image so browser starts downloading before JS executes
  const heroUrls = extractHeroPreloadUrls(enrichedLayout);
  if (heroUrls.desktop) {
    try {
      if (heroUrls.desktop.startsWith("http://") || heroUrls.desktop.startsWith("https://")) {
        const desktopUrl = new URL(heroUrls.desktop);
        desktopUrl.searchParams.set('w', '1920');
        desktopUrl.searchParams.set('q', '85');
        ReactDOM.preload(desktopUrl.toString(), { as: 'image', fetchPriority: 'high' });

        const mobileUrl = new URL(heroUrls.desktop);
        mobileUrl.searchParams.set('w', '640');
        mobileUrl.searchParams.set('q', '85');
        ReactDOM.preload(mobileUrl.toString(), { as: 'image', fetchPriority: 'high' });
      } else {
        ReactDOM.preload(heroUrls.desktop, { as: 'image', fetchPriority: 'high' });
      }
    } catch (_) {}
  }

  // 4. Render client-side dynamic page
  return (
    <main>
      <DynamicPageClient initialLayout={enrichedLayout} />
    </main>
  );
}