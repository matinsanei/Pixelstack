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

/** Full L0 tree (rail + overview). Null when backend/Strapi unavailable. */
export async function getCategoryTree(): Promise<CategoryL0[]> {
  const json = await getJson<CategoryTreeResponse>("/api/category-tree", 300);
  return Array.isArray(json?.data) ? json.data : [];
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

/**
 * Best link for a tree node: Saleor commerce listing when the Strapi
 * category is slug-matched to a Saleor category, hub page otherwise.
 */
export function commerceHref(
  node: { slug: string; name?: string; title?: string; saleor?: { globalId?: string } | null },
  locale?: string,
): string {
  const label = node.name ?? node.title ?? node.slug;
  if (node.saleor?.globalId) {
    return (
      categoryHref({ id: node.saleor.globalId, name: label } as any, locale) ||
      hubHref(node.slug, locale)
    );
  }
  return hubHref(node.slug, locale);
}
