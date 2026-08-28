import { unstable_cache } from 'next/cache';

export interface FilterMetadata {
  categories: Array<{
    id: string;
    categoryId: string;
    name: string;
    slug: string;
    parentId: string | null;
    level: number;
    count: number;
  }>;
  brands: Array<any>;
  materials: Array<any>;
  priceRange: { min: number; max: number };
  attributes: Array<{
    key: string;
    label: string;
    values: Array<{ value: string; count: number }>;
  }>;
}

/**
 * Cached fetch for filter metadata — replaces client-side POST on every /products hit.
 * Uses Next.js cache (revalidate 1h) + tag `filters` for on-demand purging.
 * Falls back to null on error so client can retry with skeleton.
 */
async function fetchFilterMetadata(channelSlug: string = 'default-channel'): Promise<FilterMetadata | null> {
  const baseUrl = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://custom-api:3000';
  const url = `${baseUrl.replace(/\/$/, '')}/api/filters/metadata`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentFilters: {} }),
      next: { revalidate: 3600, tags: ['filters', `filters:${channelSlug}`] },
    });

    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.success || !json?.data) return null;

    return {
      categories: json.data.categories || [],
      brands: [],
      materials: [],
      priceRange: json.data.priceRange || { min: 0, max: 10000000 },
      attributes: json.data.attributes || [],
    };
  } catch {
    return null;
  }
}

// Opt-in cache via unstable_cache (compatible with existing `revalidate` exports, no need for `cacheComponents: true`)
export const getCachedFilterMetadata = unstable_cache(
  fetchFilterMetadata,
  ['filters-metadata'],
  { revalidate: 3600, tags: ['filters'] }
);
