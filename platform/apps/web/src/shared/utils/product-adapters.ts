import type { Product } from '@/shared/types/product';

/**
 * Shape expected by the ProductCard component.
 */
export interface ProductCardProduct {
  id: string;
  name: string;
  slug?: string;
  globalId?: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  isAvailable?: boolean;
  stock?: number;
  brand?: string;
}

/**
 * Convert a Product (from recommendation APIs, etc.) into the
 * lighter shape consumed by <ProductCard />.
 */
export function convertToProductCardProduct(product: Product): ProductCardProduct {
  return {
    id: product.id,
    globalId: product.globalId,
    name: product.name,
    slug: product.slug,
    image:
      product.thumbnail?.url ??
      product.media?.[0]?.url ??
      product.image,
    price: product.price,
    originalPrice: product.originalPrice,
    rating: product.rating ?? undefined,
    isAvailable: product.isAvailable,
    stock: product.stock,
    brand: product.category?.name,
  };
}
