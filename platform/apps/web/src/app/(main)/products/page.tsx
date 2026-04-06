import { Suspense } from "react";
import { logger } from "@/lib/logger";
import ProductListingClient from "./ProductListingClient";

import ProductListingSkeleton from "./components/ProductCardSkeleton";
import {
  ActiveFilters,
  SortValue,
  FilterItem,
  ALL_SORT_VALUES,
} from "@/shared/types/filters";
import { ErrorBoundary } from "@/shared/utils/ErrorBoundary";

/**
 * ============================================================================
 * Product Listing Page — Enterprise Product Catalog
 * Developed and maintained by PixelStack
 * ============================================================================
 */

/**
 * Smart SSR/Client detection for selecting the correct API endpoint.
 *
 * Server-side rendering uses the internal service mesh for lower latency,
 * while browser requests are routed through the public load balancer.
 */
const IS_SERVER = typeof window === "undefined";

const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000" // Server → internal service mesh
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud"; // Browser → public API gateway

/**
 * Validate sort parameter against allowed values.
 */
const isValidSortValue = (sort: string): sort is SortValue => {
  return (ALL_SORT_VALUES as string[]).includes(sort);
};

/**
 * Parse filter parameters from URL search params.
 */
const parseFiltersFromParams = (searchParams: URLSearchParams): ActiveFilters => {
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

  return filters;
};

/**
 * Generic UI fallback used when product loading fails.
 */
const ErrorFallback = () => (
  <div className="text-center py-10 text-error-600">
    <h2 className="text-xl font-semibold">Failed to load products</h2>
    <p>Please try again later or contact support if the problem persists.</p>
  </div>
);

/**
 * Server-side data loader responsible for:
 * - parsing filters
 * - validating sorting
 * - querying the product API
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
  const validKeys = ["minPrice", "maxPrice", "sort", "search", "categories"];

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

  const sortParam = urlSearchParams.get("sort");

  const initialSort = isValidSortValue(sortParam || "")
    ? (sortParam as SortValue)
    : "newest";

  if (!urlSearchParams.has("sort")) {
    urlSearchParams.set("sort", initialSort);
  }

  try {
    const url = `${API_BASE_URL}/api/products`;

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
    };

    const sortBy = {
      field: initialSort === "newest" ? "CREATED_AT" : initialSort || "CREATED_AT",
      direction: "DESC",
    };

    const body = JSON.stringify({
      first: 20,
      after: null,
      sortBy,
      filter,
    });

    logger.log("Fetching products from:", url, "payload:", body);

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,

      /**
       * Incremental Static Regeneration (ISR)
       * Product catalog is refreshed every 5 minutes.
       */
      next: { revalidate: 300 },
    });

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

    return (
      <ProductListingClient
        initialProducts={data.data.products}
        initialFilters={initialFilters}
        initialSort={initialSort}
        initialHasMore={data.data.pageInfo.hasNextPage}
        initialSearchQuery={initialSearchQuery}
        initialViewMode={initialViewMode}
      />
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const errorStack = error instanceof Error ? error.stack : "No stack trace";

    console.error("ProductListDataContainer error:", {
      message: errorMessage,
      stack: errorStack,
      endpoint: `${API_BASE_URL}/api/products`,
    });

    return <ErrorFallback />;
  }
}

/**
 * Main product listing page.
 */
export default async function ProductListingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <div className="pt-[5px] lg:pt-[4px] min-h-screen bg-white dark:bg-gray-950">
      <ErrorBoundary fallback={<ErrorFallback />}>
        <Suspense fallback={<ProductListingSkeleton />}>
          <ProductListDataContainer searchParams={searchParams} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

/**
 * Page metadata
 */
export const metadata = {
  title: "Products",
  description: "Browse our product catalog and discover high‑quality items.",
};