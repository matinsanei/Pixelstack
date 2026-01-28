// ===========================================================================
// PRODUCT API SERVICE - Enterprise-Grade Product Fetching
// Optimized for 1M+ concurrent users with advanced caching & resilience
// ===========================================================================

import { Product } from '@/types/product';
import { logger } from '@/lib/logger';

// ===========================================================================
// BASE URL CONFIGURATION (Smart SSR/Client Detection)
// ===========================================================================

const IS_SERVER = typeof window === 'undefined';

// Determine the correct base URL based on environment
// 🔥 در محیط پروداکشن Docker: همیشه از نام سرویس استفاده کن نه localhost
const API_BASE = IS_SERVER
  ? (process.env.API_BASE_URL || 'http://custom-api:3000') // Server-side: اتصال مستقیم به سرویس داکر
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.ignitestack.cloud'); // Client-side: آدرس عمومی

// Clean up trailing slashes
const API_BASE_URL = API_BASE.replace(/\/$/, '');

logger.log(`🚀 [ProductService] Environment: ${IS_SERVER ? '🖥️ SERVER (SSR)' : '🌐 CLIENT (Browser)'} | BaseURL: ${API_BASE_URL}`);

// ===========================================================================
// ADVANCED CACHING CONFIGURATION
// ===========================================================================

// In-memory cache for client-side (Browser only)
const clientCache = new Map<string, { data: Product; timestamp: number; staleTime: number }>();

const CACHE_CONFIG = {
  // Cache TTL (Time To Live) - چقدر داده fresh باشه
  TTL: 5 * 60 * 1000, // 5 minutes
  
  // Stale time - چقدر می‌تونه stale data رو نشون بده تا fresh data بیاد
  STALE_TIME: 30 * 60 * 1000, // 30 minutes
  
  // Maximum cache size (prevent memory leaks)
  MAX_SIZE: 100,
};

// ===========================================================================
// REQUEST DEDUPLICATION (Prevent duplicate requests)
// ===========================================================================

const pendingRequests = new Map<string, Promise<Product | null>>();

// ===========================================================================
// CIRCUIT BREAKER PATTERN (Fault tolerance)
// ===========================================================================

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
  THRESHOLD: 5, // تعداد خطا قبل از باز شدن
  TIMEOUT: 60000, // زمان انتظار قبل از تلاش مجدد (1 min)
  RESET_TIMEOUT: 30000, // زمان ریست کردن خطاها (30 sec)
};

function checkCircuitBreaker(): boolean {
  const now = Date.now();
  
  // اگر circuit باز باشه، چک کن که زمانش گذشته یا نه
  if (circuitBreaker.state === 'OPEN') {
    if (now - circuitBreaker.lastFailureTime > CIRCUIT_BREAKER_CONFIG.TIMEOUT) {
      circuitBreaker.state = 'HALF_OPEN';
      logger.log('🟡 [CircuitBreaker] State changed to HALF_OPEN');
      return true;
    }
    console.error('🔴 [CircuitBreaker] Circuit is OPEN - rejecting request');
    return false;
  }
  
  return true;
}

function recordSuccess(): void {
  if (circuitBreaker.state === 'HALF_OPEN') {
    circuitBreaker.state = 'CLOSED';
    circuitBreaker.failures = 0;
    logger.log('✅ [CircuitBreaker] State changed to CLOSED');
  }
  
  // Reset failures after timeout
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
    console.error('🔴 [CircuitBreaker] State changed to OPEN after', circuitBreaker.failures, 'failures');
  }
}

// ===========================================================================
// RETRY LOGIC WITH EXPONENTIAL BACKOFF
// ===========================================================================

async function fetchWithRetry<T>(
  fetcher: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T> {
  try {
    return await fetcher();
  } catch (error) {
    if (retries <= 0) throw error;
    
    logger.log(`⚠️ [Retry] Retrying... (${retries} attempts left)`);
    await new Promise(resolve => setTimeout(resolve, delay));
    
    return fetchWithRetry(fetcher, retries - 1, delay * 2); // Exponential backoff
  }
}

// ===========================================================================
// CLIENT-SIDE CACHE MANAGEMENT
// ===========================================================================

function getCachedProduct(key: string): Product | null {
  if (IS_SERVER) return null; // Cache فقط در client
  
  const cached = clientCache.get(key);
  if (!cached) return null;
  
  const now = Date.now();
  const age = now - cached.timestamp;
  
  // اگر داده fresh باشه، بده
  if (age < CACHE_CONFIG.TTL) {
    logger.log('✅ [Cache] HIT (Fresh):', key);
    return cached.data;
  }
  
  // اگر داده stale باشه ولی هنوز قابل استفاده
  if (age < cached.staleTime) {
    logger.log('🟡 [Cache] HIT (Stale):', key);
    return cached.data;
  }
  
  // داده expired شده
  logger.log('❌ [Cache] MISS (Expired):', key);
  clientCache.delete(key);
  return null;
}

function setCachedProduct(key: string, data: Product): void {
  if (IS_SERVER) return; // Cache فقط در client
  
  // اگر cache پر شد، قدیمی‌ترین رو پاک کن
  if (clientCache.size >= CACHE_CONFIG.MAX_SIZE) {
    const firstKey = clientCache.keys().next().value;
    if (firstKey) {
      clientCache.delete(firstKey);
    }
  }
  
  clientCache.set(key, {
    data,
    timestamp: Date.now(),
    staleTime: CACHE_CONFIG.STALE_TIME,
  });
  
  logger.log('💾 [Cache] SET:', key);
}


// ===========================================================================
// PRODUCT FETCHING FUNCTIONS (Enterprise-Grade)
// ===========================================================================

/**
 * Fetch a single product by slug with advanced caching & resilience
 * @param productSlug - The product slug
 * @param channelSlug - The channel slug (default: 'default-channel')
 * @returns Product data or null if not found
 */
export async function fetchProductBySlug(
  productSlug: string,
  channelSlug: string = 'default-channel'
): Promise<Product | null> {
  const cacheKey = `product:${productSlug}:${channelSlug}`;
  
  // 1️⃣ چک کردن Circuit Breaker
  if (!checkCircuitBreaker()) {
    // اگر circuit باز باشه، سعی کن از cache قدیمی استفاده کنی
    const staleData = getCachedProduct(cacheKey);
    if (staleData) {
      logger.log('🟡 [CircuitBreaker] Serving stale data due to open circuit');
      return staleData;
    }
    throw new Error('Service temporarily unavailable');
  }
  
  // 2️⃣ چک کردن Cache (client-side فقط)
  const cached = getCachedProduct(cacheKey);
  if (cached) {
    // Background revalidation برای stale data
    const now = Date.now();
    const cacheEntry = clientCache.get(cacheKey);
    if (cacheEntry && now - cacheEntry.timestamp > CACHE_CONFIG.TTL) {
      logger.log('🔄 [Cache] Background revalidation started');
      // Fire and forget - don't await
      fetchProductFromAPI(productSlug, channelSlug, cacheKey).catch(console.error);
    }
    return cached;
  }
  
  // 3️⃣ Request Deduplication - جلوگیری از request های تکراری
  if (pendingRequests.has(cacheKey)) {
    logger.log('⏳ [Dedup] Waiting for pending request:', cacheKey);
    return pendingRequests.get(cacheKey)!;
  }
  
  // 4️⃣ ایجاد Request جدید
  const requestPromise = fetchProductFromAPI(productSlug, channelSlug, cacheKey);
  pendingRequests.set(cacheKey, requestPromise);
  
  try {
    const result = await requestPromise;
    return result;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}

/**
 * Internal function: Fetch product from API with retry logic
 */
async function fetchProductFromAPI(
  productSlug: string,
  channelSlug: string,
  cacheKey: string
): Promise<Product | null> {
  try {
    const result = await fetchWithRetry(async () => {
      const url = `${API_BASE_URL}/api/products/${productSlug}?channel=${channelSlug}`;
      
      logger.log('🌐 Fetching from API:', url);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        // ✅ استفاده از Next.js caching strategy
        next: { 
          revalidate: 300, // 5 minutes - ISR
          tags: [`product:${productSlug}`] // برای on-demand revalidation
        },
      });

      if (!response.ok) {
        if (response.status === 404) {
          console.warn(`⚠️ [API] Product not found: ${productSlug}`);
          return null;
        }
        throw new Error(`API Error: ${response.status}`);
      }

      const data = await response.json();
      
      logger.log('✅ [API] Product fetched:', data.name);

      // Transform API response to Product interface
      const product: Product = {
        id: data.id,
        name: data.name,
        slug: data.slug,
        price: data.pricing?.priceRange?.start?.gross?.amount || 0,
        image: data.media?.[0]?.url,
        description: data.description,
        seoDescription: data.seoDescription,
        rating: data.rating,
        reviewCount: data.reviewCount,
        externalReference: data.externalReference,
        category: data.category 
          ? { name: data.category.name, slug: data.category.slug } 
          : undefined,
        pricing: data.pricing,
        isAvailable: data.isAvailable,
        media: data.media,
        variants: data.variants,
      };

      // ذخیره در cache
      setCachedProduct(cacheKey, product);
      
      // ثبت موفقیت در Circuit Breaker
      recordSuccess();
      
      return product;
    }, 3, 1000); // 3 retries با 1 second delay

    return result;
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('❌ [API] Error fetching product:', errorMessage);
    
    // ثبت خطا در Circuit Breaker
    recordFailure();
    
    // سعی کن از stale cache استفاده کنی
    const staleData = getCachedProduct(cacheKey);
    if (staleData) {
      logger.log('🟡 [Fallback] Serving stale cache after error');
      return staleData;
    }
    
    return null;
  }
}


/**
 * Fetch a list of products with optional filters (Enterprise-Grade)
 * @param params - Query parameters (filters, pagination, etc.)
 * @returns Array of products
 */
export async function fetchProducts(params?: {
  first?: number;
  after?: string;
  channel?: string;
  filter?: Record<string, unknown>;
}): Promise<Product[]> {
  const cacheKey = `products:${JSON.stringify(params)}`;
  
  // چک Circuit Breaker
  if (!checkCircuitBreaker()) {
    const staleData = getCachedProduct(cacheKey);
    if (staleData) {
      return [staleData]; // Return as array
    }
    return [];
  }
  
  // Request Deduplication
  if (pendingRequests.has(cacheKey)) {
    const result = await pendingRequests.get(cacheKey);
    return result ? [result] : [];
  }
  
  try {
    const result = await fetchWithRetry(async () => {
      const queryParams = new URLSearchParams();
      
      if (params?.first) queryParams.set('first', params.first.toString());
      if (params?.after) queryParams.set('after', params.after);
      if (params?.channel) queryParams.set('channel', params.channel);
      
      const url = `${API_BASE_URL}/api/products?${queryParams.toString()}`;
      
      logger.log('🌐 [Products] Fetching list from:', url);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        next: { 
          revalidate: 180, // 3 minutes
          tags: ['products-list']
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch products: ${response.status}`);
      }

      const data = await response.json();
      recordSuccess();
      
      return data.data?.products || [];
    }, 3, 1000);

    return result;
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('❌ [Products] Error:', errorMessage);
    recordFailure();
    return [];
  }
}

// ===========================================================================
// UTILITY FUNCTIONS
// ===========================================================================

/**
 * Clear cache manually (useful for testing or admin actions)
 */
export function clearProductCache(): void {
  if (!IS_SERVER) {
    clientCache.clear();
    logger.log('🧹 [Cache] Cleared all product cache');
  }
}

/**
 * Get cache statistics (for monitoring)
 */
export function getCacheStats() {
  if (IS_SERVER) return null;
  
  return {
    size: clientCache.size,
    maxSize: CACHE_CONFIG.MAX_SIZE,
    entries: Array.from(clientCache.keys()),
  };
}

/**
 * Get circuit breaker status (for monitoring)
 */
export function getCircuitBreakerStatus() {
  return {
    state: circuitBreaker.state,
    failures: circuitBreaker.failures,
    lastFailureTime: circuitBreaker.lastFailureTime,
  };
}
