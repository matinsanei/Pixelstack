// src/shared/utils/category-tree.ts
//
// Client helpers for the real category API (GET /api/category-tree).
// - hubHref: link to the Strapi hub page  /[locale]/category/<strapiSlug>
// - commerceHref: Saleor listing when matched, hub page otherwise.

import type {
  CategoryL0,
  CategoryNodeDetail,
  CategoryTreeResponse,
} from "@/shared/types/category";
import { categoryHref } from "@/shared/utils/category-url";
import { STRAPI_API_URL } from "@/config/domains";
import { MOCK_CATEGORY_TREE } from "@/mocks/category-tree-mock";

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || "";

async function getJson<T>(path: string, revalidateSeconds: number): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      next: { revalidate: revalidateSeconds },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Full L0 tree + overview hero. Null when backend/Strapi unavailable. */
export async function getCategoryTree(): Promise<CategoryTreeResponse> {
  const json = await getJson<CategoryTreeResponse>("/api/category-tree", 300);
  if (!json || !Array.isArray(json.data) || json.data.length === 0) {
    if (process.env.NODE_ENV !== "production") {
      return { data: MOCK_CATEGORY_TREE as any, overview: null };
    }
    return { data: [], overview: null };
  }
  return { data: json.data, overview: json.overview ?? null };
}

/** Hub detail for one Strapi slug. Null when missing/unavailable. */
export async function getCategoryNode(
  slug: string,
): Promise<CategoryNodeDetail | null> {
  if (!slug) return null;
  const json = await getJson<CategoryNodeDetail>(
    `/api/category-tree/${encodeURIComponent(slug)}`,
    300,
  );
  if (!json || !json.slug) return null;
  return json;
}

/** Hub page URL for a Strapi category slug. */
export function hubHref(slug: string, locale?: string): string {
  const prefix = locale ? `/${locale}` : "";
  return `${prefix}/category/${encodeURIComponent(slug)}`;
}

/** Resolve a Strapi media URL (relative /uploads/* in dev) to absolute. */
export function strapiMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http") || url.startsWith("/images/")) return url;
  const base = process.env.NEXT_PUBLIC_CMS_URL || STRAPI_API_URL || "";
  return url.startsWith("/") ? `${base}${url}` : `${base}/${url}`;
}

/**
 * Pick the smallest Strapi format that still covers `needPx` CSS pixels
 * (pass display size × ~2 for retina). Falls back to the original URL.
 * This is THE weak-phone fix: a 52px rail icon must not decode a 3904px
 * original — the 245px `thumbnail` format is 50× cheaper.
 */
export function pickMedia(
  media?: { url: string; formats?: Record<string, { url: string; width?: number | null }> } | null,
  needPx = 400,
): string | null {
  if (!media?.url) return null;
  const formats = Object.values(media.formats || {}).filter((f) => f?.url);
  if (formats.length === 0) return strapiMediaUrl(media.url);
  const covering = formats
    .filter((f) => (f.width || 0) >= needPx)
    .sort((a, b) => (a.width || 0) - (b.width || 0));
  const best = covering[0] ?? formats.sort((a, b) => (b.width || 0) - (a.width || 0))[0];
  return strapiMediaUrl(best.url);
}

/**
 * Best link for a tree node:
 *   1. explicit editor `link` (absolute URL or site path) wins,
 *   2. Saleor-matched nodes deep-link to the commerce listing,
 *   3. otherwise the Strapi hub page.
 */
export function commerceHref(
  node: { slug: string; name?: string; title?: string; link?: string | null; saleor?: { globalId?: string } | null },
  locale?: string,
): string {
  if (node.link && (node.link.startsWith("/") || node.link.startsWith("http"))) {
    return node.link;
  }
  const label = node.name ?? node.title ?? node.slug;
  if (node.saleor?.globalId) {
    return (
      categoryHref({ id: node.saleor.globalId, name: label } as any, locale) ||
      hubHref(node.slug, locale)
    );
  }
  return hubHref(node.slug, locale);
}

/** True for absolute http(s) destinations (render with target=_blank). */
export function isExternalUrl(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}
