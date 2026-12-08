// src/app/(main)/product/[id]/page.tsx
// Legacy single-segment route — preserves old `/product/{slug}` links by
// 301-redirecting to the canonical `/product/[id]/[slug]` form.
// The `id` segment here is a misnomer by necessity: sibling dynamic segments
// must share a param name, and the canonical route already uses `[id]` for its
// first level. This page accepts EITHER a Saleor Global ID or an old slug —
// the service auto-detects which (global id decodes, otherwise slug lookup).
// (No generateMetadata: this page always redirects before rendering.)

import { notFound, permanentRedirect } from 'next/navigation';
import { fetchProductBySlug } from '@/features/products/services/product.api.service';
import { getShopProfile } from '@/lib/shop';
import { buildProductSlug } from '@/shared/utils/product-url';

export default async function LegacyProductRedirectPage({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const { id, locale } = await params;

  // Resolve the product by its Saleor Global ID or legacy slug, then redirect
  // to the canonical id-based URL. New link sites always point at the
  // canonical form, so this only serves stale/legacy links.
  // Shop-scoped: stale links on shop B must resolve in shop B's catalog.
  const shop = await getShopProfile().catch(() => null);
  const product = await fetchProductBySlug(
    id,
    shop?.channelSlug || 'default-channel',
    shop?.id,
  );

  if (!product) {
    notFound();
  }

  const canonicalId = product.globalId || String(product.id);

  permanentRedirect(
    `/${locale}/product/${encodeURIComponent(canonicalId)}/${encodeURIComponent(buildProductSlug(product))}`,
  );
}