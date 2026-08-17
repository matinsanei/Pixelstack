// src/app/(main)/product/[slug]/page.tsx
// Legacy single-segment route — preserves old `/product/{slug}` links by
// 301-redirecting to the canonical `/product/[id]/[slug]` form.
// (No generateMetadata: this page always redirects before rendering.)

import { notFound, permanentRedirect } from 'next/navigation';
import { fetchProductBySlug } from '@/features/products/services/product.api.service';
import { buildProductSlug } from '@/shared/utils/product-url';

export default async function LegacyProductRedirectPage({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug, locale } = await params;

  // Resolve the product by its Saleor slug, then redirect to the canonical
  // id-based URL. New link sites always point at the canonical form, so this
  // only serves stale/legacy links.
  const product = await fetchProductBySlug(slug, 'default-channel');

  if (!product) {
    notFound();
  }

  const id = product.globalId || String(product.id);

  permanentRedirect(
    `/${locale}/product/${encodeURIComponent(id)}/${encodeURIComponent(buildProductSlug(product))}`,
  );
}