// src/app/(main)/product/[productSlug]/hooks/useProductData.ts
import { useState, useEffect, useMemo, useCallback } from "react";
import { useTranslations } from "next-intl";
import type { Product, ProductAttribute } from "@/shared/types/product";
import type { Variant } from "@/shared/types/variant";
import type { Specification } from "../components/ProductTabs";
import { resolveTaxAmount } from "@/config/pricing";

export interface ProductInfoForDisplay {
  id: string;
  name: string;
  slug: string;
  description: string;
  fullDescription: string | object;
  rating: number | null;
  reviewCount: number;
  sku: string;
  category?: string;
  categorySlug?: string;
  categoryId?: string | number | null;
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
  currency?: string | null;
  stock: number;
  /** Net (excl. tax) price — from API pricing, derived from Saleor tax config */
  netPrice: number;
  /** Gross (incl. tax) price — from API pricing, derived from Saleor tax config */
  grossPrice: number;
  /** Tax info from Saleor's configuration (rate, flags) — never hardcoded */
  tax?: {
    rate?: number | null;
    taxClass?: string | null;
    chargeTaxes?: boolean;
    displayGrossPrices?: boolean;
    pricesEnteredWithTax?: boolean;
  } | null;
  /** Saleor "Show gross prices in storefront" toggle (channel tax config) */
  displayGrossPrices: boolean;
  /** Price shown as the MAIN price (gross when toggle ON, net when OFF) */
  mainPrice: number;
  /** Undiscounted price in the same tax mode as the main price */
  mainOriginalPrice: number;
  /** VAT amount (gross − net), shown only in net display mode */
  taxAmount: number;
  /** True when the VAT breakdown must be rendered (gross display mode + tax applies) */
  showSeparateTax: boolean;
  /** True when now() >= Saleor's available_for_purchase_at — gates add-to-cart */
  isAvailableForPurchase: boolean;
  /** ISO date when purchase becomes available (null = already available) */
  availableForPurchaseAt?: string | null;
  /** Saleor "Limit quantity per checkout" for the selected variant (null = unlimited) */
  maxQuantityPerCheckout?: number | null;
}

export function useProductData(product: Product | null, productId: string) {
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
  }, [variants, productId]);

  // ==========================================================================
  // GENERIC attribute derivation — no dependency on attribute name/type/count.
  // ==========================================================================
  const NON_FEATURE_TYPES = useMemo(
    () =>
      new Set([
        "FILE",
        "REFERENCES",
        "REFERENCE",
        "SINGLE_REFERENCE",
        "RICH_TEXT",
        "PLAIN_TEXT",
      ]),
    []
  );

  const visibleAttributes = useCallback((attrs: ProductAttribute[] | undefined) => {
    return (attrs || []).filter(
      (a) => a.visible !== false && Array.isArray(a.values) && a.values.length > 0
    );
  }, []);

  const toFeatures = useCallback(
    (attrs: ProductAttribute[] | undefined) =>
      visibleAttributes(attrs)
        .filter((a) => !NON_FEATURE_TYPES.has(String(a.type || "").toUpperCase()))
        .slice(0, 6)
        .map((a) => ({
          label: a.name,
          value: a.values.map((v) => v.name).join(", "),
        })),
    [visibleAttributes, NON_FEATURE_TYPES]
  );

  const toSpecifications = useCallback(
    (attrs: ProductAttribute[] | undefined) =>
      visibleAttributes(attrs).map((a) => ({
        label: a.name,
        value: a.values.map((v) => v.name).join(", "),
      })),
    [visibleAttributes]
  );

  const deriveBrand = useCallback(
    (attrs: ProductAttribute[] | undefined) => {
      const candidate = visibleAttributes(attrs).find((a) => {
        const type = String(a.type || "").toUpperCase();
        return (type === "DROPDOWN" || type === "SWATCH") && a.values.length === 1;
      });
      return candidate ? candidate.values[0].name : "";
    },
    [visibleAttributes]
  );

  const productInfoForDisplay = useMemo<ProductInfoForDisplay | null>(() => {
    if (!product) return null;
    const baseStock = (product as any).stock ?? 999;
    const productAttrs = product.attributes || [];
    const variantAttrs = selectedVariant?.attributes || [];

    const baseNet = product.pricing?.net?.amount ?? product.price ?? 0;
    const baseGross = product.pricing?.gross?.amount ?? product.price ?? 0;
    // Compare-at is API-resolved into both tax modes — the storefront never
    // scales prices itself (API is the single source of tax math). The MAIN
    // price and compare-at are always the GROSS (tax-included) amounts.
    const baseOriginalGross =
      product.originalPriceGross ?? product.pricing?.priceRange?.stop?.gross?.amount ?? 0;
    const displayGrossPrices = product.tax?.displayGrossPrices ?? true;
    // A per-variant "Limit quantity per checkout" must NEVER leak to sibling
    // variants without one. The product-level max (highest of the variants) is
    // only a meaningful fallback for single-variant products — otherwise a
    // limit set on one variant would incorrectly cap every other variant.
    const singleVariantLimit =
      variants.length === 1 ? product.quantityLimitPerCustomer ?? null : null;

    const baseInfo: ProductInfoForDisplay = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description || "",
      // Rich EditorJS JSON first (headers/bold/lists), then SEO/plaintext fallbacks.
      fullDescription: product.descriptionRich || product.seoDescription || product.description || "",
      rating: product.rating || null,
      reviewCount: product.reviewCount || 0,
      sku: product.externalReference || product.id,
      category: product.category?.name,
      categorySlug: product.category?.slug,
      categoryId: (product.category as any)?.id ?? null,
      brand: deriveBrand(productAttrs),
      warranty: t('warranty'),
      features: toFeatures(productAttrs),
      specifications: [...toSpecifications(productAttrs), ...toSpecifications(variantAttrs)],
      usageInstructions: [],
      careInstructions: [],
      images: product.media?.map((img: any) => img.url) || [],
      isAvailable: !!product.isAvailable,
      price: product.pricing?.priceRange?.start?.gross?.amount || 0,
      originalPrice: product.pricing?.priceRange?.stop?.gross?.amount || 0,
      currency: product.currency ?? null,
      netPrice: baseNet,
      grossPrice: baseGross,
      tax: product.tax || null,
      displayGrossPrices,
      // The MAIN price is always the GROSS (tax-included / final) amount — the
      // VAT is baked into it. The Saleor toggle only controls whether the
      // net+VAT breakdown box is rendered (see showSeparateTax).
      mainPrice: baseGross,
      mainOriginalPrice: baseOriginalGross,
      taxAmount: resolveTaxAmount(baseNet, baseGross),
      // The VAT breakdown renders ONLY when the Saleor "Show gross prices in
      // storefront" toggle is ON — with the toggle OFF the storefront shows
      // the plain gross (final) price with no tax detail at all.
      showSeparateTax:
        displayGrossPrices &&
        !!product.tax?.chargeTaxes &&
        (product.tax.rate ?? 0) > 0 &&
        resolveTaxAmount(baseNet, baseGross) > 0,
      isAvailableForPurchase: product.isAvailableForPurchase ?? true,
      availableForPurchaseAt: product.availableForPurchaseAt ?? null,
      maxQuantityPerCheckout: singleVariantLimit,
      stock: baseStock,
    };

    if (selectedVariant) {
      const variantStock = selectedVariant.quantityAvailable ?? 999;
      const variantGross = selectedVariant.pricing?.price?.gross?.amount || baseInfo.price;
      // Compare-at is API-resolved into both tax modes (per-variant
      // priceUndiscounted.net/gross); the storefront never scales prices.
      const variantOriginalGross =
        selectedVariant.pricing?.priceUndiscounted?.gross?.amount ?? baseOriginalGross;
      // Selling price net comes straight from the backend's Saleor tax math.
      const variantNet =
        selectedVariant.pricing?.price?.net?.amount ?? variantGross;
      const variantDisplayName = (() => {
        const v = selectedVariant.name?.trim();
        const b = baseInfo.name?.trim() || "";
        if (!v) return b;
        return `${b} ${v}`.trim();
      })();
      return {
        ...baseInfo,
        id: selectedVariant.id,
        name: variantDisplayName,
        price: variantGross,
        originalPrice: variantOriginalGross,
        netPrice: variantNet,
        grossPrice: variantGross,
        mainPrice: variantGross,
        mainOriginalPrice: variantOriginalGross,
        taxAmount: resolveTaxAmount(variantNet, variantGross),
        stock: variantStock,
        maxQuantityPerCheckout:
          selectedVariant.quantityLimitPerCustomer ?? singleVariantLimit,
        images: selectedVariant.media?.length ? selectedVariant.media.map((m: any) => m.url) : baseInfo.images,
        sku: selectedVariant.sku || product.externalReference || product.id,
      };
    }
    return baseInfo;
  }, [product, selectedVariant, deriveBrand, toFeatures, toSpecifications, t]);

  const breadcrumbProduct = useMemo(() => ({
    id: productInfoForDisplay?.id || product?.id || "",
    name: productInfoForDisplay?.name || product?.name || "",
    slug: productInfoForDisplay?.slug || product?.slug || "",
    price: productInfoForDisplay?.price || 0,
    thumbnail: productInfoForDisplay?.images?.[0] ? { url: productInfoForDisplay.images[0] } : undefined,
    image: productInfoForDisplay?.images?.[0],
    category: productInfoForDisplay?.category || t('uncategorized'),
    categorySlug: productInfoForDisplay?.categorySlug || "unknown",
    categoryId: (productInfoForDisplay as any)?.categoryId || (product?.category as any)?.id || null,
    categoryPath:
      product?.category?.path?.map((p: any) => ({ id: p.id, name: p.name, slug: p.slug })) ||
      [],
  }), [product, productInfoForDisplay]);

  const discountPercent = useMemo(() => {
    if (!productInfoForDisplay) return 0;
    const { price, originalPrice } = productInfoForDisplay;
    return originalPrice > price && price > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
  }, [productInfoForDisplay]);

  const stockStatus = useMemo(() => {
    if (!productInfoForDisplay) return { label: "", color: "", bg: "" };
    const stock = productInfoForDisplay.stock;
    if (!productInfoForDisplay.isAvailableForPurchase) {
      return { label: t('comingSoon'), color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20" };
    }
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