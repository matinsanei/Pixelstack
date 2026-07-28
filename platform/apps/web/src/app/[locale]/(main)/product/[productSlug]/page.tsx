// src/app/(main)/product/[productSlug]/page.tsx

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import ProductDetailClient from './ProductDetailClient';
import { fetchProductBySlug } from '@/features/products/services/product.api.service';
import type { Metadata } from 'next';
import { ProductSchema } from '@/shared/seo/schemas/ProductSchema';
import { BreadcrumbSchema } from '@/shared/seo/schemas/BreadcrumbSchema';
import { enrichLayoutWithArtemisCode } from "@/modules/artemis/orchestration/layout-enricher";
import { fetchProductLayoutForPreview } from "@/lib/draft-helpers";
import { logger } from "@/lib/logger";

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
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud";

// ============================================================================
// SEO METADATA GENERATION
// ============================================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ productSlug: string }>;
}): Promise<Metadata> {
  const { productSlug } = await params;
  const product = await fetchProductBySlug(productSlug, 'default-channel');
  const siteUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'https://pixelstack.cloud';

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'The requested product is not available.',
    };
  }

  return {
    title: product.name,
    description: product.seoDescription || product.description || product.name,
    alternates: {
      canonical: `${siteUrl}/product/${productSlug}`,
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
// PRODUCT DETAIL PAGE
// ============================================================================

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ productSlug: string }>;
}) {
  const channelSlug = 'default-channel';
  const { productSlug } = await params;
  const t = await getTranslations('product');

  // Fetch product using the platform service layer (with caching)
  const product = await fetchProductBySlug(productSlug, channelSlug);

  if (!product) {
    notFound();
  }

  // ⭐ NEW: Fetch CMS dynamic blocks for this product (preview-aware)
  let additionalBlocks: any[] = [];
  const previewBlocks = await fetchProductLayoutForPreview(productSlug);
  if (previewBlocks) {
    additionalBlocks = await enrichLayoutWithArtemisCode(previewBlocks);
  } else {
    try {
      const layoutUrl = `${API_BASE_URL}/api/layout/product/${productSlug}`;
      const res = await fetch(layoutUrl, { next: { revalidate: 300 } });
      if (res.ok) {
        const baseLayout = await res.json();
        additionalBlocks = await enrichLayoutWithArtemisCode(baseLayout);
      }
    } catch (error) {
      logger.error('Failed to fetch product layout', error);
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'https://pixelstack.cloud';

  // SEO breadcrumb structure
  const breadcrumbs = [
    { name: t('home'), url: siteUrl },
    { name: t('products'), url: `${siteUrl}/products` },
    { name: product.name, url: `${siteUrl}/product/${productSlug}` },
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
          currency: 'IRR',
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