// src/shared/utils/product-url.ts

/**
 * Build the SEO title-slug segment for a product URL (Digikala-style).
 *
 * Priority: seoTitle (Saleor Search Engine Preview title) → product.name.
 * Sanitization keeps letters/digits (incl. Persian/Arabic) and dashes, removes
 * special characters, collapses whitespace/dashes.
 *
 * The returned value is NOT percent-encoded — callers must wrap it with
 * encodeURIComponent() when placing it in a URL.
 */
export function buildProductSlug(product: {
  name: string;
  seoTitle?: string | null;
}): string {
  const source =
    (product.seoTitle && product.seoTitle.trim()) || product.name || "";

  return source
    .trim()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Resolve the stable Saleor product Global ID from any product-shaped object.
 * The id may arrive as `globalId` (API detail/search), `id` (Saleor GraphQL
 * nodes, CMS blocks) or a numeric id string.
 */
function resolveProductId(product: {
  globalId?: string | null;
  id?: string | number | null;
}): string | null {
  if (product.globalId) return product.globalId;
  if (product.id !== undefined && product.id !== null && product.id !== "") {
    return String(product.id);
  }
  return null;
}

/**
 * Build the canonical product URL path: /[locale]/product/[id]/[slug].
 * The `id` segment is the immutable Saleor Global ID — the only data the
 * backend uses to resolve the product. The `slug` segment is purely cosmetic
 * (SEO/readability) and is guarded server-side by a 301 redirect.
 *
 * `locale` MUST be the active app locale ("fa"/"en"). Without it the path is
 * locale-less and the next-intl middleware falls back to the NEXT_LOCALE
 * cookie (usually "fa"), so English users would be bounced to the Persian
 * page. Callers should pass `useLocale()` (client) or `getLocale()` (server).
 * Returns null when the product has no usable id.
 */
export function productHref(
  product: {
    globalId?: string | null;
    id?: string | number | null;
    name: string;
    seoTitle?: string | null;
  },
  locale?: string,
): string | null {
  const id = resolveProductId(product);
  if (!id) return null;
  const path = `/product/${encodeURIComponent(id)}/${encodeURIComponent(
    buildProductSlug(product),
  )}`;
  if (!locale) return path;
  return `/${locale}${path}`;
}