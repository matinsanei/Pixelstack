import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';
import { fetchProductBySlug } from '@/features/products/services/product.api.service';
import type { Metadata } from 'next';
import { ProductSchema } from '@/shared/seo/schemas/ProductSchema';
import { BreadcrumbSchema } from '@/shared/seo/schemas/BreadcrumbSchema';

// ============================================================================
// NEXT.JS PERFORMANCE CONFIGURATION
// ============================================================================

// Force dynamic rendering to avoid static/dynamic conflicts (headers issue)
export const dynamic = 'force-dynamic';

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

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'The requested product is not available.',
    };
  }

  return {
    title: product.name,
    description: product.seoDescription || product.description || product.name,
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

  // Fetch product using the platform service layer (with caching)
  const product = await fetchProductBySlug(productSlug, channelSlug);

  if (!product) {
    notFound();
  }

  // SEO breadcrumb structure
  const breadcrumbs = [
    { name: 'Home', url: 'https://pixelstack.cloud' },
    { name: 'Products', url: 'https://pixelstack.cloud/products' },
    { name: product.name, url: `https://pixelstack.cloud/product/${productSlug}` },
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
      <ProductDetailClient initialProduct={product} channelSlug={channelSlug} />
    </>
  );
}