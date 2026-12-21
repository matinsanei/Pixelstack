// src/app/(main)/products/ProductListingClient.tsx

"use client";

import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useShop } from '@/core/providers/ShopContext';
import { Product, ActiveFilters, FilterItem, ArrayFilterType, SortValue, sortMap, FilterData } from '@/shared/types/filters';
import {
  buildPlpCacheKey,
  savePlpSnapshot,
  loadPlpSnapshot,
  touchPlpScroll,
  invalidatePlpSnapshot,
  type PlpSnapshot,
} from './productListStore';
import api from '@/services/api';
import { categoryHref } from '@/shared/utils/category-url';

import FilterSidebar from './components/FilterSidebar';
import ProductGrid from './components/ProductGrid';
import SortDropdown from './components/SortDropdown';
import FilterChips from './components/FilterChips';

import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';

// +++ IMPORTS FOR DYNAMIC PAGES +++
import DynamicPageClient from "@/modules/cms/renderer/DynamicPageClient";
import type { EnrichedCmsLayout } from "@/modules/artemis/types";

interface ProductListingClientProps {
  initialProducts: Product[];
  initialFilters: ActiveFilters;
  initialSort: SortValue;
  initialHasMore: boolean;
  initialSearchQuery?: string;
  initialViewMode: 'grid' | 'list';
  // +++ Prop for dynamic hero/top content from CMS +++
  heroLayout?: EnrichedCmsLayout;
  initialFilterData?: FilterData | null;
}

// ─── Back-navigation state is handled by productListStore.ts ─────────────────
// (module-level Map — cross-browser, no JSON overhead, free of Firefox timing bugs)
// touchPlpScroll is re-exported from the store and used in the scroll effect below.

/**
 * Single source of truth for the snapshot key. On the client the key is
 * derived from window.location, which is synchronously correct at commit time
 * on every browser — including Firefox popstate, where Next.js navigation
 * hooks can lag one frame behind. Next.js hook values are the SSR fallback
 * (no window on the server). Module-level so it is referentially stable and
 * safe to call from useCallback([]) closures.
 */
function getPlpKey(path: string, search: string): string {
  if (typeof window !== 'undefined') {
    return getLivePlpKey();
  }
  return buildPlpCacheKey(path, search);
}

/**
 * Live address-bar key for client-only contexts (event handlers, externally
 * memoized callbacks). Reads window.location directly so it never captures
 * stale closure values — safe inside useCallback([]).
 */
function getLivePlpKey(): string {
  return buildPlpCacheKey(window.location.pathname, window.location.search);
}

// Category id → name map, shared across mounts. The metadata endpoint is
// static per channel, so one request per tab is enough — without this every
// PLP mount (including back-navigation) fires a redundant POST.
let categoryMapCache: Map<string, string> | null = null;
let categoryMapPromise: Promise<Map<string, string>> | null = null;
function loadCategoryMap(): Promise<Map<string, string>> {
  if (categoryMapCache) return Promise.resolve(categoryMapCache);
  if (!categoryMapPromise) {
    categoryMapPromise = api.post("/api/filters/metadata", { currentFilters: {} })
      .then((res) => {
        const cats = res.data?.data?.categories || [];
        categoryMapCache = new Map(cats.map((c: any) => [c.id, c.name]));
        return categoryMapCache;
      })
      .catch(() => new Map<string, string>())
      .finally(() => {
        categoryMapPromise = null;
      });
  }
  return categoryMapPromise;
}

// Fun facts for loading state
const filterFacts = [
  "Intelligently filtering for the best results...",
  "Finding products that match your preferences!",
  "Sorting through thousands of options for you...",
  "Optimizing your shopping experience with every filter!",
  "Smart search, exceptional results!",
  "Data is dancing to find your dream product!"
];

const ProductListingClient: React.FC<ProductListingClientProps> = ({
  initialProducts,
  initialFilters,
  initialSort,
  initialHasMore,
  initialSearchQuery = '',
  initialViewMode = 'grid',
  heroLayout,
  initialFilterData,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // ── Snapshot key ─────────────────────────────────────────────────────────
  // Recomputed per render so writes always track the address bar — including
  // after history.pushState filter edits (which do not update useSearchParams).
  const cacheKey = getPlpKey(pathname, searchParams.toString());

  // ── Render-phase snapshot read (weak-phone priority) ──────────────────────
  // The snapshot is loaded during the FIRST RENDER — not in an effect — so the
  // first paint already contains the full restored list: one commit, one
  // paint, zero layout shift. This is safe: loadPlpSnapshot is a pure,
  // side-effect-free lookup (StrictMode double-render returns the same
  // snapshot), the useRef guard runs it exactly once per mount, and the key
  // comes from window.location (settled synchronously, Firefox-safe).
  const mountSnapRef = useRef<PlpSnapshot | null | undefined>(undefined);
  if (mountSnapRef.current === undefined) {
    mountSnapRef.current =
      typeof window === 'undefined' ? null : loadPlpSnapshot(cacheKey);
  }
  const mountSnap = mountSnapRef.current;
  const validSnap = mountSnap && mountSnap.products.length > 0 ? mountSnap : null;

  const initialCursor =
    initialProducts.length > 0
      ? ((initialProducts[initialProducts.length - 1] as any)?.cursor ?? null)
      : null;

  // Products / pagination state — initialized from the snapshot when this
  // mount is a back-navigation, otherwise from SSR props. Lazy initializers
  // run once, so a restored mount never renders the 20-item SSR stub.
  const [products, setProducts] = useState<Product[]>(validSnap?.products ?? initialProducts);
  const [filters, setFilters] = useState<ActiveFilters>(initialFilters);
  const [sort, setSort] = useState<SortValue>(initialSort);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const [page, setPage] = useState<number>(validSnap?.page ?? 1);
  const [hasMore, setHasMore] = useState<boolean>(validSnap?.hasMore ?? initialHasMore);
  const [_endCursor, setEndCursor] = useState<string | null>(validSnap?.endCursor ?? initialCursor);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(initialViewMode);
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(false);
  // Animation/content flag: true only while showing a restored snapshot. Any
  // fresh (non-append) fetch resets it — new filter results must behave like
  // a fresh list, not a restored one. Deliberately NOT reset on load-more.
  const [isRestored, setIsRestored] = useState<boolean>(validSnap !== null);
  const t = useTranslations('common');
  const locale = useLocale();
  const { locales: shopLocales } = useShop();
  const defaultLocale = shopLocales?.[0] || 'fa';
  const localePrefix = locale === defaultLocale ? '' : `/${locale}`;
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const [isClient, setIsClient] = useState(false);
  // Restored mounts skip the first-mount fetch (snapshot IS the data).
  const hasHydratedRef = useRef(validSnap !== null);
  const lastQueryKeyRef = useRef<string | null>(validSnap !== null ? cacheKey : null);
  const [categoryMap, setCategoryMap] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Frontend-only category name resolution (no backend change) — maps slug → real name.
  // Served from a tab-level cache: back-navigation mounts must not refetch.
  useEffect(() => {
    let cancelled = false;
    if (categoryMapCache) {
      setCategoryMap(categoryMapCache);
      return;
    }
    loadCategoryMap()
      .then((map) => {
        if (!cancelled && map.size > 0) setCategoryMap(map);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeRequestIdRef = useRef<number>(0);
  const isAppendingRef = useRef<boolean>(false);
  const pageRef = useRef<number>(validSnap?.page ?? 1);
  const endCursorRef = useRef<string | null>(validSnap?.endCursor ?? initialCursor);

  const scrollYRef = useRef<number>(validSnap?.scrollY ?? 0);
  // Latest-value mirrors for flush-on-unmount (setState in cleanup never runs).
  const productsRef = useRef<Product[]>(validSnap?.products ?? initialProducts);
  productsRef.current = products;
  const hasMoreRef = useRef<boolean>(validSnap?.hasMore ?? initialHasMore);
  hasMoreRef.current = hasMore;

  // ── useLayoutEffect: scroll restore only (Firefox-safe) ────────────────────
  // The snapshot itself was already applied during render (see above), so this
  // effect only positions the viewport — no setState, no second content render.
  // Runs pre-paint with scrollBehavior forced to 'auto': the page lands exactly
  // where the user was, with no smooth sweep from the top.
  //
  // SCROLL RESTORE SETTLE LOCK:
  //   Keeps scrollBehavior='auto' for up to 1s and re-asserts the position.
  //   Next's own popstate restoration or late image decoding can otherwise move
  //   scroll afterwards with a visible smooth animation. Any user wheel/touch
  //   cancels the lock immediately so we never fight the user.
  useLayoutEffect(() => {
    // Scroll restore (only when we had a cached position)
    const targetY = mountSnapRef.current?.scrollY || 0;
    if (targetY <= 10) return;

    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    let cancelled = false;
    let settleTimer = 0;
    const cleanup = () => {
      window.removeEventListener('wheel', cancelLock);
      window.removeEventListener('touchmove', cancelLock);
      window.clearTimeout(settleTimer);
      html.style.scrollBehavior = prevBehavior;
    };
    const cancelLock = () => { cancelled = true; cleanup(); };
    window.addEventListener('wheel', cancelLock, { passive: true });
    window.addEventListener('touchmove', cancelLock, { passive: true });
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, targetY);
    const startedAt = Date.now();
    const settle = () => {
      if (cancelled) return;
      if (Math.abs(window.scrollY - targetY) > 2) {
        html.style.scrollBehavior = 'auto';
        window.scrollTo(0, targetY);
      }
      if (Date.now() - startedAt < 1000) {
        settleTimer = window.setTimeout(settle, 100);
      } else {
        cleanup();
      }
    };
    settleTimer = window.setTimeout(settle, 100);
    return () => { cancelled = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Persist to module-level Map on products/page change ───────────────────
  // Skips the very first run: during a back-navigation mount the state was
  // just restored from cache, so there's nothing new to write yet.
  const persistSkipFirstRef = useRef(true);
  useEffect(() => {
    if (persistSkipFirstRef.current) {
      persistSkipFirstRef.current = false;
      return;
    }
    if (products.length === 0) return;
    savePlpSnapshot(cacheKey, {
      products,
      hasMore,
      endCursor: endCursorRef.current,
      page: pageRef.current,
      scrollY: scrollYRef.current || window.scrollY || 0,
    }, false); // async save
  }, [products, hasMore, page, cacheKey]);

  // ── Scroll tracking + flush on unmount / pagehide ─────────────────────────
  // touchPlpScroll is zero-copy (only updates scrollY in the existing Map entry).
  // flush(sync: true) is called on pagehide (F5).
  // flush(sync: false) is called on SPA unmount (clicking to PDP).
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        scrollYRef.current = window.scrollY;
        touchPlpScroll(cacheKey, window.scrollY);
      });
    };

    const flush = (sync: boolean) => {
      const prev = productsRef.current;
      if (prev.length === 0) return;
      savePlpSnapshot(cacheKey, {
        products: prev,
        hasMore: hasMoreRef.current,
        endCursor: endCursorRef.current,
        page: pageRef.current,
        scrollY: window.scrollY || scrollYRef.current || 0,
      }, sync); // sync save ONLY for pagehide/F5
    };

    const handlePageHide = () => flush(true);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handlePageHide);
    return () => {
      flush(false); // async flush on unmount prevents blocking the navigation UI thread!
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handlePageHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  useEffect(() => {
    if (isClient) {
      const savedWishlist = localStorage.getItem('wishlistItems');
      if (savedWishlist) {
        try {
          setWishlistItems(JSON.parse(savedWishlist));
        } catch (e) {
          console.error('Error parsing wishlist from localStorage:', e);
        }
      }
    }
  }, [isClient]);

  const fetchProducts = useCallback(
    async (newFilters: ActiveFilters, newSort: SortValue, newSearchQuery: string, newPage: number, append = false) => {
      const setLoading = append ? setIsLoadingMore : setIsFetching;
      setLoading(true);

      const requestId = ++activeRequestIdRef.current;
      if (append) isAppendingRef.current = true;
      pageRef.current = newPage;

      if (!append) {
        // Fresh result set (filter/sort/search/price/category change):
        // 1. The restored snapshot no longer applies — re-enable normal list
        //    behaviors (animations, etc.) for the incoming results.
        // 2. Track the new URL so a subsequent browser-back popstate to the
        //    previous URL is detected as a real change and refetches (otherwise
        //    the effect below would mistake it for a no-op and show stale results).
        // 3. Drop any snapshot under the new key so a mid-fetch navigate-away
        //    + back cannot resurrect pre-filter products (persist rewrites on
        //    success). Live key + refs only — safe inside useCallback([]).
        lastQueryKeyRef.current = getLivePlpKey();
        setIsRestored(false);
        invalidatePlpSnapshot(getLivePlpKey());
      }

      const filter: Record<string, unknown> = {};
      if (newFilters.priceRange?.min || newFilters.priceRange?.max)
        filter.price = { gte: newFilters.priceRange.min || undefined, lte: newFilters.priceRange.max || undefined };
      if (newFilters.categories?.length) filter.categories = newFilters.categories.map(item => item.id);
      // Fully dynamic attribute filters: { [attributeSlug]: [valueName, ...] }
      const attributeFilters: Record<string, string[]> = {};
      for (const [slug, items] of Object.entries(newFilters.attributes || {})) {
        if (items?.length) attributeFilters[slug] = items.map(item => item.id);
      }
      if (Object.keys(attributeFilters).length) filter.attributes = attributeFilters;
      if (newSearchQuery) filter.search = newSearchQuery;

      const sortMapping = sortMap[newSort] || sortMap.relevance;
      const sortBy = { field: sortMapping.field, direction: sortMapping.direction };
      const afterCursor = append ? endCursorRef.current : null;
      const body = { first: 20, after: afterCursor, sortBy, filter };

      try {
        const response = await api.post('/api/products', body);
        const data = response.data.data;

        if (!Array.isArray(data?.products)) {
          console.error('Invalid API response: products is not an array', data);
          throw new Error('Invalid API response structure');
        }

        if (requestId !== activeRequestIdRef.current) return;

        setProducts(prev => {
          const newProducts: Product[] = append ? [...prev, ...data.products] : data.products;
          const uniqueProducts = Array.from(
            new Map(newProducts.filter((p: Product) => p && p.id).map((p: Product) => [p.id, p])).values()
          ) as Product[];
          return uniqueProducts;
        });
        const hasNext = data.pageInfo?.hasNextPage ?? false;
        const newEndCursor = data.pageInfo?.endCursor ?? null;
        setHasMore(hasNext);
        setEndCursor(newEndCursor);
        endCursorRef.current = newEndCursor;
        setPage(newPage);
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoading(false);
        if (append) isAppendingRef.current = false;
      }
    },
    []
  );

  useEffect(() => {
    // Key of the actual URL — same normalized key the snapshot store and the
    // mount guards use (window.location-based, Firefox-safe). The effect also
    // re-runs when `categoryMap` resolves (names for IDs) — that must NOT
    // refetch page 1, otherwise it wipes the restored back-navigation list.
    const queryKey = getPlpKey(pathname, searchParams.toString());
    // Parse dynamic attribute filters from URL: ?attributes=<slug>:<valueName>
    const attributeFilters: Record<string, FilterItem[]> = {};
    for (const raw of searchParams.getAll('attributes')) {
      const separatorIndex = raw.indexOf(':');
      if (separatorIndex <= 0) continue;
      const slug = raw.slice(0, separatorIndex);
      const valueName = raw.slice(separatorIndex + 1);
      if (!attributeFilters[slug]) attributeFilters[slug] = [];
      if (!attributeFilters[slug].some((f) => f.id === valueName)) {
        attributeFilters[slug].push({ id: valueName, name: valueName });
      }
    }

    // Enterprise: path-based category (/category/{id}/{slug}) is truth — keep its tick.
    // On /category/* the query ?categories= is empty, so we must read the ID from pathname.
    const pathMatch = pathname.match(/\/category\/([^\/]+)/);
    const pathCategoryId = pathMatch ? decodeURIComponent(pathMatch[1]) : null;
    const queryCategories = searchParams.getAll('categories').map(id => ({ id, name: categoryMap.get(id) || id } as FilterItem));
    const pathCategory = pathCategoryId
      ? [{ id: pathCategoryId, name: categoryMap.get(pathCategoryId) || pathCategoryId } as FilterItem]
      : [];
    // Path category is authoritative on category pages; query categories on /products.
    const mergedCategories = pathCategoryId ? pathCategory : queryCategories;

    const newFilters: ActiveFilters = {
      priceRange: {
        min: searchParams.get('minPrice') ? parseInt(searchParams.get('minPrice')!, 10) : null,
        max: searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!, 10) : null,
      },
      categories: mergedCategories,
      attributes: Object.keys(attributeFilters).length ? attributeFilters : undefined,
    };
    const newSort = (searchParams.get('sort') as SortValue) || 'relevance';
    const newSearchQuery = searchParams.get('search') || '';
    const newViewMode = (searchParams.get('view') === 'list' ? 'list' : 'grid') as 'grid' | 'list';

    setFilters(newFilters);
    setSort(newSort);
    setSearchQuery(newSearchQuery);
    setViewMode(newViewMode);

    // Skip the first run — SSR already provided initialProducts
    // (or the session cache restored the full list during first render).
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      lastQueryKeyRef.current = queryKey;
      return;
    }
    // Same URL as before (e.g. category names just resolved) — update labels
    // only, no network fetch, no list reset, no scroll jump.
    if (lastQueryKeyRef.current === queryKey) return;
    lastQueryKeyRef.current = queryKey;
    fetchProducts(newFilters, newSort, newSearchQuery, 1);
  }, [searchParams, pathname, fetchProducts, categoryMap]);

  // Client-side filter — updates URL via history (no server re-render) and fetches via API.
  // This keeps the sidebar tick and product grid in place without a hard refresh.
  const pushUrl = useCallback((params: URLSearchParams, targetPath?: string) => {
    const base = targetPath || pathname;
    const qs = params.toString();
    const url = qs ? `${base}?${qs}` : base;
    window.history.pushState(null, '', url);
    // Notify Next.js router of URL change without triggering server fetch
    // (useSearchParams will update on next render via popstate, but we drive state ourselves)
  }, [pathname]);

  const updateQueryString = useCallback((key: string, value: string | string[] | null) => {
    if (key === 'categories' && pathname.includes('/category/')) {
      if (!value || (Array.isArray(value) && value.length === 0)) {
        const href = `${localePrefix}/products`;
        window.history.pushState(null, '', href);
        startTransition(() => {
          const cleared: ActiveFilters = { ...filters, categories: [] };
          setFilters(cleared);
          fetchProducts(cleared, sort, searchQuery, 1);
        });
        return;
      }
    }
    const params = new URLSearchParams(searchParams.toString());
    params.delete(key);
    if (value) {
      if (Array.isArray(value)) value.forEach(v => params.append(key, v));
      else params.set(key, value);
    }
    const newFilters: ActiveFilters = {
      ...filters,
      [key === 'categories' ? 'categories' : key === 'sort' ? 'sort' : key]: value as any,
    };
    // For generic keys, rebuild from params to keep shape consistent
    const attributeFilters: Record<string, FilterItem[]> = {};
    for (const raw of params.getAll('attributes')) {
      const i = raw.indexOf(':');
      if (i <= 0) continue;
      const slug = raw.slice(0, i);
      const val = raw.slice(i + 1);
      if (!attributeFilters[slug]) attributeFilters[slug] = [];
      attributeFilters[slug].push({ id: val, name: val });
    }
    const nextFilters: ActiveFilters = {
      priceRange: {
        min: params.get('minPrice') ? parseInt(params.get('minPrice')!, 10) : null,
        max: params.get('maxPrice') ? parseInt(params.get('maxPrice')!, 10) : null,
      },
      categories: params.getAll('categories').map(id => ({ id, name: categoryMap.get(id) || id } as FilterItem)),
      attributes: Object.keys(attributeFilters).length ? attributeFilters : undefined,
    };
    const newSort = (params.get('sort') as SortValue) || sort;
    const newSearch = params.get('search') || '';
    pushUrl(params);
    startTransition(() => {
      setFilters(nextFilters);
      setSort(newSort);
      setSearchQuery(newSearch);
      fetchProducts(nextFilters, newSort, newSearch, 1);
    });
  }, [searchParams, pathname, filters, sort, searchQuery, categoryMap, fetchProducts, pushUrl]);

  const handleFilterChange = useCallback((filterType: ArrayFilterType, newValues: FilterItem[]) => {
    updateQueryString(filterType, newValues.map(item => item.id.toString()));
  }, [updateQueryString]);

  const handleAttributesChange = useCallback((groupKey: string, newValues: FilterItem[]) => {
    const next = { ...(filters.attributes || {}), [groupKey]: newValues };
    const params = new URLSearchParams(searchParams.toString());
    params.delete('attributes');
    for (const [slug, items] of Object.entries(next)) {
      (items || []).forEach(item => params.append('attributes', `${slug}:${item.id}`));
    }
    const newFilters: ActiveFilters = { ...filters, attributes: Object.keys(next).length ? next : undefined };
    // Remove empty groups
    if (newValues.length === 0) {
      const cleaned: Record<string, FilterItem[]> = {};
      for (const [k, v] of Object.entries(next)) if (v.length) cleaned[k] = v;
      newFilters.attributes = Object.keys(cleaned).length ? cleaned : undefined;
    }
    pushUrl(params);
    startTransition(() => {
      setFilters(newFilters);
      fetchProducts(newFilters, sort, searchQuery, 1);
    });
  }, [searchParams, filters, sort, searchQuery, fetchProducts, pushUrl, pathname]);

  const handlePriceRangeChange = useCallback((priceRange: { min: number | null; max: number | null }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (priceRange.min != null) params.set('minPrice', priceRange.min.toString());
    else params.delete('minPrice');
    if (priceRange.max != null) params.set('maxPrice', priceRange.max.toString());
    else params.delete('maxPrice');
    const newFilters: ActiveFilters = { ...filters, priceRange };
    pushUrl(params);
    startTransition(() => {
      setFilters(newFilters);
      fetchProducts(newFilters, sort, searchQuery, 1);
    });
  }, [searchParams, pathname, filters, sort, searchQuery, fetchProducts, pushUrl]);

  const handleSortChange = useCallback((newSort: SortValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('sort', newSort);
    pushUrl(params);
    startTransition(() => {
      setSort(newSort);
      fetchProducts(filters, newSort, searchQuery, 1);
    });
  }, [searchParams, pathname, filters, searchQuery, fetchProducts, pushUrl]);
  const handleSearch = useCallback((query: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (query) params.set('search', query);
    else params.delete('search');
    pushUrl(params);
    startTransition(() => {
      setSearchQuery(query);
      fetchProducts(filters, sort, query, 1);
    });
  }, [searchParams, pathname, filters, sort, fetchProducts, pushUrl]);
  const handleClearFilters = useCallback(() => {
    const isCategoryPage = pathname.includes('/category/');
    const target = isCategoryPage ? `${localePrefix}/products` : pathname;
    window.history.pushState(null, '', target);
    startTransition(() => {
      const cleared: ActiveFilters = {};
      setFilters(cleared);
      setSearchQuery('');
      fetchProducts(cleared, 'relevance', '', 1);
    });
  }, [pathname, localePrefix, fetchProducts]);

  const handleCategoryNavigate = useCallback((item: FilterItem) => {
    const href = categoryHref(
      { id: String(item.id), name: item.name } as any,
      locale === defaultLocale ? undefined : locale,
    );
    if (!href) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('categories');
    // Price bounds belong to the previous category scope — drop them so the
    // new category starts with its own range instead of an empty result set.
    params.delete('minPrice');
    params.delete('maxPrice');
    const qs = params.toString();
    const url = qs ? `${href}?${qs}` : href;
    window.history.pushState(null, '', url);
    const next: ActiveFilters = { ...filters, categories: [item], priceRange: { min: null, max: null } };
    startTransition(() => {
      setFilters(next);
      fetchProducts(next, sort, searchQuery, 1);
    });
  }, [locale, defaultLocale, searchParams, filters, sort, searchQuery, fetchProducts]);

  const handleRemoveFilter = useCallback((filterType: keyof ActiveFilters, valueToRemove: string | number | null) => {
    if (filterType === 'priceRange') handlePriceRangeChange({ min: null, max: null });
    else if (filterType === 'attributes' && valueToRemove != null) {
      // valueToRemove is "<slug>:<valueName>"
      const raw = valueToRemove.toString();
      const separatorIndex = raw.indexOf(':');
      if (separatorIndex > 0) {
        const slug = raw.slice(0, separatorIndex);
        const valueName = raw.slice(separatorIndex + 1);
        const current = filters.attributes?.[slug] || [];
        const next = current.filter(item => item.id !== valueName);
        handleAttributesChange(slug, next);
      }
    } else if (valueToRemove != null) {
      const currentValues = searchParams.getAll(filterType);
      const newValues = currentValues.filter(id => id !== valueToRemove.toString());
      updateQueryString(filterType, newValues);
    }
  }, [searchParams, filters.attributes, handlePriceRangeChange, updateQueryString, handleAttributesChange]);

  const handleViewModeChange = useCallback((newViewMode: 'grid' | 'list') => {
    setViewMode(newViewMode);
    updateQueryString('view', newViewMode);
  }, [updateQueryString]);

  const handleAddToCart = useCallback((productId: string) => {
    const productToAdd = products.find(p => p.id === productId);
    if (!productToAdd) return;
    if (isClient) {
      const cartItems: (Product & { quantity: number })[] = JSON.parse(localStorage.getItem('cartItems') || '[]');
      const existingItem = cartItems.find(item => item.id === productToAdd.id);
      if (existingItem) existingItem.quantity += 1;
      else cartItems.push({ ...productToAdd, quantity: 1 });
      localStorage.setItem('cartItems', JSON.stringify(cartItems));
      window.dispatchEvent(new CustomEvent('cart-bump'));
    }
  }, [products, isClient]);

  const handleToggleWishlist = useCallback((productId: string) => {
    const newWishlist = wishlistItems.includes(productId)
      ? wishlistItems.filter(id => id !== productId)
      : [...wishlistItems, productId];
    setWishlistItems(newWishlist);
    if (isClient) localStorage.setItem('wishlistItems', JSON.stringify(newWishlist));
  }, [wishlistItems, isClient]);

  const handleLoadMore = useCallback(() => {
    if (!hasMore || isLoadingMore || isFetching) return;
    if (isAppendingRef.current) return;
    const nextPage = (pageRef.current || page) + 1;
    fetchProducts(filters, sort, searchQuery, nextPage, true);
  }, [hasMore, isLoadingMore, isFetching, filters, sort, searchQuery, page, fetchProducts]);

  const getActiveFiltersCount = useCallback(() => {
    let count = 0;
    if (filters.priceRange?.min || filters.priceRange?.max) count += 1;
    if (filters.categories?.length) count += filters.categories.length;
    for (const items of Object.values(filters.attributes || {})) {
      if (items?.length) count += items.length;
    }
    return count;
  }, [filters]);

  const currentFact = useMemo(() => filterFacts[Math.floor(Math.random() * filterFacts.length)], []);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-2 sm:px-4 py-6 relative mt-10">

      {/* ================================================================ */}
      {/* +++ DYNAMIC CMS BLOCKS (HERO, SEARCH, BANNERS, ETC.) +++         */}
      {/* ================================================================ */}
      {heroLayout && (
        <div className="relative z-40">
          <DynamicPageClient initialLayout={heroLayout} />
        </div>
      )}

      {/* Filter Chips */}
      <div className="relative z-10">
        <FilterChips
          activeFilters={filters}
          onRemoveFilter={handleRemoveFilter}
          onClearAll={handleClearFilters}
          categoryMap={categoryMap}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] lg:gap-6 items-start">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <FilterSidebar
            isOpen={isSidebarOpen}
            onClose={() => setSidebarOpen(false)}
            filters={filters}
            onFilterChange={handleFilterChange}
            onAttributesChange={handleAttributesChange}
            onClearFilters={handleClearFilters}
            onPriceRangeChange={handlePriceRangeChange}
            initialData={initialFilterData ?? null}
            onCategoryNavigate={handleCategoryNavigate}
          />
        </div>

        <div className="relative min-w-0">
          {/* Loading Overlay */}
          {isFetching && !products.length && (
            <div className="absolute inset-0 bg-black/40 dark:bg-black/60 light:bg-white/80 backdrop-blur-md flex flex-col items-center justify-center z-20 rounded-2xl animate-in fade-in duration-300">
              <div className="relative">
                <div className="absolute inset-0 bg-gray-500/20 blur-3xl rounded-full" />
                <Icon name="LoaderCircle" className="relative animate-spin text-[#5B7344] dark:text-[#8CA86E] mb-6" size={48} />
              </div>
              <p className="text-gray-100 dark:text-gray-100 light:text-gray-800 text-lg font-semibold text-center px-4 mb-1">{currentFact}</p>
              <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-500 font-medium tracking-wide uppercase">{t('applyingFilters')}</p>
            </div>
          )}

          {/* Toolbar — sticky so filters/sort stay reachable while scrolling */}
          <div className="sticky top-14 lg:top-16 z-30 flex items-center justify-between gap-1.5 sm:gap-3 mb-2 sm:mb-6 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md p-2 sm:p-3 rounded-xl border border-gray-100 dark:border-white/[0.04] shadow-sm max-w-full">

            {/* ========== SORT CHIPS ========== */}
            <SortDropdown currentSort={sort} onSortChange={handleSortChange} />

            {/* ========== FILTER BUTTON — mobile only ========== */}
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSidebarOpen(true)}
              iconName="Filter"
              iconPosition="right"
              className="lg:hidden font-bold px-3 sm:px-4 h-9 sm:h-10 flex-shrink-0 text-sm"
              aria-label={t('openFilters')}
            >
              <span>{t('filters')}</span>
              {getActiveFiltersCount() > 0 && (
                <span className="ml-2 bg-white text-zinc-900 dark:bg-white dark:text-white text-xs font-bold px-2 py-0.5 rounded-full shadow-sm">
                  {getActiveFiltersCount()}
                </span>
              )}
            </Button>

            {/* ========== VIEW TOGGLE — desktop only ========== */}
            <div className="hidden md:flex items-center gap-2 ml-6 from-purple-50/40 to-gray-50 dark:from-purple-500/[0.04] dark:to-white/[0.02] p-1 rounded-lg ring-1 ring-gray-200/50 dark:ring-white/[0.04]">
              <button
                onClick={() => handleViewModeChange('grid')}
                className={`p-2 sm:p-2.5 rounded-md transition-all duration-200 ${viewMode === 'grid'
                  ? ' from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600 text-white shadow-md shadow-sm dark:shadow-sm'
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/60 dark:hover:bg-white/[0.04]'
                  }`}
                title={t('gridView')}
              >
                <Icon name="Grid3X3" size={18} />
              </button>
              <button
                onClick={() => handleViewModeChange('list')}
                className={`p-2 sm:p-2.5 rounded-md transition-all duration-200 ${viewMode === 'list'
                  ? ' from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600 text-white shadow-md shadow-sm dark:shadow-sm'
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/60 dark:hover:bg-white/[0.04]'
                  }`}
                title={t('listView')}
              >
                <Icon name="List" size={18} />
              </button>
            </div>
          </div>

          {/* Product Grid / List — animations off on back-navigation restore:
              cards must appear instantly, exactly like Digikala (no fade/slide). */}
          <ProductGrid
            products={products}
            isLoading={isFetching}
            isLoadingMore={isLoadingMore}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            wishlistItems={wishlistItems}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
            viewMode={viewMode}
            disableAnimations={isRestored}
          />

          {/* Load More Indicator */}
          {isLoadingMore && (
            <div className="flex justify-center py-8">
              <div className="flex flex-col items-center gap-3 bg-gray-50 dark:bg-white/5 backdrop-blur-sm px-6 py-4 rounded-xl border border-gray-100 dark:border-white/[0.04]">
                <Icon name="LoaderCircle" className="animate-spin text-[#5B7344] dark:text-[#8CA86E]" size={28} />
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