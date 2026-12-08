// src/lib/shop-fetch.ts — SERVER COMPONENTS ONLY (uses next/headers).
//
// Phase-1 multi-tenancy: every server-side API fetch must carry the tenant,
// otherwise all shops silently receive the DEFAULT shop's data (server to
// server fetch has Host=custom-api:3000, which resolves to default).
//
// Tenant travels TWO ways (belt and suspenders):
//   1. `?shop=<id>` query param — separates Next.js fetch-cache entries per
//      shop (Next does NOT vary its data cache by headers; same URL + same
//      options = same entry, which would leak layouts across shops) AND is
//      honored by the API as an explicit resolve hint.
//   2. `x-pixelstack-shop` / `x-pixelstack-channel` headers — the API's
//      primary resolution path (header wins over everything).
//
// Drop-in replacement for fetchWithTimeout on API calls. Non-API URLs pass
// through untouched (only the timeout applies).
import { headers } from 'next/headers';
import { fetchWithTimeout } from './fetch-with-timeout';

const SHOP_HEADERS = [
  'x-shop-id',
  'x-shop-channel',
  'x-shop-mode',
  'x-shop-locales',
] as const;

async function shopContext(): Promise<{ id: string; channel: string } | null> {
  try {
    const h = await headers();
    const id = h.get('x-shop-id');
    if (!id) return null;
    return { id, channel: h.get('x-shop-channel') || '' };
  } catch {
    // Outside a request scope (build, tests) → no tenant to forward.
    return null;
  }
}

function withShopParam(url: string, shopId: string): string {
  // Internal API calls only; never rewrite absolute external URLs except
  // the configured API base (which is internal by construction).
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}shop=${encodeURIComponent(shopId)}`;
}

/**
 * Server-side fetch to the Private API with tenant context attached.
 * Same signature/semantics as fetchWithTimeout (timeout, Next options).
 */
export async function apiFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5000,
): Promise<Response> {
  const shop = await shopContext();
  if (!shop) return fetchWithTimeout(url, init, timeoutMs);

  const outHeaders = new Headers(init.headers);
  if (!outHeaders.has('x-pixelstack-shop')) {
    outHeaders.set('x-pixelstack-shop', shop.id);
  }
  if (shop.channel && !outHeaders.has('x-pixelstack-channel')) {
    outHeaders.set('x-pixelstack-channel', shop.channel);
  }
  return fetchWithTimeout(withShopParam(url, shop.id), { ...init, headers: outHeaders }, timeoutMs);
}
