import { Suspense } from 'react';
import { logger } from '@/lib/logger';
import ProductListingClient from './ProductListingClient';

import ProductListingSkeleton from './components/ProductCardSkeleton';
import { ActiveFilters, SortValue, FilterItem, ALL_SORT_VALUES } from '@/types/filters';
import NavigationMenu from '@/components/ui/NavigationMenu';
import { ErrorBoundary } from '@/utils/ErrorBoundary';

// ===========================================================================
// Smart SSR/Client Detection for API Base URL
// ===========================================================================
const IS_SERVER = typeof window === 'undefined';

// SSR uses internal service mesh (low latency), Client uses load balancer
const API_BASE_URL = IS_SERVER
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')          // Server: Direct Service Mesh
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud'); // Browser: Load Balancer

const isValidSortValue = (sort: string): sort is SortValue => {
  return (ALL_SORT_VALUES as string[]).includes(sort);
};

const parseFiltersFromParams = (searchParams: URLSearchParams): ActiveFilters => {
  logger.log('Parsing searchParams:', Object.fromEntries(searchParams));
  const filters: ActiveFilters = {};
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');
  if (minPrice || maxPrice) {
    filters.priceRange = {
      min: minPrice ? parseInt(minPrice, 10) : null,
      max: maxPrice ? parseInt(maxPrice, 10) : null,
    };
  }
  const categories = searchParams.getAll('categories');
  if (categories.length > 0) filters.categories = categories.map(id => ({ id, name: `دسته ${id}` } as FilterItem));
  return filters;
};

const ErrorFallback = () => (
  <div className="text-center py-10 text-error-600">
    <h2 className="text-xl font-semibold">خطا در بارگذاری محصولات</h2>
    <p>لطفاً بعداً دوباره امتحان کنید یا با پشتیبانی تماس بگیرید。</p>
  </div>
);

async function ProductListDataContainer({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const resolvedSearchParams = await searchParams;
  logger.log('Received searchParams:', resolvedSearchParams);

  const urlSearchParams = new URLSearchParams();
  // فقط کلیدهای مورد نیاز رو اضافه می‌کنیم
  const validKeys = ['minPrice', 'maxPrice', 'sort', 'search', 'categories'];
  validKeys.forEach(key => {
    const value = resolvedSearchParams[key];
    if (value) {
      if (Array.isArray(value)) {
        value.forEach(v => urlSearchParams.append(key, v));
      } else {
        urlSearchParams.append(key, value);
      }
    }
  });

  logger.log('Converted URLSearchParams:', Object.fromEntries(urlSearchParams));

  const sortParam = urlSearchParams.get('sort');
  const initialSort = isValidSortValue(sortParam || '') ? (sortParam as SortValue) : 'newest';
  if (!urlSearchParams.has('sort')) urlSearchParams.set('sort', initialSort);

  try {
    const url = `${API_BASE_URL}/api/products`;
    const filter = {
      price: {
        gte: urlSearchParams.get('minPrice') ? parseInt(urlSearchParams.get('minPrice')!, 10) : undefined,
        lte: urlSearchParams.get('maxPrice') ? parseInt(urlSearchParams.get('maxPrice')!, 10) : undefined,
      },
      categories: urlSearchParams.getAll('categories'),
      search: urlSearchParams.get('search') || undefined,
    };

    const sortBy = {
      field: initialSort === 'newest' ? 'CREATED_AT' : initialSort || 'CREATED_AT',
      direction: 'DESC',
    };

    const body = JSON.stringify({
      first: 20,
      after: null,
      sortBy,
      filter,
    });

    logger.log('Fetching products from:', url, 'with body:', body);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      // ✅ ISR: Revalidate every 5 minutes (300s) for fresh product data
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('API Error:', {
        status: response.status,
        statusText: response.statusText,
        responseText: errorText,
      });
      throw new Error(`Failed to fetch products: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    logger.log('API Response:', data);

    // بررسی ساختار پاسخ API
    if (!data?.data?.products || !data?.data?.pageInfo) {
      console.error('Invalid API response structure:', data);
      throw new Error('Invalid API response structure');
    }

    const initialFilters = parseFiltersFromParams(urlSearchParams);
    const initialSearchQuery = urlSearchParams.get('search') || '';
    const initialViewMode = (urlSearchParams.get('view') === 'list' ? 'list' : 'grid') as 'list' | 'grid';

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
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : 'No stack trace';
    console.error('Error in ProductListDataContainer:', {
      message: errorMessage,
      stack: errorStack,
      url: `${API_BASE_URL}/api/products`,
      response: error instanceof Error && 'response' in error ? await (error as { response: { text: () => Promise<string> } }).response.text().catch(() => 'No response text') : null,
    });
    return <ErrorFallback />;
  }
}

export default async function ProductListingPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  return (
    // 👇 اضافه کردن paddingTop برای فرار از زیر هدر فیکس
    <div className="pt-[5px] lg:pt-[4px] min-h-screen bg-white dark:bg-gray-950"> 
      
      {/* منوی نویگیشن دوم (مخصوص محصولات) */}
      <div className="sticky top-[48px] z-40 bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg shadow-sm">
         <NavigationMenu className="relative w-full" />
      </div>

      <ErrorBoundary fallback={<ErrorFallback />}>
        <Suspense fallback={<ProductListingSkeleton />}>
          <ProductListDataContainer searchParams={searchParams} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

export const metadata = {
  title: 'محصولات PixelStack',
  description: 'خرید انواع محصولات پلاستیکی با بهترین قیمت',
};