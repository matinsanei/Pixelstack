import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';
import { Product } from '@/types/product';

async function fetchProduct(productSlug: string, channelSlug: string): Promise<Product | null> {
  try {
    // Fix: Use the correct API endpoint for product details
    // The cart routes are mounted at /api, so the full path is /api/products/:slug
    // Note: Next.js already decodes the slug parameter, so no need to encode again
    const apiUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/products/${productSlug}?channel=${channelSlug}`;

    // لاگ برای دیباگ کردن آدرس نهایی
    console.log("🟡 Attempting to fetch product from URL:", apiUrl);
    console.log("🟡 Raw productSlug:", productSlug);

    const response = await fetch(
      apiUrl,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store', // Ensure fresh data
      }
    );

    if (!response.ok) {
      console.error(`API Error: Received status ${response.status} for URL: ${apiUrl}`);
      if (response.status === 404) {
        console.error(`Product not found: ${productSlug}`);
        return null;
      }
      throw new Error(`Failed to fetch product details: ${response.status}`);
    }

    const data = await response.json();
    console.log('[ProductDetailPage] Product fetched successfully:', {
      productId: data.id,
      productName: data.name,
    });
    
    // تبدیل پاسخ API به اینترفیس Product
    const product: Product = {
      id: data.id,
      name: data.name,
      slug: data.slug,
      price: data.pricing?.priceRange?.start?.gross?.amount || 0,
      image: data.media?.[0]?.url,
      description: data.description,
      seoDescription: data.seoDescription,
      rating: data.rating,
      reviewCount: data.reviewCount,
      externalReference: data.externalReference,
      category: data.category ? { name: data.category.name, slug: data.category.slug } : undefined,
      pricing: data.pricing,
      isAvailable: data.isAvailable,
      media: data.media,
      variants: data.variants,
    };

    return product;
  } catch (err: unknown) {
    let errorMessage = 'An unknown error occurred';
    if (err instanceof Error) {
      errorMessage = err.message;
    }
    
    console.error('[ProductDetailPage] Error fetching product:', {
      error: errorMessage,
      productSlug,
      channelSlug,
    });
    return null;
  }
}

export default async function ProductDetailPage({ params }: { params: Promise<{ productSlug: string }> }) {
  const channelSlug = 'default-channel';
  const { productSlug } = await params;
  const product = await fetchProduct(productSlug, channelSlug);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient initialProduct={product} channelSlug={channelSlug} />;
}