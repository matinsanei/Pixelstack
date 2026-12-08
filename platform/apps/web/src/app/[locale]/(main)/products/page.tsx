// src/app/(main)/products/page.tsx

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, getLocale } from "next-intl/server";
import { permanentRedirect } from "next/navigation";
import { logger } from "@/lib/logger";
import ProductListingClient from "./ProductListingClient";
import { buildCategorySlug } from "@/shared/utils/category-url";

import ProductListingSkeleton from "./components/ProductCardSkeleton";
import {
  ActiveFilters,
  SortValue,
  FilterItem,
  ALL_SORT_VALUES,
  sortMap,
} from "@/shared/types/filters";
import { ErrorBoundary } from "@/shared/utils/ErrorBoundary";
import ProductErrorFallback from "@/shared/system/ProductErrorFallback";
import { getCachedFilterMetadata } from "@/lib/filters-cache";
import { getShopProfile } from "@/lib/shop";

// =========================================================================
// +++ ARTEMIS INTEGRATION +++
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { apiFetch } from "@/lib/shop-fetch";
// =========================================================================

/**
 * ============================================================================
 * Product Listing Page — Enterprise Product Catalog
 * Developed and maintained by PixelStack
 * ============================================================================
 */

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return {
    title: t("products"),
    description: t("defaultDescription"),
    openGraph: {
      title: t("products"),
      description: t("defaultDescription"),
    },
  };
}

/**
 * Smart SSR/Client detection for selecting the correct API endpoint.
 *
 * Server-side rendering uses the internal service mesh for lower latency,
 * while browser requests are routed through the public load balancer.
 */
const IS_SERVER = typeof window === "undefined";

const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000" // Server → internal service mesh
  : process.env.NEXT_PUBLIC_API_URL || ''; // Browser → public API gateway

/**
 * Server-side fetch with a hard timeout. Plain fetch() without a signal can
 * hang forever on a stalled connection — inside a Suspense boundary that
 * means eternal skeletons (in dark mode they look like transparent cards).
 * A timeout converts the hang into the normal error path (fallback UI).
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch page layout definition from the backend layout service.
 * (Same as homepage)
 */
async function getPageLayout(slug: string) {
  logger.log("Fetching layout for slug:", slug);
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/layout/${slug}`, {
      next: { revalidate: 60 },
    }, 8000);
    logger.log("Response status:", response.status);
    if (!response.ok) {
      throw new Error(
        `Failed to fetch layout data for slug: ${slug}, status: ${response.status}`
      );
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Layout fetch error:", error);
    return [];
  }
}

/**
 * Validate sort parameter against allowed values.
 */
const isValidSortValue = (sort: string): sort is SortValue => {
  return (ALL_SORT_VALUES as string[]).includes(sort);
};

/**
 * Parse filter parameters from URL search params.
 */
const parseFiltersFromParams = (
  searchParams: URLSearchParams
): ActiveFilters => {
  logger.log("Parsing search parameters:", Object.fromEntries(searchParams));

  const filters: ActiveFilters = {};

  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");

  if (minPrice || maxPrice) {
    filters.priceRange = {
      min: minPrice ? parseInt(minPrice, 10) : null,
      max: maxPrice ? parseInt(maxPrice, 10) : null,
    };
  }

  const categories = searchParams.getAll("categories");

  if (categories.length > 0) {
    filters.categories = categories.map(
      (id) =>
        ({
          id,
          name: `Category ${id}`,
        } as FilterItem)
    );
  }

  // Dynamic attribute filters: ?attributes=<slug>:<valueName>
  const attributeFilters: Record<string, FilterItem[]> = {};
  for (const raw of searchParams.getAll("attributes")) {
    const separatorIndex = raw.indexOf(":");
    if (separatorIndex <= 0) continue;
    const slug = raw.slice(0, separatorIndex);
    const valueName = raw.slice(separatorIndex + 1);
    if (!attributeFilters[slug]) attributeFilters[slug] = [];
    if (!attributeFilters[slug].some((f) => f.id === valueName)) {
      attributeFilters[slug].push({ id: valueName, name: valueName });
    }
  }
  if (Object.keys(attributeFilters).length > 0) {
    filters.attributes = attributeFilters;
  }

  return filters;
};

/**
 * Server-side data loader responsible for:
 * - parsing filters
 * - validating sorting
 * - querying the product API
 * - fetching dynamic hero layout from CMS
 * - passing initial data to the client component
 */
async function ProductListDataContainer({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;

  logger.log("Received search parameters:", resolvedSearchParams);

  const urlSearchParams = new URLSearchParams();

  /**
   * Only allow specific query parameters to propagate to the API.
   * This prevents unwanted or malicious query injection.
   */
  const validKeys = ["minPrice", "maxPrice", "sort", "search", "categories", "attributes"];

  validKeys.forEach((key) => {
    const value = resolvedSearchParams[key];

    if (value) {
      if (Array.isArray(value)) {
        value.forEach((v) => urlSearchParams.append(key, v));
      } else {
        urlSearchParams.append(key, value);
      }
    }
  });

  logger.log(
    "Normalized URLSearchParams:",
    Object.fromEntries(urlSearchParams)
  );

  // Enterprise: single-category query → 301 to canonical /category/{id}/{persianSlug}
  // Keeps old ?categories=lywn-khgdhy links indexed correctly. ID is truth, Persian slug is cosmetic.
  const catsForRedirect = urlSearchParams.getAll("categories");
  if (catsForRedirect.length === 1 && !urlSearchParams.get("search") && urlSearchParams.getAll("attributes").length === 0) {
    const rawCat = catsForRedirect[0];
    try {
      const locale = await getLocale();
      const meta = await getCachedFilterMetadata('default-channel').catch(() => null);
      const match = meta?.categories?.find((c: any) => c.id === rawCat || c.slug === rawCat || c.categoryId === rawCat);
      if (match) {
        const persian = buildCategorySlug({ name: match.name });
        permanentRedirect(`/${locale}/category/${encodeURIComponent(match.id)}/${encodeURIComponent(persian)}`);
      }
    } catch {}
  }

  const sortParam = urlSearchParams.get("sort");

  const initialSort = isValidSortValue(sortParam || "")
    ? (sortParam as SortValue)
    : "relevance";

  if (!urlSearchParams.has("sort")) {
    urlSearchParams.set("sort", initialSort);
  }

  // =========================================================================
  // +++ FETCH DYNAMIC HERO LAYOUT (Same pattern as homepage) +++
  // =========================================================================
  let enrichedHeroLayout = undefined;

  try {
    const baseHeroLayout = await getPageLayout("products-hero");
    if (baseHeroLayout && baseHeroLayout.length > 0) {
      enrichedHeroLayout = await enrichLayoutWithArtemisCode(baseHeroLayout);
    }
  } catch (error) {
    console.error("Failed to fetch hero layout for products:", error);
    // Continue without hero layout if it fails
  }
  // =========================================================================

  try {
    const url = `${API_BASE_URL}/api/products`;
    const isMocked = process.env.NEXT_PUBLIC_MOCKED === "1";

    if (isMocked) {
      const { MOCK_PRODUCTS, MOCK_FILTER_DATA } = await import("@/mocks/products-mock");
      const initialFilters = parseFiltersFromParams(urlSearchParams);
      const initialSearchQuery = urlSearchParams.get("search") || "";
      const initialViewMode = (urlSearchParams.get("view") === "list" ? "list" : "grid") as "list" | "grid";

      return (
        <ProductListingClient
          initialProducts={MOCK_PRODUCTS}
          initialFilters={initialFilters}
          initialSort={initialSort}
          initialHasMore={false}
          initialSearchQuery={initialSearchQuery}
          initialViewMode={initialViewMode}
          heroLayout={enrichedHeroLayout}
          initialFilterData={MOCK_FILTER_DATA}
        />
      );
    }

    // Build dynamic attribute filter map from ?attributes=<slug>:<valueName>
    const attributeFilters: Record<string, string[]> = {};
    for (const raw of urlSearchParams.getAll("attributes")) {
      const separatorIndex = raw.indexOf(":");
      if (separatorIndex <= 0) continue;
      const slug = raw.slice(0, separatorIndex);
      const valueName = raw.slice(separatorIndex + 1);
      if (!attributeFilters[slug]) attributeFilters[slug] = [];
      if (!attributeFilters[slug].includes(valueName)) attributeFilters[slug].push(valueName);
    }

    const filter = {
      price: {
        gte: urlSearchParams.get("minPrice")
          ? parseInt(urlSearchParams.get("minPrice")!, 10)
          : undefined,
        lte: urlSearchParams.get("maxPrice")
          ? parseInt(urlSearchParams.get("maxPrice")!, 10)
          : undefined,
      },
      categories: urlSearchParams.getAll("categories"),
      search: urlSearchParams.get("search") || undefined,
      ...(Object.keys(attributeFilters).length ? { attributes: attributeFilters } : {}),
    };

    const sortMapping = sortMap[initialSort] || sortMap.relevance;
    const sortBy = {
      field: sortMapping.field,
      direction: sortMapping.direction,
    };

    const body = JSON.stringify({
      first: 20,
      after: null,
      sortBy,
      filter,
    });

    logger.log("Fetching products from:", url, "payload:", body);

      /**
       * Fetch from API — no ISR cache. Cache invalidation is handled
       * by the Saleor webhook → Custom API → Next.js revalidatePath.
       * 15s timeout: Saleor-backed, slower than layout calls.
       */
      const response = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        cache: "no-store",
      }, 15000);

    if (!response.ok) {
      const errorText = await response.text();

      console.error("Product API error:", {
        status: response.status,
        statusText: response.statusText,
        responseText: errorText,
      });

      throw new Error(`Failed to fetch products: ${response.status}`);
    }

    const data = await response.json();

    logger.log("Product API response:", data);

    /**
     * Validate response structure
     */
    if (!data?.data?.products || !data?.data?.pageInfo) {
      console.error("Invalid product API response:", data);
      throw new Error("Invalid API response structure");
    }

    const initialFilters = parseFiltersFromParams(urlSearchParams);

    const initialSearchQuery = urlSearchParams.get("search") || "";

    const initialViewMode = (urlSearchParams.get("view") === "list"
      ? "list"
      : "grid") as "list" | "grid";

    // Filter metadata via `use cache` — no request on every /products hit, cached for hours
    let initialFilterData = null;
    try {
      initialFilterData = await getCachedFilterMetadata('default-channel');
    } catch (e) {
      logger.error('Failed to fetch filter metadata (cached)', e);
    }

    return (
      <ProductListingClient
        initialProducts={data.data.products}
        initialFilters={initialFilters}
        initialSort={initialSort}
        initialHasMore={data.data.pageInfo.hasNextPage}
        initialSearchQuery={initialSearchQuery}
        initialViewMode={initialViewMode}
        // +++ Pass enriched hero layout to client +++
        heroLayout={enrichedHeroLayout}
        initialFilterData={initialFilterData}
      />
    );
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    const errorStack = error instanceof Error ? error.stack : "No stack trace";

    console.error("ProductListDataContainer error:", {
      message: errorMessage,
      stack: errorStack,
      endpoint: `${API_BASE_URL}/api/products`,
    });

    return <ProductErrorFallback />;
  }
}

/**
 * Main product listing page.
 *
 * Catalog-mode shops bypass the commerce pipeline entirely: items come from
 * the shop's `catalog_items` (no Saleor, no filters, no cart).
 */
export default async function ProductListingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const shop = await getShopProfile().catch(() => null);
  if (shop?.mode === 'catalog') {
    const params = await searchParams;
    const q = params.search;
    const search = Array.isArray(q) ? q[0] : q;
    const { fetchCatalogItems } = await import('@/features/catalog/catalog.api.service');
    const { CatalogGrid } = await import('@/features/catalog/components');
    const locale = shop.locales[0] ?? 'fa';
    const { items } = await fetchCatalogItems({
      search,
      limit: 48,
      locale,
      channelSlug: shop.channelSlug,
    }).catch(() => ({ items: [] }));
    return (
      <div className="pt-[5px] lg:pt-[4px] min-h-screen bg-white dark:bg-black">
        <div className="m-3 p-4">
          <CatalogGrid items={items} locale={locale} />
        </div>
      </div>
    );
  }
  return (
    <div className="pt-[5px] lg:pt-[4px] min-h-screen bg-white dark:bg-black">
      <ErrorBoundary fallback={<ProductErrorFallback />}>
        <Suspense
          fallback={
            <div className="max-w-7xl mx-auto pt-24 sm:pt-28 px-4 pb-12 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(12)].map((_, i) => (
                <ProductListingSkeleton key={i} />
              ))}
            </div>
          }
        >
          <ProductListDataContainer searchParams={searchParams} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

