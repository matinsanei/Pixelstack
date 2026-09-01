// src/shared/utils/category-url.ts

/**
 * Build the SEO title-slug for a category (Digikala-style, Persian-friendly).
 * Mirrors buildProductSlug: keeps Persian/Arabic letters, digits, dashes.
 * Priority: seoTitle → name
 * Returns un-encoded string — callers must encodeURIComponent before URL insertion.
 */
export function buildCategorySlug(category: {
  name: string;
  seoTitle?: string | null;
}): string {
  const source = (category.seoTitle && category.seoTitle.trim()) || category.name || "";
  return source
    .trim()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Resolve Saleor Category Global ID (e.g. "Q2F0ZWdvcnk6NQ==") from category object.
 */
function resolveCategoryId(category: {
  id?: string | number | null;
  categoryId?: string | number | null;
}): string | null {
  const raw = category.categoryId ?? category.id;
  if (raw !== undefined && raw !== null && String(raw).length > 0) return String(raw);
  return null;
}

/**
 * Build canonical category URL: /[locale]/category/[id]/[slug]
 * ID is immutable Saleor Global ID, slug is cosmetic Persian (seoTitle → name).
 * Returns null when no ID.
 */
export function categoryHref(
  category: { id?: string | number | null; categoryId?: string | number | null; name: string; seoTitle?: string | null },
  locale?: string,
): string | null {
  const id = resolveCategoryId(category);
  if (!id) return null;
  const slug = buildCategorySlug(category);
  const path = `/category/${encodeURIComponent(id)}/${encodeURIComponent(slug)}`;
  if (!locale) return path;
  return `/${locale}${path}`;
}
