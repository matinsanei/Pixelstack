import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';
import { fetchProductBySlug } from '@/features/products/services/product.api.service';
import type { Metadata } from 'next';
import { ProductSchema } from '@/shared/seo/schemas/ProductSchema';
import { BreadcrumbSchema } from '@/shared/seo/schemas/BreadcrumbSchema';

// ============================================================================
// NEXT.JS PERFORMANCE CONFIGURATION
// ============================================================================

// Enable ISR (Incremental Static Regeneration)
export const revalidate = 300; // Revalidate every 5 minutes

// Allow dynamic params for products not generated at build time.
// These pages are rendered on the first request and cached afterward.
export const dynamicParams = true;

// Pre-render a subset of products at build time (popular or recently created)
export async function generateStaticParams() {
  // Skip during build phase — API is only reachable at runtime
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') {
    return [];
  }

  try {
    const API_BASE_URL = process.env.API_BASE_URL;

    // Pre-render only a limited set of products (top 20)
    const response = await fetch(`${API_BASE_URL}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first: 20,
        sortBy: { field: 'CREATED_AT', direction: 'DESC' },
        filter: {},
      }),
      next: { revalidate: 86400 }, // Refresh list daily
    });

    if (!response.ok) {
      console.warn('Static generation: product fetch failed');
      return [];
    }

    const data = await response.json();
    const products = data?.data?.products?.edges || [];

    return products.map((edge: { node: { slug: string } }) => ({
      productSlug: edge.node.slug,
    }));
  } catch (error) {
    console.error('generateStaticParams error:', error);
    return [];
  }
}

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
