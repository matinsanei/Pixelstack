// src/app/(main)/products/ProductListingClient.tsx
// =============================================================================
// PixelStack Enterprise — Product Listing Client
// =============================================================================
// Key architectural decisions:
//
//  1. MODULE-LEVEL STORE (productListStore.ts)
//     Products, cursor, page, hasMore, and scroll position live in a singleton
//     Map that is NOT tied to React component lifecycle.  The component reads
//     from this store on mount and writes to it before unmounting.  This means
//     back-navigation from a PDP restores the exact list immediately — zero
//     refetches, zero re-animations, zero scroll jump.
//
//  2. SINGLE EFFECT FOR URL CHANGES → FETCH
//     A single useEffect watches searchParams.  On the *first* run (hydration)
//     it checks the store: if there is a fresh snapshot it restores state
//     instantly (no fetch).  Only on genuine filter/sort changes does it refetch.
//     This eliminates the "storm of requests" (categoryMap dependency triggering
//     multiple fetches, etc.).
//
//  3. SCROLL-RESTORATION WITHOUT ANIMATION
//     After restoring state from cache, scrollTo is called with `behavior: 'auto'`
//     inside a double-rAF to ensure the DOM has settled.  AnimateOnView receives
//     an `isRestored` flag so cached products skip the fade-in animation.
//
//  4. SMOOTH SCROLL IS BYPASSED LOCALLY
//     Before programmatic scroll, we temporarily set `document.documentElement.style.
//     scrollBehavior = 'auto'` and restore it afterwards so the global
//     `scroll-behavior: smooth` in globals.css never causes a sweep from top.
// =============================================================================

"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useLayoutEffect,
} from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Product,
  ActiveFilters,
  FilterItem,
  ArrayFilterType,
  SortValue,
} from '@/shared/types/filters';
import api from '@/services/api';

import FilterSidebar from './components/FilterSidebar';
import ProductGrid from './components/ProductGrid';
import SortDropdown from './components/SortDropdown';
import FilterChips from './components/FilterChips';
import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import type { EnrichedCmsLayout } from "@/modules/artemis/types";

import {
  buildCacheKey,
  saveSnapshot,
  loadSnapshot,
} from './productListStore';

// ─── Props ────────────────────────────────────────────────────────────────────

interface ProductListingClientProps {
  initialProducts: Product[];
  initialFilters: ActiveFilters;
  initialSort: SortValue;
  initialHasMore: boolean;
  initialSearchQuery?: string;
  initialViewMode: 'grid' | 'list';
  heroLayout?: EnrichedCmsLayout;
}

// ─── Loading facts ────────────────────────────────────────────────────────────

const filterFacts = [
  "Intelligently filtering for the best results...",
  "Finding products that match your preferences!",
  "Sorting through thousands of options for you...",
  "Optimizing your shopping experience with every filter!",
  "Smart search, exceptional results!",
  "Data is dancing to find your dream product!",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Parse ActiveFilters from URLSearchParams.
 * Uses display names from query so chips render immediately without
 * waiting for metadata fetches.
 */
function parseFiltersFromSearchParams(sp: URLSearchParams): ActiveFilters {
  return {
    priceRange: {
      min: sp.get('minPrice') ? parseInt(sp.get('minPrice')!, 10) : null,
      max: sp.get('maxPrice') ? parseInt(sp.get('maxPrice')!, 10) : null,
    },
    categories: sp.getAll('categories').map((id) => ({ id, name: `Category ${id}` } as FilterItem)),
    brands: sp.getAll('brands').map((id) => ({ id, name: `Brand ${id}` } as FilterItem)),
    materials: sp.getAll('materials').map((id) => ({ id, name: `Material ${id}` } as FilterItem)),
    features: sp.getAll('features').map((id) => ({ id, name: `Feature ${id}` } as FilterItem)),
  };
}

/**
 * Scroll instantly to `y` without triggering the global smooth-scroll CSS.
 * We temporarily override the html element's scroll-behavior so the browser
 * jumps immediately, then restore it on the next animation frame.
 */
function instantScrollTo(y: number): void {
  const html = document.documentElement;
  const prev = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo({ top: y, behavior: 'auto' });
  // Restore on next frame so any subsequent user-initiated scroll is still smooth
  requestAnimationFrame(() => {
    html.style.scrollBehavior = prev;
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

const ProductListingClient: React.FC<ProductListingClientProps> = ({
  initialProducts,
  initialFilters,
  initialSort,
  initialHasMore,
  initialSearchQuery = '',
  initialViewMode = 'grid',
  heroLayout,
}) => {
  const t = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // ── Derive current filter/sort state from searchParams ──────────────────
  // We derive directly from searchParams so there is a single source of truth.
  const currentFilters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );
  const currentSort = useMemo(
    () => ((searchParams.get('sort') as SortValue) || 'newest'),
    [searchParams]
  );
  const currentSearchQuery = useMemo(
    () => searchParams.get('search') || '',
    [searchParams]
  );
  const currentViewMode = useMemo(
    () => (searchParams.get('view') === 'list' ? 'list' : 'grid') as 'grid' | 'list',
    [searchParams]
  );

  // ── Build current cache key ──────────────────────────────────────────────
  const cacheKey = useMemo(
    () => buildCacheKey(currentFilters, currentSort, currentSearchQuery),
    [currentFilters, currentSort, currentSearchQuery]
  );

  // ── Core list state ──────────────────────────────────────────────────────
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  /**
   * `isRestored` is true when the current product list was hydrated from
   * the module-level store (back-navigation).  ProductGrid + AnimateOnView
   * use this to skip opacity animations.
   */
  const [isRestored, setIsRestored] = useState<boolean>(false);

  // ── Refs that don't trigger re-renders ───────────────────────────────────
  const endCursorRef = useRef<string | null>(null);
  const pageRef = useRef<number>(1);
  const activeRequestIdRef = useRef<number>(0);
  const isAppendingRef = useRef<boolean>(false);
  /**
   * True after the very first search-params effect has run.
   * Prevents the initial SSR data from being overwritten by the
   * effect that fires on first mount.
   */
  const hasHydratedRef = useRef<boolean>(false);
  /**
   * The cache key that was active when the last fetch started.
   * Used to detect genuine filter changes vs. re-mounts.
   */
  const lastFetchedKeyRef = useRef<string | null>(null);

  // ── Sidebar / wishlist UI state ──────────────────────────────────────────
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const [isClient, setIsClient] = useState(false);

  // ─── On mount: check store for back-navigation snapshot ─────────────────
  //
  // useLayoutEffect fires before the browser paints, so injecting the cached
  // product list happens synchronously — no flash of empty grid.
  useLayoutEffect(() => {
    setIsClient(true);

    const snap = loadSnapshot(cacheKey);
    if (snap) {
      // Back-navigation: restore everything from cache
      setProducts(snap.products);
      setHasMore(snap.hasMore);
      endCursorRef.current = snap.endCursor;
      pageRef.current = snap.page;
      setIsRestored(true);
      hasHydratedRef.current = true; // skip the initial fetch effect
      lastFetchedKeyRef.current = cacheKey;

      // Restore scroll position after DOM has settled
      const targetY = snap.scrollY;
      if (targetY > 0) {
        // Double rAF: first ensures layout, second ensures paint
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            instantScrollTo(targetY);
          });
        });
      }
    } else {
      // Fresh page load: SSR data is already in state via useState initializers
      lastFetchedKeyRef.current = cacheKey;
    }

    // Wishlist from localStorage
    const savedWishlist = localStorage.getItem('wishlistItems');
    if (savedWishlist) {
      try {
        setWishlistItems(JSON.parse(savedWishlist));
      } catch { /* ignore */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally empty — runs only once on mount

  // ─── Save snapshot to store before unmount ───────────────────────────────
  //
  // We use a ref to always capture the latest values without stale closures.
  const latestProductsRef = useRef(products);
  const latestHasMoreRef = useRef(hasMore);
  useEffect(() => { latestProductsRef.current = products; }, [products]);
  useEffect(() => { latestHasMoreRef.current = hasMore; }, [hasMore]);

  useEffect(() => {
    return () => {
      // On unmount (navigating to PDP), save the full list + scroll position
      saveSnapshot(cacheKey, {
        products: latestProductsRef.current,
        endCursor: endCursorRef.current,
        page: pageRef.current,
        hasMore: latestHasMoreRef.current,
        scrollY: window.scrollY,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]); // re-registers whenever the filter set changes

  // ─── Core fetch function ─────────────────────────────────────────────────

  const fetchProducts = useCallback(
    async (
      fetchFilters: ActiveFilters,
      fetchSort: SortValue,
      fetchSearchQuery: string,
      fetchPage: number,
      append = false
    ) => {
      const setLoading = append ? setIsLoadingMore : setIsFetching;
      setLoading(true);

      const requestId = ++activeRequestIdRef.current;
      if (append) isAppendingRef.current = true;
      pageRef.current = fetchPage;

      const filter: Record<string, unknown> = {};
      if (fetchFilters.priceRange?.min || fetchFilters.priceRange?.max)
        filter.price = {
          gte: fetchFilters.priceRange?.min || undefined,
          lte: fetchFilters.priceRange?.max || undefined,
        };
      if (fetchFilters.categories?.length)
        filter.categories = fetchFilters.categories.map((item) => item.id);
      if (fetchFilters.brands?.length)
        filter.brands = fetchFilters.brands.map((item) => item.id);
      if (fetchFilters.materials?.length)
        filter.materials = fetchFilters.materials.map((item) => item.id);
      if (fetchFilters.features?.length)
        filter.features = fetchFilters.features.map((item) => item.id);
      if (fetchSearchQuery) filter.search = fetchSearchQuery;

      const sortBy = {
        field: fetchSort === 'newest' ? 'CREATED_AT' : fetchSort || 'CREATED_AT',
        direction: 'DESC',
      };
      const afterCursor = append ? endCursorRef.current : null;
      const body = { first: 20, after: afterCursor, sortBy, filter };

      try {
        const response = await api.post('/api/products', body);
        const data = response.data.data;

        if (!Array.isArray(data?.products)) {
          throw new Error('Invalid API response structure');
        }
        // Bail if a newer request has been triggered
        if (requestId !== activeRequestIdRef.current) return;

        setProducts((prev) => {
          const newProducts: Product[] = append
            ? [...prev, ...data.products]
            : data.products;
          return Array.from(
            new Map(
              newProducts.filter((p: Product) => p?.id).map((p: Product) => [p.id, p])
            ).values()
          ) as Product[];
        });

        const hasNext = data.pageInfo?.hasNextPage ?? false;
        const newEndCursor = data.pageInfo?.endCursor ?? null;
        setHasMore(hasNext);
        endCursorRef.current = newEndCursor;
        setIsRestored(false); // fresh data → animations are welcome again
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoading(false);
        if (append) isAppendingRef.current = false;
      }
    },
    []
  );

  // ─── React to URL / filter changes ──────────────────────────────────────
  //
  // This effect is the ONLY place that triggers a fresh page-1 fetch.
  // It guards against three false-positive triggers:
  //   a) Initial mount when SSR data is sufficient.
  //   b) Back-navigation when cached data was restored (hasHydratedRef).
  //   c) Re-renders when the key hasn't actually changed.
  useEffect(() => {
    if (!hasHydratedRef.current) {
      // First run — SSR already provided initialProducts, skip fetch.
      hasHydratedRef.current = true;
      return;
    }

    // Have we already fetched for this exact key?
    if (lastFetchedKeyRef.current === cacheKey) {
      // Same filter set — could be back-navigation restored from cache.
      // Don't refetch.
      return;
    }

    // Genuine filter/sort change — fetch fresh data
    lastFetchedKeyRef.current = cacheKey;
    setIsRestored(false);
    endCursorRef.current = null;
    pageRef.current = 1;
    fetchProducts(currentFilters, currentSort, currentSearchQuery, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]); // Only the stable cache-key string, not the full objects

  // ─── URL helpers ─────────────────────────────────────────────────────────

  const updateQueryString = useCallback(
    (key: string, value: string | string[] | null) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete(key);
      if (value) {
        if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
        else params.set(key, value);
      }
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [searchParams, pathname, router]
  );

  const handleFilterChange = useCallback(
    (filterType: ArrayFilterType, newValues: FilterItem[]) => {
      updateQueryString(filterType, newValues.map((item) => item.id.toString()));
    },
    [updateQueryString]
  );

  const handlePriceRangeChange = useCallback(
    (priceRange: { min: number | null; max: number | null }) => {
      const params = new URLSearchParams(searchParams.toString());
      if (priceRange.min != null) params.set('minPrice', priceRange.min.toString());
      else params.delete('minPrice');
      if (priceRange.max != null) params.set('maxPrice', priceRange.max.toString());
      else params.delete('maxPrice');
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [searchParams, pathname, router]
  );

  const handleSortChange = useCallback(
    (newSort: SortValue) => updateQueryString('sort', newSort),
    [updateQueryString]
  );
  const handleSearch = useCallback(
    (query: string) => updateQueryString('search', query),
    [updateQueryString]
  );
  const handleClearFilters = useCallback(
    () => router.push(pathname, { scroll: false }),
    [pathname, router]
  );

  const handleRemoveFilter = useCallback(
    (filterType: keyof ActiveFilters, valueToRemove: string | number | null) => {
      if (filterType === 'priceRange') handlePriceRangeChange({ min: null, max: null });
      else if (valueToRemove != null) {
        const currentValues = searchParams.getAll(filterType);
        const newValues = currentValues.filter((id) => id !== valueToRemove.toString());
        updateQueryString(filterType, newValues);
      }
    },
    [searchParams, handlePriceRangeChange, updateQueryString]
  );

  const handleViewModeChange = useCallback(
    (newViewMode: 'grid' | 'list') => updateQueryString('view', newViewMode),
    [updateQueryString]
  );

  // ─── Cart / Wishlist ─────────────────────────────────────────────────────

  const handleAddToCart = useCallback(
    (productId: string) => {
      if (!isClient) return;
      const productToAdd = products.find((p) => p.id === productId);
      if (!productToAdd) return;
      const cartItems: (Product & { quantity: number })[] = JSON.parse(
        localStorage.getItem('cartItems') || '[]'
      );
      const existingItem = cartItems.find((item) => item.id === productToAdd.id);
      if (existingItem) existingItem.quantity += 1;
      else cartItems.push({ ...productToAdd, quantity: 1 });
      localStorage.setItem('cartItems', JSON.stringify(cartItems));
      window.dispatchEvent(new CustomEvent('cart-bump'));
    },
    [products, isClient]
  );

  const handleToggleWishlist = useCallback(
    (productId: string) => {
      const newWishlist = wishlistItems.includes(productId)
        ? wishlistItems.filter((id) => id !== productId)
        : [...wishlistItems, productId];
      setWishlistItems(newWishlist);
      if (isClient) localStorage.setItem('wishlistItems', JSON.stringify(newWishlist));
    },
    [wishlistItems, isClient]
  );

  // ─── Infinite scroll ─────────────────────────────────────────────────────

  const handleLoadMore = useCallback(() => {
    if (!hasMore || isLoadingMore || isFetching || isAppendingRef.current) return;
    const nextPage = pageRef.current + 1;
    fetchProducts(currentFilters, currentSort, currentSearchQuery, nextPage, true);
  }, [hasMore, isLoadingMore, isFetching, currentFilters, currentSort, currentSearchQuery, fetchProducts]);

  // ─── Active filter count ─────────────────────────────────────────────────

  const getActiveFiltersCount = useCallback(() => {
    let count = 0;
    if (currentFilters.priceRange?.min || currentFilters.priceRange?.max) count += 1;
    (['categories', 'materials', 'brands', 'features'] as ArrayFilterType[]).forEach(
      (key) => { count += currentFilters[key]?.length ?? 0; }
    );
    return count;
  }, [currentFilters]);

  const currentFact = useMemo(
    () => filterFacts[Math.floor(Math.random() * filterFacts.length)],
    []
  );

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 py-6 relative mt-10">
      {heroLayout && <DynamicPageClient initialLayout={heroLayout} />}

      <div>
        <FilterChips
          activeFilters={currentFilters}
          onRemoveFilter={handleRemoveFilter}
          onClearAll={handleClearFilters}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[288px_1fr] lg:gap-6 items-start">
        <FilterSidebar
          isOpen={isSidebarOpen}
          onClose={() => setSidebarOpen(false)}
          filters={currentFilters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onPriceRangeChange={handlePriceRangeChange}
        />

        <div className="relative min-w-0">
          {/* Loading Overlay — only when fetching with empty list */}
          {isFetching && !products.length && (
            <div className="absolute inset-0 bg-black/40 dark:bg-black/60 light:bg-white/80 backdrop-blur-md flex flex-col items-center justify-center z-20 rounded-2xl animate-in fade-in duration-300">
              <div className="relative">
                <div className="absolute inset-0 bg-gray-500/20 blur-3xl rounded-full" />
                <Icon name="LoaderCircle" className="relative animate-spin text-gray-300 mb-6" size={48} />
              </div>
              <p className="text-gray-100 dark:text-gray-100 light:text-gray-800 text-lg font-semibold text-center px-4 mb-1">{currentFact}</p>
              <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-500 font-medium tracking-wide uppercase">{t('applyingFilters')}</p>
            </div>
          )}

          {/* Toolbar */}
          <div className="relative z-30 flex items-center justify-between gap-1.5 sm:gap-3 mb-4 sm:mb-6 bg-white dark:bg-[#16161a] p-2 sm:p-3 rounded-xl border border-gray-100 dark:border-white/[0.04] shadow-sm max-w-full">

            {/* LEFT */}
            <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0 min-w-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                iconName="Filter"
                iconPosition="right"
                className="lg:hidden font-semibold border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 px-2 sm:px-3.5 h-8 sm:h-9 flex-shrink-0"
                aria-label={t('openFilters')}
              >
                <span className="hidden sm:inline">{t('filters')}</span>
                {getActiveFiltersCount() > 0 && (
                  <span className="ml-1 sm:ml-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded-full">
                    {getActiveFiltersCount()}
                  </span>
                )}
              </Button>

              <div className="text-[11px] sm:text-sm font-medium text-gray-400 dark:text-gray-500 whitespace-nowrap flex-shrink-0">
                {isFetching && !products.length ? (
                  <span className="flex items-center gap-1">
                    <Icon name="LoaderCircle" className="animate-spin" size={12} />
                    <span className="sm:hidden">...</span>
                    <span className="hidden sm:inline">{t('loading')}</span>
                  </span>
                ) : (
                  <span className="flex items-baseline gap-1">
                    <span className="text-gray-900 dark:text-white text-sm sm:text-base font-bold leading-none">
                      {new Intl.NumberFormat('en-US').format(products.length)}
                    </span>
                    <span className="text-[10px] sm:text-sm whitespace-nowrap leading-none">
                      <span className="hidden sm:inline">products found</span>
                      <span className="sm:hidden">items</span>
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* RIGHT */}
            <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
              <SortDropdown currentSort={currentSort} onSortChange={handleSortChange} />

              <div className="hidden md:flex items-center gap-0.5 bg-gray-100 dark:bg-white/5 p-1 rounded-lg">
                <button
                  onClick={() => handleViewModeChange('grid')}
                  className={`p-1.5 sm:p-2 rounded-md transition-all duration-200 ${currentViewMode === 'grid'
                      ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                    }`}
                  title={t('gridView')}
                >
                  <Icon name="Grid3X3" size={16} />
                </button>
                <button
                  onClick={() => handleViewModeChange('list')}
                  className={`p-1.5 sm:p-2 rounded-md transition-all duration-200 ${currentViewMode === 'list'
                      ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                    }`}
                  title={t('listView')}
                >
                  <Icon name="List" size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <ProductGrid
            products={products}
            isLoading={isFetching}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            wishlistItems={wishlistItems}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
            viewMode={currentViewMode}
            isRestored={isRestored}
          />

          {/* Load More Indicator */}
          {isLoadingMore && (
            <div className="flex justify-center py-8">
              <div className="flex flex-col items-center gap-3 bg-gray-50 dark:bg-white/5 backdrop-blur-sm px-6 py-4 rounded-xl border border-gray-100 dark:border-white/[0.04]">
                <Icon name="LoaderCircle" className="animate-spin text-gray-400 dark:text-gray-500" size={28} />
                <p className="text-xs font-medium text-gray-400 dark:text-gray-500 tracking-wide uppercase">{t('loadMore')}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProductListingClient);