import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';
import { fetchProductBySlug } from '@/services/product.api.service';
import type { Metadata } from 'next';

// ============================================================================
// NEXT.JS PERFORMANCE OPTIMIZATIONS
// ============================================================================

// ✅ Enable ISR (Incremental Static Regeneration)
export const revalidate = 300; // Revalidate every 5 minutes

// ✅ Generate static params for popular products (Optional - برای بهترین محصولات)
// export async function generateStaticParams() {
//   // این رو بعداً می‌تونی uncomment کنی و محصولات پرفروش رو pre-render کنی
//   return [
//     { productSlug: 'popular-product-1' },
//     { productSlug: 'popular-product-2' },
//   ];
// }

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

  return <ProductDetailClient initialProduct={product} channelSlug={channelSlug} />;
}