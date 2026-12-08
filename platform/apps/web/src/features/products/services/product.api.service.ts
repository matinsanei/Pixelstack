// ============================================================================
// PRODUCT API SERVICE
// High‑Performance Product Retrieval Layer
// Designed for high‑scale environments with advanced caching,
// request deduplication, retry strategies, and fault tolerance.
// ============================================================================

import { Product } from '@/shared/types/product';
import { logger } from '@/lib/logger';
import { PUBLIC_API_URL, INTERNAL_API_URL, normalizeUrl } from '@/config/domains';

// ============================================================================
// BASE URL CONFIGURATION
// Environment‑aware API endpoint resolution (SSR vs Browser)
// ============================================================================

const IS_SERVER = typeof window === 'undefined';

/**
 * Resolve the correct API base URL depending on execution context.
 *
 * Server-side:
 *   Direct communication with the internal Docker service network.
 *
 * Client-side:
 *   Public API endpoint exposed through the gateway.
 */
const API_BASE = IS_SERVER
  ? (process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL)
  : (process.env.NEXT_PUBLIC_API_URL || PUBLIC_API_URL);

const API_BASE_URL = normalizeUrl(API_BASE);

logger.log(
  `[ProductService] Runtime: ${IS_SERVER ? 'SERVER (SSR)' : 'CLIENT (Browser)'} | BaseURL: ${API_BASE_URL}`
);

// ============================================================================
// CLIENT CACHE CONFIGURATION
// ============================================================================

type CacheEntry = {
  data: Product;
  timestamp: number;
  staleTime: number;
};

const clientCache = new Map<string, CacheEntry>();

const CACHE_CONFIG = {
  TTL: 5 * 60 * 1000,
  STALE_TIME: 30 * 60 * 1000,
  MAX_SIZE: 100,
};

// ============================================================================
// REQUEST DEDUPLICATION
// Prevents multiple concurrent requests for the same resource
// ============================================================================

const pendingRequests = new Map<string, Promise<Product | null>>();

// ============================================================================
// CIRCUIT BREAKER IMPLEMENTATION
// Protects the system from cascading failures
// ============================================================================

interface CircuitBreakerState {
  failures: number;
  lastFailureTime: number;
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
}

const circuitBreaker: CircuitBreakerState = {
  failures: 0,
  lastFailureTime: 0,
  state: 'CLOSED',
};

const CIRCUIT_BREAKER_CONFIG = {
  THRESHOLD: 5,
  TIMEOUT: 60000,
  RESET_TIMEOUT: 30000,
};

function checkCircuitBreaker(): boolean {
  const now = Date.now();

  if (circuitBreaker.state === 'OPEN') {
    if (now - circuitBreaker.lastFailureTime > CIRCUIT_BREAKER_CONFIG.TIMEOUT) {
      circuitBreaker.state = 'HALF_OPEN';
      logger.log('[CircuitBreaker] Transition → HALF_OPEN');
      return true;
    }

    console.error('[CircuitBreaker] Circuit OPEN — request rejected');
    return false;
  }

  return true;
}

function recordSuccess(): void {
  if (circuitBreaker.state === 'HALF_OPEN') {
    circuitBreaker.state = 'CLOSED';
    circuitBreaker.failures = 0;
    logger.log('[CircuitBreaker] Transition → CLOSED');
  }

  const now = Date.now();

  if (now - circuitBreaker.lastFailureTime > CIRCUIT_BREAKER_CONFIG.RESET_TIMEOUT) {
    circuitBreaker.failures = 0;
  }
}

function recordFailure(): void {
  circuitBreaker.failures++;
  circuitBreaker.lastFailureTime = Date.now();

  if (circuitBreaker.failures >= CIRCUIT_BREAKER_CONFIG.THRESHOLD) {
    circuitBreaker.state = 'OPEN';
    console.error(
      `[CircuitBreaker] Transition → OPEN after ${circuitBreaker.failures} failures`
    );
  }
}

// ============================================================================
// RETRY STRATEGY
// Exponential backoff for transient failures
// ============================================================================

async function fetchWithRetry<T>(
  fetcher: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T> {
  try {
    return await fetcher();
  } catch (error) {
    if (retries <= 0) throw error;

    logger.log(`[Retry] Attempt failed — retrying (${retries} attempts remaining)`);

    await new Promise((resolve) => setTimeout(resolve, delay));

    return fetchWithRetry(fetcher, retries - 1, delay * 2);
  }
}

// ============================================================================
// CLIENT CACHE MANAGEMENT
// ============================================================================

function getCachedProduct(key: string): Product | null {
  if (IS_SERVER) return null;

  const cached = clientCache.get(key);
  if (!cached) return null;

  const now = Date.now();
  const age = now - cached.timestamp;

  if (age < CACHE_CONFIG.TTL) {
    logger.log(`[Cache] HIT (fresh) → ${key}`);
    return cached.data;
  }

  if (age < cached.staleTime) {
    logger.log(`[Cache] HIT (stale) → ${key}`);
    return cached.data;
  }

  logger.log(`[Cache] MISS (expired) → ${key}`);
  clientCache.delete(key);

  return null;
}

function setCachedProduct(key: string, data: Product): void {
  if (IS_SERVER) return;

  if (clientCache.size >= CACHE_CONFIG.MAX_SIZE) {
    const firstKey = clientCache.keys().next().value;
    if (firstKey) clientCache.delete(firstKey);
  }

  clientCache.set(key, {
    data,
    timestamp: Date.now(),
    staleTime: CACHE_CONFIG.STALE_TIME,
  });

  logger.log(`[Cache] STORE → ${key}`);
}

// ============================================================================
// PRODUCT FETCHING
// ============================================================================

/**
 * Retrieve a single product using its slug.
 *
 * Features:
 * - Circuit breaker protection
 * - Client-side caching
 * - Request deduplication
 * - Background revalidation
 * - Retry with exponential backoff
 */
export async function fetchProductBySlug(
  productSlug: string,
  channelSlug: string = 'default-channel',
  // Phase-1 multi-tenancy: explicit shop hint for server-side fetches
  // (?shop= separates Next cache + API tenant resolution). Client cache
  // stays channel-keyed (channels are unique per shop).
  shopId?: string,
): Promise<Product | null> {
  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    const { findMockProduct } = await import('@/mocks/products-mock');
    return findMockProduct(productSlug) as any;
  }

  const cacheKey = `product:${productSlug}:${channelSlug}`;

  if (!checkCircuitBreaker()) {
    const stale = getCachedProduct(cacheKey);
    if (stale) {
      logger.log('[CircuitBreaker] Serving stale cache due to open circuit');
      return stale;
    }

    throw new Error('Service temporarily unavailable');
  }

  const cached = getCachedProduct(cacheKey);

  if (cached) {
    const now = Date.now();
    const cacheEntry = clientCache.get(cacheKey);

    if (cacheEntry && now - cacheEntry.timestamp > CACHE_CONFIG.TTL) {
      fetchProductFromAPI(productSlug, channelSlug, cacheKey, shopId).catch(console.error);
    }

    return cached;
  }

  if (pendingRequests.has(cacheKey)) {
    logger.log(`[Deduplication] Awaiting existing request → ${cacheKey}`);
    return pendingRequests.get(cacheKey)!;
  }

  const requestPromise = fetchProductFromAPI(productSlug, channelSlug, cacheKey, shopId);

  pendingRequests.set(cacheKey, requestPromise);

  try {
    return await requestPromise;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}

/**
 * Fetch a product by its immutable Saleor Global ID (base64 "Product:<id>").
 * The backend resolves the product from the ID only — the slug segment of the
 * URL is cosmetic and validated separately by the SEO guard.
 */
export async function fetchProductByGlobalId(
  globalId: string,
  channelSlug: string = 'default-channel',
  shopId?: string,
): Promise<Product | null> {
  return fetchProductBySlug(globalId, channelSlug, shopId);
}

// ============================================================================
// INTERNAL API FETCH
// ============================================================================

async function fetchProductFromAPI(
  productSlug: string,
  channelSlug: string,
  cacheKey: string,
  shopId?: string,
): Promise<Product | null> {
  try {
    const result = await fetchWithRetry(async () => {
      // ?shop= = explicit tenant hint (Next-cache separation + API
      // resolution). Invisible to clients — server-render path only matters,
      // but harmless everywhere.
      const shopParam = shopId ? `&shop=${encodeURIComponent(shopId)}` : '';
      const url = `${API_BASE_URL}/api/products/${productSlug}?channel=${channelSlug}${shopParam}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error(`API response error: ${response.status}`);
      }

      const data = await response.json();

      // Map variants into the legacy structure ProductDetailClient expects
      const transformedVariants = (data.variants || []).map((v: any) => ({
        id: v.id,
        name: v.name,
        quantityAvailable: v.stock ?? 0,
        pricing: {
          price: {
            // The backend now returns real net/gross pairs (Saleor tax math);
            // fall back to the entered price for older payloads.
            gross: { amount: v.pricing?.price?.gross?.amount ?? v.price ?? 0 },
            net: { amount: v.pricing?.price?.net?.amount ?? v.price ?? 0 },
          },
          priceUndiscounted: {
            gross: { amount: v.pricing?.priceUndiscounted?.gross?.amount ?? v.priceUndiscounted ?? v.price ?? 0 },
            net: { amount: v.pricing?.priceUndiscounted?.net?.amount ?? v.priceUndiscounted ?? v.price ?? 0 },
          },
        },
        media: [],
        sku: v.sku || '',
        attributes: v.attributes || [],
        quantityLimitPerCustomer: v.quantityLimitPerCustomer ?? null,
      }));

      // The backend already resolves selling + compare-at prices into both tax
      // modes (originalPriceNet/originalPriceGross); the storefront never
      // scales prices itself. Fallbacks cover older API payloads.
      const stopNet = data.originalPriceNet ?? data.pricing?.priceRange?.stop?.net?.amount ?? data.originalPrice ?? 0;
      const stopGross = data.originalPriceGross ?? data.pricing?.priceRange?.stop?.gross?.amount ?? data.originalPrice ?? 0;

      // Build the product object with exactly the fields ProductDetailClient expects
      const product: Product = {
        id: data.id,
        globalId: data.globalId,
        name: data.name,
        slug: data.slug,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
        price: data.price ?? 0,
        currency: data.currency ?? null,
        image: data.media?.[0]?.url,
        description: data.description,
        descriptionRich: data.descriptionRich ?? null,
        rating: data.rating,
        reviewCount: data.reviewCount,
        externalReference: data.sku,
        originalPriceNet: data.originalPriceNet ?? 0,
        originalPriceGross: data.originalPriceGross ?? 0,
        category: data.category
          ? {
              id: data.category.id ?? undefined,
              name: data.category.name,
              slug: data.category.slug,
              parent: data.category.parent ?? null,
              root: data.category.root ?? null,
              path: data.category.path ?? undefined,
            }
          : undefined,
        pricing: {
          currency: data.pricing?.currency ?? undefined,
          displayGrossPrices: data.pricing?.displayGrossPrices ?? undefined,
          net: data.pricing?.net,
          gross: data.pricing?.gross,
          priceRange: {
            start: {
              net: { amount: data.pricing?.net?.amount ?? data.price ?? 0 },
              gross: { amount: data.pricing?.gross?.amount ?? data.price ?? 0 },
            },
            stop: { net: { amount: stopNet }, gross: { amount: stopGross } },
          },
        },
        tax: data.tax,
        isAvailable: data.isAvailable,
        isAvailableForPurchase: data.isAvailableForPurchase,
        publishedAt: data.publishedAt ?? null,
        availableForPurchaseAt: data.availableForPurchaseAt ?? null,
        visibleInListings: data.visibleInListings,
        quantityLimitPerCustomer: data.quantityLimitPerCustomer ?? null,
        media: data.media,
        variants: transformedVariants,
        attributes: data.attributes || [],
      };

      setCachedProduct(cacheKey, product);
      recordSuccess();

      return product;
    });

    return result;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';

    console.error(`[ProductAPI] Fetch error → ${message}`);

    recordFailure();

    const stale = getCachedProduct(cacheKey);

    if (stale) {
      logger.log('[Fallback] Serving stale cache');
      return stale;
    }

    return null;
  }
}

// ============================================================================
// PRODUCT LIST FETCHING
// ============================================================================

export async function fetchProducts(params?: {
  first?: number;
  after?: string;
  channel?: string;
  filter?: Record<string, unknown>;
}): Promise<Product[]> {
  const cacheKey = `products:${JSON.stringify(params)}`;

  if (!checkCircuitBreaker()) {
    const stale = getCachedProduct(cacheKey);
    if (stale) return [stale];
    return [];
  }

  if (pendingRequests.has(cacheKey)) {
    const result = await pendingRequests.get(cacheKey);
    return result ? [result] : [];
  }

  try {
    const result = await fetchWithRetry(async () => {
      // Backend listing is POST /api/products (body params) — there is no
      // GET / route. Query vars become the POST body (first/after/channel).
      const url = `${API_BASE_URL}/api/products`;

      logger.log(`[ProductAPI] Fetch list → ${url}`);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(params?.first ? { first: params.first } : {}),
          ...(params?.after ? { after: params.after } : {}),
          ...(params?.channel ? { channel: params.channel } : {}),
        }),
        next: {
          revalidate: 180,
          tags: ['products-list'],
        },
      });

      if (!response.ok) {
        throw new Error(`Product list fetch failed (${response.status})`);
      }

      const data = await response.json();

      recordSuccess();

      return data.data?.products || [];
    });

    return result;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';

    console.error(`[ProductAPI] List fetch error → ${message}`);

    recordFailure();

    return [];
  }
}

// ============================================================================
// CACHE UTILITIES
// ============================================================================

export function clearProductCache(): void {
  if (!IS_SERVER) {
    clientCache.clear();
    logger.log('[Cache] Product cache cleared');
  }
}

export function getCacheStats() {
  if (IS_SERVER) return null;

  return {
    size: clientCache.size,
    maxSize: CACHE_CONFIG.MAX_SIZE,
    entries: Array.from(clientCache.keys()),
  };
}

// ============================================================================
// CIRCUIT BREAKER MONITORING
// ============================================================================

export function getCircuitBreakerStatus() {
  return {
    state: circuitBreaker.state,
    failures: circuitBreaker.failures,
    lastFailureTime: circuitBreaker.lastFailureTime,
  };
}
