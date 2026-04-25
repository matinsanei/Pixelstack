// src/app/(main)/products/ProductListingClient.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Product, ActiveFilters, FilterItem, ArrayFilterType, SortValue } from '@/shared/types/filters';
import api from '@/services/api';

import FilterSidebar from './components/FilterSidebar';
import ProductGrid from './components/ProductGrid';
import SortDropdown from './components/SortDropdown';
import FilterChips from './components/FilterChips';
import SearchBar from './components/SearchBar';
import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';

interface ProductListingClientProps {
  initialProducts: Product[];
  initialFilters: ActiveFilters;
  initialSort: SortValue;
  initialHasMore: boolean;
  initialSearchQuery?: string;
  initialViewMode: 'grid' | 'list';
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
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const activeRequestIdRef = useRef<number>(0);
  const isAppendingRef = useRef<boolean>(false);
  const pageRef = useRef<number>(1);
  const endCursorRef = useRef<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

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
      if (newFilters.brands?.length) filter.brands = newFilters.brands.map(item => item.id);
      if (newFilters.materials?.length) filter.materials = newFilters.materials.map(item => item.id);
      if (newFilters.features?.length) filter.features = newFilters.features.map(item => item.id);
      if (newSearchQuery) filter.search = newSearchQuery;

      const sortBy = { field: newSort === 'newest' ? 'CREATED_AT' : newSort || 'CREATED_AT', direction: 'DESC' };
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
    const newFilters: ActiveFilters = {
      priceRange: {
        min: searchParams.get('minPrice') ? parseInt(searchParams.get('minPrice')!, 10) : null,
        max: searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!, 10) : null,
      },
      categories: searchParams.getAll('categories').map(id => ({ id, name: `Category ${id}` } as FilterItem)),
      brands: searchParams.getAll('brands').map(id => ({ id, name: `Brand ${id}` } as FilterItem)),
      materials: searchParams.getAll('materials').map(id => ({ id, name: `Material ${id}` } as FilterItem)),
      features: searchParams.getAll('features').map(id => ({ id, name: `Feature ${id}` } as FilterItem)),
    };
    const newSort = (searchParams.get('sort') as SortValue) || 'newest';
    const newSearchQuery = searchParams.get('search') || '';
    const newViewMode = (searchParams.get('view') === 'list' ? 'list' : 'grid') as 'grid' | 'list';

    setFilters(newFilters);
    setSort(newSort);
    setSearchQuery(newSearchQuery);
    setViewMode(newViewMode);
    fetchProducts(newFilters, newSort, newSearchQuery, 1);
  }, [searchParams, fetchProducts]);

  const updateQueryString = useCallback((key: string, value: string | string[] | null) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(key);
    if (value) {
      if (Array.isArray(value)) value.forEach(v => params.append(key, v));
      else params.set(key, value);
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }, [searchParams, pathname, router]);

  const handleFilterChange = useCallback((filterType: ArrayFilterType, newValues: FilterItem[]) => {
    updateQueryString(filterType, newValues.map(item => item.id.toString()));
  }, [updateQueryString]);

  const handlePriceRangeChange = useCallback((priceRange: { min: number | null; max: number | null }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (priceRange.min != null) params.set('minPrice', priceRange.min.toString());
    else params.delete('minPrice');
    if (priceRange.max != null) params.set('maxPrice', priceRange.max.toString());
    else params.delete('maxPrice');
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }, [searchParams, pathname, router]);

  const handleSortChange = useCallback((newSort: SortValue) => updateQueryString('sort', newSort), [updateQueryString]);
  const handleSearch = useCallback((query: string) => updateQueryString('search', query), [updateQueryString]);
  const handleClearFilters = useCallback(() => router.push(pathname, { scroll: false }), [pathname, router]);

  const handleRemoveFilter = useCallback((filterType: keyof ActiveFilters, valueToRemove: string | number | null) => {
    if (filterType === 'priceRange') handlePriceRangeChange({ min: null, max: null });
    else if (valueToRemove != null) {
      const currentValues = searchParams.getAll(filterType);
      const newValues = currentValues.filter(id => id !== valueToRemove.toString());
      updateQueryString(filterType, newValues);
    }
  }, [searchParams, handlePriceRangeChange, updateQueryString]);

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
    ['categories', 'materials', 'brands', 'features'].forEach(filterType => {
      if (filters[filterType as ArrayFilterType]?.length) count += filters[filterType as ArrayFilterType]!.length;
    });
    return count;
  }, [filters]);

  const currentFact = useMemo(() => filterFacts[Math.floor(Math.random() * filterFacts.length)], []);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 py-6 relative z-0 mt-10">
      {/* ========== ENTERPRISE HERO with Purple→Blue Gradient ========== */}
      <div className="relative overflow-hidden rounded-2xl mb-8 bg-gradient-to-br from-purple-600 via-purple-700 to-blue-700 shadow-2xl">
        {/* Animated gradient orbs for extra depth */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-300/20 rounded-full blur-3xl animate-pulse delay-1000" />
        </div>

        <div className="relative py-12 px-6 sm:py-16 sm:px-12 text-center">
          <h1 className="text-4xl md:text-6xl font-black bg-gradient-to-r from-white via-purple-100 to-blue-100 bg-clip-text text-transparent drop-shadow-2xl mb-4">
            Discover Products
          </h1>
          <p className="text-white/90 dark:text-white/90 light:text-white text-lg md:text-xl max-w-2xl mx-auto font-medium">
            Find exactly what you&apos;re looking for
          </p>
          <div className="mt-10 max-w-3xl mx-auto">
            <SearchBar initialQuery={searchQuery} onSearch={handleSearch} />
          </div>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="mb-6">
        <FilterChips
          activeFilters={filters}
          onRemoveFilter={handleRemoveFilter}
          onClearAll={handleClearFilters}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[288px_1fr] lg:gap-6 items-start">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block sticky top-18">
          <FilterSidebar
            isOpen={isSidebarOpen}
            onClose={() => setSidebarOpen(false)}
            filters={filters}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
            onPriceRangeChange={handlePriceRangeChange}
          />
        </div>

        {/* Mobile Sidebar Drawer */}
        {isSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
            <div className="absolute right-0 top-0 h-full w-80 max-w-full bg-[#141419] dark:bg-[#141419] light:bg-white shadow-2xl border-l border-white/10">
              <FilterSidebar
                isOpen={true}
                onClose={() => setSidebarOpen(false)}
                filters={filters}
                onFilterChange={handleFilterChange}
                onClearFilters={handleClearFilters}
                onPriceRangeChange={handlePriceRangeChange}
              />
            </div>
          </div>
        )}

        <div className="relative min-w-0">
          {/* Loading Overlay */}
          {isFetching && !products.length && (
            <div className="absolute inset-0 bg-black/60 dark:bg-black/60 light:bg-white/80 backdrop-blur-md flex flex-col items-center justify-center z-20 rounded-2xl animate-in fade-in duration-300">
              <div className="relative">
                <div className="absolute inset-0 bg-purple-500/30 blur-3xl rounded-full" />
                <Icon name="LoaderCircle" className="relative animate-spin text-purple-400 mb-6" size={56} />
              </div>
              <p className="text-gray-100 dark:text-gray-100 light:text-gray-800 text-xl font-bold text-center px-4 mb-2">{currentFact}</p>
              <p className="text-sm text-purple-300 dark:text-purple-300 light:text-purple-600 font-medium">Applying filters...</p>
            </div>
          )}

          {/* Toolbar */}
          <div className="relative z-30 flex flex-wrap items-center justify-between gap-4 mb-6 bg-[#141419]/80 dark:bg-[#141419]/80 light:bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-white/10 dark:border-white/10 light:border-gray-200 shadow-lg">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                iconName="Filter"
                iconPosition="right"
                className="lg:hidden font-bold border-white/15 bg-white/5 hover:bg-white/10 text-white"
                aria-label="Open filters"
              >
                Filters
                {getActiveFiltersCount() > 0 && (
                  <span className="ml-2 bg-purple-500/20 text-purple-300 text-xs font-bold px-2.5 py-1 rounded-full">
                    {getActiveFiltersCount()}
                  </span>
                )}
              </Button>

              <div className="text-sm font-semibold text-gray-300 light:text-gray-700">
                {isFetching && !products.length ? (
                  <span className="flex items-center gap-2">
                    <Icon name="LoaderCircle" className="animate-spin" size={16} />
                    Loading...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="text-purple-400 text-lg font-black">
                      {new Intl.NumberFormat('en-US').format(products.length)}
                    </span>
                    <span className="text-gray-400 light:text-gray-500">products found</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <SortDropdown currentSort={sort} onSortChange={handleSortChange} />
              <div className="hidden md:flex items-center gap-2 bg-white/5 dark:bg-white/5 light:bg-gray-100 p-1 rounded-xl">
                <button
                  onClick={() => handleViewModeChange('grid')}
                  className={`p-2.5 rounded-lg transition-all duration-200 ${
                    viewMode === 'grid'
                      ? 'bg-purple-500/20 text-purple-400 shadow-sm'
                      : 'text-gray-400 hover:text-purple-400'
                  }`}
                  title="Grid View"
                >
                  <Icon name="Grid3X3" size={20} />
                </button>
                <button
                  onClick={() => handleViewModeChange('list')}
                  className={`p-2.5 rounded-lg transition-all duration-200 ${
                    viewMode === 'list'
                      ? 'bg-purple-500/20 text-purple-400 shadow-sm'
                      : 'text-gray-400 hover:text-purple-400'
                  }`}
                  title="List View"
                >
                  <Icon name="List" size={20} />
                </button>
              </div>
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
              <div className="flex flex-col items-center gap-3 bg-white/5 backdrop-blur-sm px-6 py-4 rounded-2xl border border-white/10">
                <Icon name="LoaderCircle" className="animate-spin text-purple-400" size={32} />
                <p className="text-sm font-medium text-gray-300">Loading more products...</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProductListingClient);