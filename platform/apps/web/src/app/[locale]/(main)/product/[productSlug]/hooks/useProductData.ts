// src/app/(main)/product/[productSlug]/hooks/useProductData.ts
import { useState, useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Product } from "@/shared/types/product";
import type { Variant } from "@/shared/types/variant";
import type { Specification } from "../components/ProductTabs";

export interface ProductInfoForDisplay {
  id: string;
  name: string;
  slug: string;
  description: string;
  fullDescription: string;
  rating: number | null;
  reviewCount: number;
  sku: string;
  category?: string;
  categorySlug?: string;
  brand: string;
  warranty: string;
  features: Array<{ label: string; value: string }>;
  specifications: Specification[];
  usageInstructions: unknown[];
  careInstructions: unknown[];
  images: string[];
  isAvailable: boolean;
  price: number;
  originalPrice: number;
  stock: number;
}

export function useProductData(product: Product | null, productSlug: string) {
  const t = useTranslations("product");
  const variants = useMemo(() => product?.variants || [], [product?.variants]);

  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);

  useEffect(() => {
    if (variants.length) {
      const firstInStock = variants.find((v) => v.quantityAvailable > 0);
      setSelectedVariant(firstInStock || variants[0]);
    } else {
      setSelectedVariant(null);
    }
  }, [variants, productSlug]);

  const productInfoForDisplay = useMemo<ProductInfoForDisplay | null>(() => {
    if (!product) return null;
    const baseStock = (product as any).stock ?? 999;
    const baseInfo: ProductInfoForDisplay = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description || "",
      fullDescription: product.seoDescription || product.description || "",
      rating: product.rating || null,
      reviewCount: product.reviewCount || 0,
      sku: product.externalReference || product.id,
      category: product.category?.name,
      categorySlug: product.category?.slug,
      brand: "Redragon",
      warranty: t('warranty'),
      features: [
        { label: t('connectivity'), value: "Wired" },
        { label: t('interface'), value: "USB" },
        { label: t('lighting'), value: "RGB" },
        { label: t('switchColor'), value: "Blue" },
      ],
      specifications: [],
      usageInstructions: [],
      careInstructions: [],
      images: product.media?.map((img: any) => img.url) || [],
      isAvailable: !!product.isAvailable,
      price: product.pricing?.priceRange?.start?.gross?.amount || 0,
      originalPrice: product.pricing?.priceRange?.stop?.gross?.amount || 0,
      stock: baseStock,
    };

    if (selectedVariant) {
      const variantStock = selectedVariant.quantityAvailable ?? 999;
      return {
        ...baseInfo,
        id: selectedVariant.id,
        name: selectedVariant.name || baseInfo.name,
        price: selectedVariant.pricing?.price?.gross?.amount || baseInfo.price,
        originalPrice: selectedVariant.pricing?.priceUndiscounted?.gross?.amount || baseInfo.originalPrice,
        stock: variantStock,
        images: selectedVariant.media?.length ? selectedVariant.media.map((m: any) => m.url) : baseInfo.images,
        sku: selectedVariant.sku || product.externalReference || product.id,
      };
    }
    return baseInfo;
  }, [product, selectedVariant]);

  const breadcrumbProduct = useMemo(() => ({
    id: productInfoForDisplay?.id || product?.id || "",
    name: productInfoForDisplay?.name || product?.name || "",
    slug: productInfoForDisplay?.slug || product?.slug || "",
    price: productInfoForDisplay?.price || 0,
    thumbnail: productInfoForDisplay?.images?.[0] ? { url: productInfoForDisplay.images[0] } : undefined,
    image: productInfoForDisplay?.images?.[0],
    category: productInfoForDisplay?.category || t('uncategorized'),
    categorySlug: productInfoForDisplay?.categorySlug || "unknown",
  }), [product, productInfoForDisplay]);

  const discountPercent = useMemo(() => {
    if (!productInfoForDisplay) return 0;
    const { price, originalPrice } = productInfoForDisplay;
    return originalPrice > price && price > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
  }, [productInfoForDisplay]);

  const stockStatus = useMemo(() => {
    if (!productInfoForDisplay) return { label: "", color: "", bg: "" };
    const stock = productInfoForDisplay.stock;
    if (stock <= 0) return { label: t('outOfStock'), color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20" };
    if (stock <= 5) return { label: t('onlyLeft', { count: stock }), color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20" };
    return { label: t('inStock'), color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20" };
  }, [productInfoForDisplay]);

  return {
    variants,
    selectedVariant,
    setSelectedVariant,
    productInfoForDisplay,
    breadcrumbProduct,
    discountPercent,
    stockStatus,
  };
}