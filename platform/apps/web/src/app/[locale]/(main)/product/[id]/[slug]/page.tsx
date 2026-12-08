// src/app/(main)/product/[id]/[slug]/page.tsx

import { notFound, permanentRedirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import ProductDetailClient from './ProductDetailClient';
import { fetchProductByGlobalId } from '@/features/products/services/product.api.service';
import { buildProductSlug } from '@/shared/utils/product-url';
import type { Metadata } from 'next';
import { ProductSchema } from '@/shared/seo/schemas/ProductSchema';
import { BreadcrumbSchema } from '@/shared/seo/schemas/BreadcrumbSchema';
import { CURRENCY } from '@/config/currency';
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { fetchProductLayoutForPreview } from "@/lib/draft-helpers";
import { logger } from "@/lib/logger";
import { getShopProfile } from "@/lib/shop";
import { apiFetch } from "@/lib/shop-fetch";

// ============================================================================
// NEXT.JS PERFORMANCE CONFIGURATION
// ============================================================================

// ISR: cache product pages for 5 minutes (products change less frequently)
export const revalidate = 300;

// ============================================================================
// API BASE URL (server/client aware)
// ============================================================================
const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || '';

// ============================================================================
// SEO METADATA GENERATION
// ============================================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; slug?: string; locale: string }>;
}): Promise<Metadata> {
  const { id, slug: slugParam, locale } = await params;

  // Catalog-mode shops: metadata from the catalog item (no Saleor).
  const shop = await getShopProfile().catch(() => null);
  if (shop?.mode === 'catalog') {
    const { fetchCatalogItem } = await import('@/features/catalog/catalog.api.service');
    const item = await fetchCatalogItem(decodeURIComponent(slugParam || id), {
      locale,
      channelSlug: shop.channelSlug,
    }).catch(() => null);
    if (!item) return { title: 'Not Found' };
    return {
      title: item.name,
      description: item.description || item.name,
      openGraph: {
        title: item.name,
        description: item.description || '',
        images: item.image ? [{ url: item.image }] : [],
        type: 'website',
      },
    };
  }

  // The product is resolved ONLY by the immutable Saleor Global ID —
  // in the CURRENT shop's channel (a hardcoded channel would leak shop A's
  // catalog/prices into shop B's metadata).
  const product = await fetchProductByGlobalId(
    id,
    shop?.channelSlug || 'default-channel',
    shop?.id,
  );
  const siteUrl = process.env.NEXT_PUBLIC_BASE_URL || '';

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'The requested product is not available.',
    };
  }

  const canonicalSlug = buildProductSlug(product);
  const canonical = `${siteUrl}/${locale}/product/${encodeURIComponent(id)}/${encodeURIComponent(canonicalSlug)}`;

  return {
    title: product.name,
    description: product.seoDescription || product.description || product.name,
    alternates: {
      canonical,
    },
    openGraph: {
      title: product.name,
      description: product.seoDescription || product.description || '',
      images: product.image ? [{ url: product.image }] : [],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description: product.seoDescription || product.description || '',
      images: product.image ? [product.image] : [],
    },
  };
}

// ============================================================================
// PRODUCT DETAIL PAGE — SEO GUARD
// ============================================================================

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; slug: string; locale: string }>;
  searchParams?: Promise<{ t?: string; exp?: string; sig?: string }>;
}) {
  const { id, slug: urlSlug, locale } = await params;
  const t = await getTranslations('product');

  // Catalog-mode shops: showcase detail without commerce (no Saleor).
  const shop = await getShopProfile().catch(() => null);
  // Shop-scoped channel (never hardcoded — see metadata function above).
  const channelSlug = shop?.channelSlug || 'default-channel';
  if (shop?.mode === 'catalog') {
    const { fetchCatalogItem } = await import('@/features/catalog/catalog.api.service');
    const { CatalogDetail } = await import('@/features/catalog/components');
    let itemSlug = urlSlug;
    try {
      itemSlug = decodeURIComponent(urlSlug);
    } catch {
      /* compare raw */
    }
    const item = await fetchCatalogItem(itemSlug, {
      locale,
      channelSlug: shop.channelSlug,
    }).catch(() => null);
    if (!item) {
      notFound();
    }
    return (
      <div className="min-h-screen bg-white dark:bg-gray-950">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <CatalogDetail item={item} brandName={shop.brand.name} />
        </div>
      </div>
    );
  }

  // Fetch product using the platform service layer (with caching).
  // [id] (Saleor Global ID) is the single source of truth.
  const product = await fetchProductByGlobalId(id, channelSlug, shop?.id);

  if (!product) {
    notFound();
  }

  // --------------------------------------------------------------------------
  // SEO guard: canonical URL is /product/[id]/[standard-slug].
  // The slug segment is cosmetic (readability/SEO only) and is derived from
  // seoTitle → name. Any mismatch with the requested slug gets a 301 to the
  // canonical form, which collapses duplicated URLs into one ranking target.
  //
  // NOTE: Next may deliver the dynamic param percent-encoded (proxies/CDN
  // preserve the raw path, e.g. %D9%84... instead of the decoded variant,
  // depending on the request. Normalize BEFORE comparing — otherwise a
  // canonical URL with an encoded Persian slug self-redirects (meta-refresh
  // loop) because the encoded string never equals the decoded standard slug.
  // --------------------------------------------------------------------------
  const standardSlug = buildProductSlug(product);

  let normalizedUrlSlug = urlSlug;
  try {
    normalizedUrlSlug = decodeURIComponent(urlSlug);
  } catch {
    // Malformed percent-encoding — compare the raw value as-is.
  }

  if (normalizedUrlSlug !== standardSlug) {
    permanentRedirect(
      `/${locale}/product/${encodeURIComponent(id)}/${encodeURIComponent(standardSlug)}`,
    );
  }

  // ⭐ Fetch CMS dynamic blocks for this product (preview-aware)
  let additionalBlocks: any[] = [];
  const previewSp = (await searchParams) || {};
  const previewProof = {
    t: Array.isArray(previewSp.t) ? previewSp.t[0] : previewSp.t,
    exp: Array.isArray(previewSp.exp) ? previewSp.exp[0] : previewSp.exp,
    sig: Array.isArray(previewSp.sig) ? previewSp.sig[0] : previewSp.sig,
  };
  const previewBlocks = await fetchProductLayoutForPreview(product.slug, previewProof);
  if (previewBlocks) {
    additionalBlocks = await enrichLayoutWithArtemisCode(previewBlocks);
  } else {
    try {
      const layoutUrl = `${API_BASE_URL}/api/layout/product/${product.slug}`;
      const res = await apiFetch(layoutUrl, { next: { revalidate: 300 } });
      if (res.ok) {
        const baseLayout = await res.json();
        additionalBlocks = await enrichLayoutWithArtemisCode(baseLayout);
      }
    } catch (error) {
      logger.error('Failed to fetch product layout', error);
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_BASE_URL || '';

  // SEO breadcrumb structure
  const breadcrumbs = [
    { name: t('home'), url: siteUrl },
    { name: t('products'), url: `${siteUrl}/${locale}/products` },
    {
      name: product.name,
      url: `${siteUrl}/${locale}/product/${id}/${encodeURIComponent(standardSlug)}`,
    },
  ];

  return (
    <>
      {/* Structured data for search engines */}
      <ProductSchema
        product={{
          name: product.name,
          description: product.description || null,
          image: product.image || null,
          price: product.pricing?.priceRange?.start?.gross?.amount || 0,
          currency: product.pricing?.currency || CURRENCY.sourceCode,
          availability: product.isAvailable ? 'InStock' : 'OutOfStock',
          brand: 'PixelStack Platform',
        }}
      />

      <BreadcrumbSchema items={breadcrumbs} />

      {/* Main product view */}
      <ProductDetailClient
        initialProduct={product}
        channelSlug={channelSlug}
        additionalBlocks={additionalBlocks}
      />
    </>
  );
}
