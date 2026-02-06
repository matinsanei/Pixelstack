// src/app/(main)/products/ProductListingClient.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Product, ActiveFilters, FilterItem, ArrayFilterType, SortValue } from '@/types/filters';
import api from '@/services/api';

import FilterSidebar from './components/FilterSidebar';
import ProductGrid from './components/ProductGrid';
import SortDropdown from './components/SortDropdown';
import FilterChips from './components/FilterChips';
import SearchBar from './components/SearchBar';
import Button from '@/components/ui/Button';
import Icon from '@/components/AppIcon';



interface ProductListingClientProps {
  initialProducts: Product[];
  initialFilters: ActiveFilters;
  initialSort: SortValue;
  initialHasMore: boolean;
  initialSearchQuery?: string;
  initialViewMode: 'grid' | 'list';
}

const filterFacts = [
  "در حال فیلتر کردن هوشمندانه برای بهترین نتایج...",
  "محصولات تازه و دقیقاً مطابق با سلیقه شما در راهند!",
  "همین الان، در حال مرتب‌سازی هزاران گزینه برای شما...",
  "بهینه‌سازی تجربه خرید شما با هر فیلتر!",
  "جستجوی ماهرانه، نتایج بی‌نظیر!",
  "داده‌ها در حال رقصیدن‌اند تا محصول رویایی‌تان را بیابید!"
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
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_endCursor, setEndCursor] = useState<string | null>(null);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(initialViewMode);
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const [isClient, setIsClient] = useState(false);

  // Mark as client after hydration
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Refs to guard against race conditions
  const activeRequestIdRef = useRef<number>(0);
  const isAppendingRef = useRef<boolean>(false);
  const pageRef = useRef<number>(1);
  const endCursorRef = useRef<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Sync wishlistItems with localStorage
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

  // Fetch products with debouncing
  const fetchProducts = useCallback(
    async (newFilters: ActiveFilters, newSort: SortValue, newSearchQuery: string, newPage: number, append = false) => {
      const setLoading = append ? setIsLoadingMore : setIsFetching;
      setLoading(true);

      // Track request to avoid stale updates
      const requestId = ++activeRequestIdRef.current;
      if (append) {
        isAppendingRef.current = true;
      }
      pageRef.current = newPage;

      const filter: Record<string, unknown> = {};
      if (newFilters.priceRange?.min || newFilters.priceRange?.max) filter.price = { gte: newFilters.priceRange.min || undefined, lte: newFilters.priceRange.max || undefined };
      if (newFilters.categories?.length) filter.categories = newFilters.categories.map(item => item.id);
      if (newFilters.brands?.length) filter.brands = newFilters.brands.map(item => item.id);
      if (newFilters.materials?.length) filter.materials = newFilters.materials.map(item => item.id);
      if (newFilters.features?.length) filter.features = newFilters.features.map(item => item.id);
      if (newSearchQuery) filter.search = newSearchQuery;

      const sortBy = { field: newSort === 'newest' ? 'CREATED_AT' : newSort || 'CREATED_AT', direction: 'DESC' };
      // Use cursor-based pagination expected by backend (after: endCursor)
      const afterCursor = append ? (endCursorRef.current || null) : null;
      const body = { first: 20, after: afterCursor, sortBy, filter };

      try {
        const response = await api.post('/api/products', body);
        const data = response.data.data;

        // Validate API response
        if (!Array.isArray(data?.products)) {
          console.error('Invalid API response: products is not an array', data);
          throw new Error('Invalid API response structure');
        }

        // Discard stale responses
        if (requestId !== activeRequestIdRef.current) {
          return;
        }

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
        if (append) {
          isAppendingRef.current = false;
        }
      }
    },
    []
  );

  // Sync state with searchParams
  useEffect(() => {
    const newFilters: ActiveFilters = {
      priceRange: {
        min: searchParams.get('minPrice') ? parseInt(searchParams.get('minPrice')!, 10) : null,
        max: searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!, 10) : null,
      },
      categories: searchParams.getAll('categories').map(id => ({ id, name: `دسته ${id}` } as FilterItem)),
      brands: searchParams.getAll('brands').map(id => ({ id, name: `برند ${id}` } as FilterItem)),
      materials: searchParams.getAll('materials').map(id => ({ id, name: `جنس ${id}` } as FilterItem)),
      features: searchParams.getAll('features').map(id => ({ id, name: `ویژگی ${id}` } as FilterItem)),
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

  // Update query string
  const updateQueryString = useCallback((key: string, value: string | string[] | null) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(key);
    if (value) {
      if (Array.isArray(value)) {
        value.forEach(v => params.append(key, v));
      } else {
        params.set(key, value);
      }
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

  const handleSortChange = useCallback((newSort: SortValue) => {
    updateQueryString('sort', newSort);
  }, [updateQueryString]);

  const handleSearch = useCallback((query: string) => {
    updateQueryString('search', query);
  }, [updateQueryString]);

  const handleClearFilters = useCallback(() => {
    router.push(pathname, { scroll: false });
  }, [pathname, router]);

  const handleRemoveFilter = useCallback((filterType: keyof ActiveFilters, valueToRemove: string | number | null) => {
    if (filterType === 'priceRange') {
      handlePriceRangeChange({ min: null, max: null });
    } else if (valueToRemove != null) {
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
    if (isClient) {
      localStorage.setItem('wishlistItems', JSON.stringify(newWishlist));
    }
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
      if (filters[filterType as ArrayFilterType]?.length) {
        count += filters[filterType as ArrayFilterType]!.length;
      }
    });
    return count;
  }, [filters]);

  const currentFact = useMemo(() => filterFacts[Math.floor(Math.random() * filterFacts.length)], []);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 py-4 relative z-0">
      <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SearchBar initialQuery={searchQuery} onSearch={handleSearch} />
        </div>
      </div>

      <FilterChips
        activeFilters={filters}
        onRemoveFilter={handleRemoveFilter}
        onClearAll={handleClearFilters}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[288px_1fr] lg:gap-6 items-start">
        <FilterSidebar
          isOpen={isSidebarOpen}
          onClose={() => setSidebarOpen(false)}
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onPriceRangeChange={handlePriceRangeChange}
        />

        <div className="relative min-w-0">
          <AnimatePresence>
            {isFetching && !products.length && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0 bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm flex flex-col items-center justify-center z-20 rounded-lg"
              >
                <Icon name="LoaderCircle" className="animate-spin text-blue-600 dark:text-blue-400 mb-4" size={48} />
                <p className="text-gray-700 dark:text-gray-300 text-lg font-medium text-center px-4">{currentFact}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">در حال اعمال فیلترها...</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                iconName="Filter"
                iconPosition="right"
                className="lg:hidden"
                aria-label="باز کردن فیلترها"
              >
                فیلترها
                {getActiveFiltersCount() > 0 && (
                  <span className="mr-2 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium px-2 py-1 rounded-full">
                    {getActiveFiltersCount()}
                  </span>
                )}
              </Button>

              <div className="text-sm text-gray-600 dark:text-gray-400">
                {isFetching && !products.length ? (
                  <span className="flex items-center gap-2">
                    <Icon name="LoaderCircle" className="animate-spin" size={16} />
                    در حال بارگذاری...
                  </span>
                ) : (
                  <span>
                    {new Intl.NumberFormat('fa-IR').format(products.length)} محصول یافت شد
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <SortDropdown currentSort={sort} onSortChange={handleSortChange} />
              <div className="hidden md:flex items-center gap-2">
                <button
                  onClick={() => handleViewModeChange('grid')}
                  className={`p-2 rounded-md transition-colors duration-200 ${
                    viewMode === 'grid'
                      ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                      : 'text-gray-600 dark:text-gray-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30'
                  }`}
                  title="نمایش شبکه‌ای"
                  aria-label="نمایش شبکه‌ای"
                >
                  <Icon name="Grid3X3" size={20} />
                </button>
                <button
                  onClick={() => handleViewModeChange('list')}
                  className={`p-2 rounded-md transition-colors duration-200 ${
                    viewMode === 'list'
                      ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                      : 'text-gray-600 dark:text-gray-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30'
                  }`}
                  title="نمایش لیستی"
                  aria-label="نمایش لیستی"
                >
                  <Icon name="List" size={20} />
                </button>
              </div>
            </div>
          </div>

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

          {isLoadingMore && (
            <div className="flex justify-center py-4">
              <Icon name="LoaderCircle" className="animate-spin text-blue-600 dark:text-blue-400" size={32} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductListingClient;