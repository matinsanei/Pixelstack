import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';
import { fetchProductBySlug } from '@/services/product.api.service';
import type { Metadata } from 'next';
import { ProductSchema } from '@/components/schemas/ProductSchema';
import { BreadcrumbSchema } from '@/components/schemas/BreadcrumbSchema';

// ============================================================================
// NEXT.JS PERFORMANCE OPTIMIZATIONS
// ============================================================================

// ✅ Enable ISR (Incremental Static Regeneration)
export const revalidate = 300; // Revalidate every 5 minutes

// ✅ Allow dynamic params for products not in generateStaticParams
// این محصولات در اولین request به صورت dynamic render می‌شوند
// و سپس cache می‌شوند تا ISR کار کند
export const dynamicParams = true;

// ✅ Generate static params for popular/featured products
// این محصولات در build time pre-render می‌شوند
export async function generateStaticParams() {
  // Skip during build time — API (custom-api) is only available at runtime
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') {
    return [];
  }
  try {
    const API_BASE_URL = process.env.API_BASE_URL;
    
    // فقط محصولات پرفروش/ویژه را pre-render می‌کنیم (20 محصول اول)
    const response = await fetch(`${API_BASE_URL}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first: 20, // فقط 20 محصول برتر
        sortBy: { field: 'CREATED_AT', direction: 'DESC' },
        filter: {},
      }),
      next: { revalidate: 86400 }, // Revalidate daily
    });
    
    if (!response.ok) {
      console.warn('Failed to fetch products for static generation');
      return [];
    }
    
    const data = await response.json();
    const products = data?.data?.products?.edges || [];
    
    return products.map((edge: { node: { slug: string } }) => ({
      productSlug: edge.node.slug,
    }));
  } catch (error) {
    console.error('Error in generateStaticParams:', error);
    return []; // در صورت خطا، هیچ صفحه‌ای pre-render نمی‌شود
  }
}

// ✅ Dynamic Metadata for SEO
export async function generateMetadata({ 
  params 
}: { 
  params: Promise<{ productSlug: string }> 
}): Promise<Metadata> {
  const { productSlug } = await params;
  const product = await fetchProductBySlug(productSlug, 'default-channel');
  
  if (!product) {
    return {
      title: 'محصول یافت نشد',
      description: 'محصول مورد نظر در دسترس نیست'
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
// PAGE COMPONENT
// ============================================================================

export default async function ProductDetailPage({ 
  params 
}: { 
  params: Promise<{ productSlug: string }> 
}) {
  const channelSlug = 'default-channel';
  const { productSlug } = await params;
  
  // 🔥 استفاده از سرویس Enterprise-Grade با caching پیشرفته
  const product = await fetchProductBySlug(productSlug, channelSlug);

  if (!product) {
    notFound();
  }

  // تولید Breadcrumb برای SEO
  const breadcrumbs = [
    { name: 'خانه', url: 'https://pixelstack.cloud' },
    { name: 'محصولات', url: 'https://pixelstack.cloud/products' },
    { name: product.name, url: `https://pixelstack.cloud/product/${productSlug}` },
  ];

  return (
    <>
      {/* ✅ Structured Data for SEO */}
      <ProductSchema 
        product={{
          name: product.name,
          description: product.description || null,
          image: product.image || null,
          price: product.pricing?.priceRange?.start?.gross?.amount || 0,
          currency: 'IRR',
          availability: product.isAvailable ? 'InStock' : 'OutOfStock',
          brand: 'قائم پلاستیک',
        }} 
      />
      <BreadcrumbSchema items={breadcrumbs} />
      
      {/* محتوای اصلی */}
      <ProductDetailClient initialProduct={product} channelSlug={channelSlug} />
    </>
  );
}