/**
 * Catalog API service (Saleor-free showcase for catalog-mode shops).
 * Reads custom-api `/api/catalog/*`, which serves the per-shop
 * `catalog_items` table scoped by the request's shop context.
 */

const IS_SERVER = typeof window === 'undefined';

const API_BASE = IS_SERVER
  ? process.env.API_BASE_URL || 'http://custom-api:3000'
  : process.env.NEXT_PUBLIC_API_URL || '';

export interface CatalogItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: string | number | null;
  currency: string;
  images: string[];
  image: string | null;
  category: string | null;
}

async function get<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      next: { revalidate: 120 },
    });
    if (!res.ok) throw new Error(`catalog ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCatalogItems(opts: {
  search?: string;
  category?: string;
  limit?: number;
  offset?: number;
  locale?: string;
  channelSlug?: string;
}): Promise<{ items: CatalogItem[] }> {
  const q = new URLSearchParams();
  if (opts.search) q.set('search', opts.search);
  if (opts.category) q.set('category', opts.category);
  if (opts.limit) q.set('limit', String(opts.limit));
  if (opts.offset) q.set('offset', String(opts.offset));
  if (opts.locale) q.set('locale', opts.locale);
  const headers: Record<string, string> = {};
  if (opts.channelSlug) headers['x-pixelstack-channel'] = opts.channelSlug;
  const data = await get<{ items: CatalogItem[] }>(`/api/catalog/items?${q.toString()}`, { headers });
  return { items: data.items || [] };
}

export async function fetchCatalogItem(
  slug: string,
  opts: { locale?: string; channelSlug?: string } = {},
): Promise<CatalogItem | null> {
  const q = new URLSearchParams();
  if (opts.locale) q.set('locale', opts.locale);
  const headers: Record<string, string> = {};
  if (opts.channelSlug) headers['x-pixelstack-channel'] = opts.channelSlug;
  const data = await get<{ item: CatalogItem }>(
    `/api/catalog/items/${encodeURIComponent(slug)}?${q.toString()}`,
    { headers },
  ).catch(() => null);
  return data?.item ?? null;
}

export async function fetchCatalogCategories(channelSlug?: string): Promise<string[]> {
  const headers: Record<string, string> = {};
  if (channelSlug) headers['x-pixelstack-channel'] = channelSlug;
  const data = await get<{ categories: string[] }>('/api/catalog/categories', { headers }).catch(
    () => null,
  );
  return data?.categories || [];
}
