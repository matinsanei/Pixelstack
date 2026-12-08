// src/app/[locale]/(main)/category/[id]/[slug]/page.tsx
// Digikala-style: /category/{saleorId}/{persianSlug}
// ID is canonical (Saleor Category Global ID), Persian slug is cosmetic/SEO.

import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { buildCategorySlug } from '@/shared/utils/category-url';
import { getCachedFilterMetadata } from '@/lib/filters-cache';
import ProductListingClient from '@/app/[locale]/(main)/products/ProductListingClient';
import ProductListingSkeleton from '@/app/[locale]/(main)/products/components/ProductCardSkeleton';
import { ErrorBoundary } from '@/shared/utils/ErrorBoundary';
import ProductErrorFallback from '@/shared/system/ProductErrorFallback';
import { enrichLayoutWithArtemisCode } from '@/modules/artemis/orchestration/layout-enricher';
import { apiFetch } from '@/lib/shop-fetch';
import { logger } from '@/lib/logger';
import type { FilterItem, ActiveFilters, SortValue, sortMap, ALL_SORT_VALUES } from '@/shared/types/filters';

export const revalidate = 60;

const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || 'http://custom-api:3000'
  : process.env.NEXT_PUBLIC_API_URL || '';

const SALEOR_API_INTERNAL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
const SALEOR_API_PUBLIC = process.env.NEXT_PUBLIC_SALEOR_URL || 'https://api-saleor.artemify.cloud/graphql/';

async function fetchCategoryById(id: string): Promise<{ id: string; name: string; slug: string; seoTitle?: string | null; description?: string | null } | null> {
  const query = `query Cat($id: ID!){ category(id: $id){ id name slug seoTitle description } }`;
  const body = JSON.stringify({ query, variables: { id } });
  // Try internal (docker-compose) first, fallback to public (dev host).
  // Tenant-aware (?shop= separates Next cache per shop; Saleor ignores it).
  for (const url of [SALEOR_API_INTERNAL, SALEOR_API_PUBLIC]) {
    try {
      const res = await apiFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        next: { revalidate: 300 },
      });
      if (!res.ok) continue;
      const json = await res.json();
      if (json?.data?.category) return json.data.category;
      // Saleor returns {data:{category:null}} for not-found — try next URL before giving up
      if (json?.data?.category === null) return null;
    } catch {}
  }
  return null;
}

async function getPageLayout(slug: string) {
  try {
    const res = await apiFetch(`${API_BASE_URL}/api/layout/${slug}`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; slug: string; locale: string }>;
}): Promise<Metadata> {
  const { id, locale } = await params;
  const category = await fetchCategoryById(decodeURIComponent(id));
  const siteUrl = process.env.NEXT_PUBLIC_BASE_URL || '';
  if (!category) return { title: 'Category Not Found' };
  const canonicalSlug = buildCategorySlug(category);
  const canonical = `${siteUrl}/${locale}/category/${encodeURIComponent(id)}/${encodeURIComponent(canonicalSlug)}`;
  return {
    title: category.seoTitle || category.name,
    description: category.description || category.name,
    alternates: { canonical },
    openGraph: { title: category.seoTitle || category.name, description: category.description || '' },
  };
}

async function CategoryDataContainer({
  id,
  locale,
}: {
  id: string;
  locale: string;
}) {
  const category = await fetchCategoryById(decodeURIComponent(id));
  if (!category) notFound();

  // SEO guard — Persian slug is cosmetic, ID is truth. Redirect if mismatched.
  // Handled in page component; this container only fetches products.

  const filter = {
    categories: [decodeURIComponent(id)], // ID-based (enterprise)
  };

  const sortBy = { field: 'CREATED_AT', direction: 'DESC' as const };
  const body = JSON.stringify({ first: 20, after: null, sortBy, filter });

  let enrichedHeroLayout = undefined;
  try {
    const baseHeroLayout = await getPageLayout('products-hero');
    if (baseHeroLayout?.length) enrichedHeroLayout = await enrichLayoutWithArtemisCode(baseHeroLayout);
  } catch {}

  try {
    const res = await apiFetch(`${API_BASE_URL}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`products fetch ${res.status}`);
    const data = await res.json();
    if (!data?.data?.products) throw new Error('invalid response');

    const initialFilters: ActiveFilters = {
      categories: [{ id: decodeURIComponent(id), name: category.name } as FilterItem],
    };

    let initialFilterData = null;
    try {
      initialFilterData = await getCachedFilterMetadata('default-channel');
    } catch {}

    return (
      <ProductListingClient
        initialProducts={data.data.products}
        initialFilters={initialFilters}
        initialSort={'relevance' as SortValue}
        initialHasMore={data.data.pageInfo.hasNextPage}
        initialSearchQuery=""
        initialViewMode="grid"
        heroLayout={enrichedHeroLayout}
        initialFilterData={initialFilterData}
      />
    );
  } catch (e) {
    logger.error('CategoryDataContainer error', e);
    return <ProductErrorFallback />;
  }
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ id: string; slug: string; locale: string }>;
}) {
  const { id, slug: urlSlug, locale } = await params;
  const decodedId = decodeURIComponent(id);
  const category = await fetchCategoryById(decodedId);
  if (!category) notFound();

  const standardSlug = buildCategorySlug(category);
  let normalized = urlSlug;
  try {
    normalized = decodeURIComponent(urlSlug);
  } catch {}
  if (normalized !== standardSlug) {
    permanentRedirect(`/${locale}/category/${encodeURIComponent(decodedId)}/${encodeURIComponent(standardSlug)}`);
  }

  return (
    <div className="pt-[5px] lg:pt-[4px] min-h-screen bg-white dark:bg-gray-950">
      <ErrorBoundary fallback={<ProductErrorFallback />}>
        <Suspense fallback={null}>
          <CategoryDataContainer id={decodedId} locale={locale} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
