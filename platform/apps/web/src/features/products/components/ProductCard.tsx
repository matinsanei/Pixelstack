'use client';

/**
 * Re-export the ProductCard used on product listing pages so that
 * other features (e.g. recommendations, related products) can import
 * from `@/components/product/ProductCard`.
 */
export { default } from '@/app/[locale]/(main)/products/components/ProductCard';
export type { default as ProductCardType } from '@/app/[locale]/(main)/products/components/ProductCard';
