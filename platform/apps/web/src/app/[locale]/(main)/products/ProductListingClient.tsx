// src/app/(main)/products/ProductListingClient.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, useTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Product, ActiveFilters, FilterItem, ArrayFilterType, SortValue, sortMap, FilterData } from '@/shared/types/filters';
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
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [filters, setFilters] = useState<ActiveFilters>(initialFilters);
  const [sort, setSort] = useState<SortValue>(initialSort);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [_endCursor, setEndCursor] = useState<string | null>(null);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(initialViewMode);
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const t = useTranslations('common');
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const [isClient, setIsClient] = useState(false);
  const hasHydratedRef = useRef(false);
  const [categoryMap, setCategoryMap] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Frontend-only category name resolution (no backend change) — maps slug → real name
  useEffect(() => {
    let cancelled = false;
    api.post("/api/filters/metadata", { currentFilters: {} })
      .then((res) => {
        if (cancelled) return;
        const cats = res.data?.data?.categories || [];
        setCategoryMap(new Map(cats.map((c: any) => [c.id, c.name])));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const activeRequestIdRef = useRef<number>(0);
  const isAppendingRef = useRef<boolean>(false);
  const pageRef = useRef<number>(1);
  const endCursorRef = useRef<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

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
    if (hasHydratedRef.current) {
      fetchProducts(newFilters, newSort, newSearchQuery, 1);
    }
    hasHydratedRef.current = true;
  }, [searchParams, fetchProducts, categoryMap]);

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
        const localePrefix = pathname.split('/')[1] || 'fa';
        const href = `/${localePrefix}/products`;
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
    if (filterType === 'categories') {
      if (newValues.length === 0) {
        const localePrefix = pathname.split('/')[1] || 'fa';
        const href = `/${localePrefix}/products`;
        window.history.pushState(null, '', href);
        startTransition(() => {
          const cleared: ActiveFilters = { ...filters, categories: [] };
          setFilters(cleared);
          fetchProducts(cleared, sort, searchQuery, 1);
        });
        return;
      }
      const last = newValues[newValues.length - 1];
      const href = categoryHref({ id: String(last.id), name: last.name } as any, pathname.split('/')[1] || 'fa');
      if (href) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete('categories');
        const qs = params.toString();
        const url = qs ? `${href}?${qs}` : href;
        window.history.pushState(null, '', url);
        startTransition(() => {
          const next: ActiveFilters = { ...filters, categories: [last] };
          setFilters(next);
          fetchProducts(next, sort, searchQuery, 1);
        });
        return;
      }
    }
    updateQueryString(filterType, newValues.map(item => item.id.toString()));
  }, [updateQueryString, pathname, searchParams, filters, sort, searchQuery, fetchProducts]);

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
    const localePrefix = pathname.split('/')[1] || 'fa';
    const target = isCategoryPage ? `/${localePrefix}/products` : pathname;
    window.history.pushState(null, '', target);
    startTransition(() => {
      const cleared: ActiveFilters = {};
      setFilters(cleared);
      setSearchQuery('');
      fetchProducts(cleared, 'relevance', '', 1);
    });
  }, [pathname, filters, fetchProducts]);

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
          />
        </div>

        <div className="relative min-w-0">
          {/* Loading Overlay */}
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
<div className="relative z-10 flex items-center justify-between gap-1.5 sm:gap-3 mb-4 sm:mb-6 bg-white dark:bg-[#16161a] p-2 sm:p-3 rounded-xl border border-gray-100 dark:border-white/[0.04] shadow-sm max-w-full">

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
      <span className="ml-2 bg-white text-purple-600 dark:bg-white dark:text-purple-600 text-xs font-bold px-2 py-0.5 rounded-full shadow-sm">
        {getActiveFiltersCount()}
      </span>
    )}
  </Button>

  {/* ========== VIEW TOGGLE — desktop only ========== */}
  <div className="hidden md:flex items-center gap-2 ml-6 bg-gradient-to-r from-purple-50/40 to-gray-50 dark:from-purple-500/[0.04] dark:to-white/[0.02] p-1 rounded-lg ring-1 ring-gray-200/50 dark:ring-white/[0.04]">
    <button
      onClick={() => handleViewModeChange('grid')}
      className={`p-2 sm:p-2.5 rounded-md transition-all duration-200 ${
        viewMode === 'grid'
          ? 'bg-gradient-to-br from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600 text-white shadow-md shadow-purple-300/30 dark:shadow-purple-900/30'
          : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/60 dark:hover:bg-white/[0.04]'
      }`}
      title={t('gridView')}
    >
      <Icon name="Grid3X3" size={18} />
    </button>
    <button
      onClick={() => handleViewModeChange('list')}
      className={`p-2 sm:p-2.5 rounded-md transition-all duration-200 ${
        viewMode === 'list'
          ? 'bg-gradient-to-br from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600 text-white shadow-md shadow-purple-300/30 dark:shadow-purple-900/30'
          : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/60 dark:hover:bg-white/[0.04]'
      }`}
      title={t('listView')}
    >
      <Icon name="List" size={18} />
    </button>
  </div>
</div>

          {/* Product Grid / List */}
          <ProductGrid
            products={products}
            isLoading={isFetching}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            wishlistItems={wishlistItems}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
            viewMode={viewMode}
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