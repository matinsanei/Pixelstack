// src/app/(main)/product/[productSlug]/ProductDetailClient.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense, useTransition } from 'react';
import { useParams } from 'next/navigation';
import Head from 'next/head';
import Icon from '@/shared/ui/AppIcon';
import Button from '@/shared/ui/Button';
import VariantSelectorButtons from './components/VariantSelectorButtons';
import StickyFooter from './components/StickyFooter';
import { Product } from '@/shared/types/product';
import type { Variant } from '@/shared/types/variant';
import type { Specification } from './components/ProductTabs';
import { useCart } from '@/core/providers/CartContext';

// Lazy-loaded components
const ProductImageGallery = React.lazy(() => import('./components/ProductImageGallery'));
const ProductInfo = React.lazy(() => import('./components/ProductInfo'));
const ProductTabs = React.lazy(() => import('./components/ProductTabs'));
const RelatedProducts = React.lazy(() => import('./components/RelatedProducts'));
const BreadcrumbNavigation = React.lazy(() => import('./components/BreadcrumbNavigation'));
const FrequentlyBoughtTogether = React.lazy(() => import('./components/FrequentlyBoughtTogether'));
const YouMayAlsoLike = React.lazy(() => import('./components/YouMayAlsoLike'));

/* ═══════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════ */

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

interface ProductDetailClientProps {
  initialProduct: Product;
  channelSlug: string;
}

/* ═══════════════════════════════════════════════════════════════
   SKELETON LOADERS
   ═══════════════════════════════════════════════════════════════ */

const GallerySkeleton = () => (
  <div className="space-y-3">
    <div className="aspect-square bg-gray-100 rounded-2xl animate-pulse" />
    <div className="flex gap-2">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="w-16 h-16 bg-gray-100 rounded-lg animate-pulse" />
      ))}
    </div>
  </div>
);

/* ═══════════════════════════════════════════════════════════════
   TOAST COMPONENT
   ═══════════════════════════════════════════════════════════════ */

interface ToastData {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'error';
}

const Toast: React.FC<{ toast: ToastData; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  const toneClasses = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800',
  };
  const iconMap: Record<string, string> = { success: 'CheckCircle', error: 'AlertCircle', info: 'Info' };

  return (
    <div
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-5 py-3 rounded-xl border shadow-lg backdrop-blur-sm transition-all duration-300 ${toneClasses[toast.tone]}`}
      role="status"
      aria-live="polite"
    >
      <Icon name={iconMap[toast.tone]} size={18} />
      <span className="text-sm font-medium">{toast.message}</span>
      <button onClick={onDismiss} className="mr-2 opacity-60 hover:opacity-100 transition-opacity">
        <Icon name="X" size={14} />
      </button>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════
   TRUST BADGES
   ═══════════════════════════════════════════════════════════════ */

const TrustBadges: React.FC = () => (
  <div className="grid grid-cols-2 gap-3">
    {[
      { icon: 'Truck', label: 'ارسال سریع', sub: 'ارسال رایگان بالای ۵۰۰ هزار' },
      { icon: 'Shield', label: 'ضمانت اصالت', sub: 'بازگشت ۷ روزه' },
      { icon: 'Headphones', label: 'پشتیبانی ۲۴/۷', sub: 'پاسخگویی آنلاین' },
      { icon: 'CreditCard', label: 'پرداخت امن', sub: 'درگاه‌های معتبر' },
    ].map((badge) => (
      <div
        key={badge.icon}
        className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/80 border border-gray-100 hover:border-gray-200 transition-colors"
      >
        <div className="w-9 h-9 rounded-lg bg-white border border-gray-100 flex items-center justify-center shadow-sm flex-shrink-0">
          <Icon name={badge.icon} size={16} className="text-gray-500" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-gray-700 truncate">{badge.label}</div>
          <div className="text-[10px] text-gray-400 truncate">{badge.sub}</div>
        </div>
      </div>
    ))}
  </div>
);

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */

const ProductDetailClient: React.FC<ProductDetailClientProps> = ({ initialProduct, channelSlug }) => {
  const params = useParams();
  const productSlug = typeof params.productSlug === 'string' ? params.productSlug : '';
  const { addToCart } = useCart();
  const [, startTransition] = useTransition();

  // ── Core State ──
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [product] = useState<Product | null>(initialProduct);
  const [isClient, setIsClient] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [quantity, setQuantity] = useState(1);

  // ── Toast ──
  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'success') => {
    const tid = `${Date.now()}`;
    setToast({ id: tid, message, tone });
    setTimeout(() => setToast((t) => (t && t.id === tid ? null : t)), 4000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // ── Hydration ──
  useEffect(() => { setIsClient(true); }, []);

  // ── Variants ──
  const variants = useMemo(() => product?.variants || [], [product?.variants]);

  useEffect(() => {
    if (variants.length > 0) {
      const first = variants.find((v) => v.quantityAvailable > 0);
      setSelectedVariant(first || variants[0]);
    } else {
      setSelectedVariant(null);
    }
  }, [variants, productSlug]);

  // ── Wishlist ──
  useEffect(() => {
    try {
      if (isClient) {
        const saved = JSON.parse(localStorage.getItem('wishlist') || '[]') as string[];
        setWishlist(Array.isArray(saved) ? saved : []);
      }
    } catch {
      setWishlist([]);
    }
  }, [isClient]);

  // ── Product display data ──
  const productInfoForDisplay = useMemo<ProductInfoForDisplay | null>(() => {
    if (!product) return null;

    const rawStock = (product as unknown as { stock?: number }).stock;
    console.log('🔍 Product Detail - Raw Data:', {
      productName: product.name,
      isAvailable: product.isAvailable,
      rawStock: rawStock,
      stockAfterDefault: rawStock || 0
    });

    const baseInfo: ProductInfoForDisplay = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description || '',
      fullDescription: product.seoDescription || product.description || '',
      rating: product.rating || null,
      reviewCount: product.reviewCount || 0,
      sku: product.externalReference || product.id,
      category: product.category?.name,
      categorySlug: product.category?.slug,
      brand: 'Redragon',
      warranty: '18 ماه گارانتی',
      features: [
        { label: 'نوع رابط', value: 'با سیم' },
        { label: 'اتصال', value: 'USB' },
        { label: 'نورپردازی', value: 'RGB' },
        { label: 'رنگ سوئیچ', value: 'آبی (Blue)' },
      ],
      specifications: [],
      usageInstructions: [],
      careInstructions: [],
      images: product.media?.map((img) => img.url) || [],
      isAvailable: !!product.isAvailable,
      price: product.pricing?.priceRange?.start?.gross?.amount || 0,
      originalPrice: product.pricing?.priceRange?.stop?.gross?.amount || 0,
      stock: rawStock ?? 999, // اگر undefined باشه، به جای 0 از 999 استفاده کن
    };

    console.log('🔍 Product Detail - Base Info:', {
      isAvailable: baseInfo.isAvailable,
      stock: baseInfo.stock,
      willBeDisabled: !baseInfo.isAvailable || baseInfo.stock <= 0
    });

    if (selectedVariant) {
      const variantStock = selectedVariant.quantityAvailable;
      console.log('🔍 Product Detail - Variant Selected:', {
        variantName: selectedVariant.name,
        variantStock: variantStock,
        willBeDisabled: !baseInfo.isAvailable || (variantStock != null && variantStock <= 0)
      });

      return {
        ...baseInfo,
        id: selectedVariant.id,
        name: selectedVariant.name || baseInfo.name,
        price: selectedVariant.pricing?.price?.gross?.amount || baseInfo.price,
        originalPrice: selectedVariant.pricing?.priceUndiscounted?.gross?.amount || baseInfo.originalPrice,
        stock: variantStock ?? 999,
        images:
          selectedVariant.media && selectedVariant.media.length > 0
            ? selectedVariant.media.map((m) => m.url)
            : baseInfo.images,
        sku: selectedVariant.sku || product.externalReference || product.id,
      };
    }

    return baseInfo;
  }, [product, selectedVariant]);

  // ── Breadcrumb data ──
  const breadcrumbProduct = useMemo(
    () => ({
      id: productInfoForDisplay?.id || product?.id || '',
      name: productInfoForDisplay?.name || product?.name || '',
      slug: productInfoForDisplay?.slug || product?.slug || '',
      price: productInfoForDisplay?.price || 0,
      thumbnail: productInfoForDisplay?.images?.[0] ? { url: productInfoForDisplay.images[0] } : undefined,
      image: productInfoForDisplay?.images?.[0],
      category: productInfoForDisplay?.category || 'نامشخص',
      categorySlug: productInfoForDisplay?.categorySlug || 'unknown',
    }),
    [product, productInfoForDisplay],
  );

  // ── Discount ──
  const discountPercent = useMemo(() => {
    if (!productInfoForDisplay) return 0;
    const { price, originalPrice } = productInfoForDisplay;
    if (originalPrice > price && price > 0) {
      return Math.round(((originalPrice - price) / originalPrice) * 100);
    }
    return 0;
  }, [productInfoForDisplay]);

  // ── Handlers ──
  const handleAddToCart = useCallback(
    async (qty: number = 1) => {
      if (!selectedVariant) {
        showToast('لطفاً یک نوع محصول انتخاب کنید', 'info');
        return;
      }

      setIsAddingToCart(true);

      try {
        startTransition(() => {});
        await addToCart(selectedVariant.id, qty, channelSlug);
        showToast('محصول با موفقیت به سبد خرید اضافه شد', 'success');
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'خطای ناشناخته';
        showToast(`خطا: ${message}`, 'error');
      } finally {
        setIsAddingToCart(false);
      }
    },
    [selectedVariant, channelSlug, addToCart, showToast, startTransition],
  );

  const handleAddToWishlist = useCallback(
    (productIdToToggle: string) => {
      setWishlist((prev) => {
        const isIn = prev.includes(productIdToToggle);
        const updated = isIn ? prev.filter((id) => id !== productIdToToggle) : [...prev, productIdToToggle];
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem('wishlist', JSON.stringify(updated));
          }
        } catch { /* noop */ }
        showToast(isIn ? 'از علاقه‌مندی‌ها حذف شد' : 'به علاقه‌مندی‌ها اضافه شد', 'success');
        return updated;
      });
    },
    [showToast],
  );

  const isInWishlist = useMemo(() => !!(product && wishlist.includes(product.id)), [wishlist, product]);

  const handleShare = useCallback(async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({ title: product?.name, url });
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(url);
      showToast('لینک محصول کپی شد', 'info');
    }
  }, [product?.name, showToast]);

  // ── Stock status ──
  const stockStatus = useMemo(() => {
    if (!productInfoForDisplay) return { label: '', color: '', bg: '' };
    const s = productInfoForDisplay.stock;
    if (s <= 0) return { label: 'ناموجود', color: 'text-red-600', bg: 'bg-red-50 border-red-100' };
    if (s <= 5) return { label: `فقط ${s} عدد باقی مانده`, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' };
    return { label: 'موجود در انبار', color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' };
  }, [productInfoForDisplay]);

  /* ────────────────────────────
     NOT FOUND STATE
     ──────────────────────────── */
  if (!product || !productSlug) {
    return (
      <div className="min-h-screen bg-white">
        <div className="flex items-center justify-center py-32">
          <div className="text-center space-y-5 max-w-md mx-auto px-4">
            <div className="w-20 h-20 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto">
              <Icon name="Package" size={32} className="text-gray-300" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">محصول یافت نشد</h1>
            <p className="text-gray-500 text-sm">محصول مورد نظر شما یافت نشد یا ممکن است حذف شده باشد.</p>
            <Button variant="primary" onClick={() => window.location.assign('/products')} className="mt-4">
              بازگشت به فروشگاه
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* ────────────────────────────
     MAIN RENDER
     ──────────────────────────── */
  return (
    <div className="min-h-screen bg-white">
      {/* ── Meta ── */}
      <Head>
        <title>{productInfoForDisplay?.name || product.name} | PixelStack</title>
        <meta name="description" content={product.seoDescription || product.description} />
        {productInfoForDisplay?.images?.[0] && (
          <link rel="preload" href={productInfoForDisplay.images[0]} as="image" />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org/',
              '@type': 'Product',
              name: product.name,
              image: productInfoForDisplay?.images || [],
              description: product.seoDescription || product.description || '',
              sku: product.externalReference || product.id,
              offers: {
                '@type': 'Offer',
                priceCurrency: 'IRR',
                price: productInfoForDisplay?.price || 0,
                availability: product.isAvailable
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
                url: `${process.env.NEXT_PUBLIC_BASE_URL || ''}/product/${product.slug}`,
              },
            }),
          }}
        />
      </Head>


      {/* ── Toast ── */}
      {toast && <Toast toast={toast} onDismiss={dismissToast} />}

      {/* ═══════════════════════════════════════════════
         MAIN CONTENT
         ═══════════════════════════════════════════════ */}
      <main className="pt-4 pb-32 sm:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <Suspense fallback={<div className="h-4 w-48 bg-gray-100 rounded animate-pulse mb-6" />}>
            <BreadcrumbNavigation product={breadcrumbProduct} />
          </Suspense>

          {/* ── Product Hero Grid ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            {/* LEFT: Image Gallery */}
            <div className="lg:col-span-7">
              <Suspense fallback={<GallerySkeleton />}>
                {productInfoForDisplay && (
                  <ProductImageGallery
                    images={productInfoForDisplay.images}
                    productName={productInfoForDisplay.name}
                  />
                )}
              </Suspense>
            </div>

            {/* RIGHT: Product Details */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-6 space-y-5">
                {/* Category + SKU row */}
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  {productInfoForDisplay?.category && (
                    <span className="px-2.5 py-1 rounded-md bg-gray-50 border border-gray-100 text-gray-500 font-medium">
                      {productInfoForDisplay.category}
                    </span>
                  )}
                  <span className="text-gray-200">|</span>
                  <span>کد: {productInfoForDisplay?.sku?.slice(0, 8)}</span>
                </div>

                {/* Product Name */}
                <h1 className="text-2xl sm:text-[28px] font-bold text-gray-900 leading-snug">
                  {product.name}
                </h1>

                {/* Rating */}
                {productInfoForDisplay?.rating != null && productInfoForDisplay.rating > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Icon
                          key={i}
                          name="Star"
                          size={14}
                          className={
                            i < Math.round(productInfoForDisplay.rating || 0)
                              ? 'text-amber-400'
                              : 'text-gray-200'
                          }
                        />
                      ))}
                    </div>
                    <span className="text-sm text-gray-500">
                      {productInfoForDisplay.rating} از ۵
                      <span className="text-gray-200 mx-1.5">·</span>
                      {productInfoForDisplay.reviewCount} نظر
                    </span>
                  </div>
                )}

                {/* Divider */}
                <div className="h-px bg-gray-100" />

                {/* Pricing Block */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    {discountPercent > 0 && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-bold">
                        {discountPercent}% تخفیف
                      </span>
                    )}
                    {discountPercent > 0 && productInfoForDisplay && (
                      <span className="text-sm text-gray-400 line-through">
                        {productInfoForDisplay.originalPrice.toLocaleString('fa-IR')} تومان
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-gray-900">
                      {productInfoForDisplay?.price?.toLocaleString('fa-IR')}
                    </span>
                    <span className="text-sm text-gray-400 font-medium">تومان</span>
                  </div>
                </div>

                {/* Stock Status Badge */}
                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border ${stockStatus.bg} ${stockStatus.color}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${productInfoForDisplay && productInfoForDisplay.stock > 0 ? 'bg-emerald-500' : 'bg-red-500'} animate-pulse`} />
                  {stockStatus.label}
                </div>

                {/* Divider */}
                <div className="h-px bg-gray-100" />

                {/* Variant Selector */}
                {variants.length > 0 && (
                  <VariantSelectorButtons
                    variants={variants}
                    onSelect={setSelectedVariant}
                    selectedVariantId={selectedVariant?.id}
                  />
                )}

                {/* Quantity + Add to Cart */}
                <div className="space-y-4">
                  {/* Quantity Selector */}
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 font-medium">تعداد:</span>
                    <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white">
                      <button
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                        disabled={quantity <= 1}
                      >
                        <Icon name="Minus" size={14} />
                      </button>
                      <span className="w-12 h-10 flex items-center justify-center text-sm font-bold text-gray-800 border-x border-gray-200 bg-gray-50/50">
                        {quantity}
                      </span>
                      <button
                        onClick={() => setQuantity((q) => Math.min(productInfoForDisplay?.stock || 99, q + 1))}
                        className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                      >
                        <Icon name="Plus" size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Primary CTA */}
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => handleAddToCart(quantity)}
                    disabled={isAddingToCart || !productInfoForDisplay?.isAvailable || (productInfoForDisplay?.stock || 0) <= 0}
                    loading={isAddingToCart}
                    iconName="ShoppingCart"
                    iconPosition="right"
                    className="!rounded-xl !py-3.5 !text-base !font-bold shadow-lg shadow-primary-500/20 hover:shadow-primary-500/30 transition-all"
                  >
                    {!productInfoForDisplay?.isAvailable || (productInfoForDisplay?.stock || 0) <= 0
                      ? 'ناموجود'
                      : 'افزودن به سبد خرید'}
                  </Button>

                  {/* Secondary Actions Row */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAddToWishlist(product.id)}
                      className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                        isInWishlist
                          ? 'bg-pink-50 text-pink-600 border-pink-200 hover:bg-pink-100'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <Icon name="Heart" size={16} />
                      <span>{isInWishlist ? 'در علاقه‌مندی‌ها' : 'علاقه‌مندی'}</span>
                    </button>

                    <button
                      onClick={handleShare}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white text-gray-600 border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all"
                    >
                      <Icon name="Share2" size={16} />
                      <span>اشتراک‌گذاری</span>
                    </button>
                  </div>
                </div>

                {/* Divider */}
                <div className="h-px bg-gray-100" />

                {/* Quick Features */}
                {productInfoForDisplay && productInfoForDisplay.features.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-800">ویژگی‌های کلیدی</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {productInfoForDisplay.features.map((f) => (
                        <div key={f.label} className="flex items-start gap-2 text-xs text-gray-600 bg-gray-50/80 rounded-lg px-3 py-2.5 border border-gray-100">
                          <Icon name="Check" size={12} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span><strong className="text-gray-700">{f.label}:</strong> {f.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Trust Badges */}
                <TrustBadges />

                {/* Warranty & Brand Info */}
                <div className="flex items-center gap-4 p-3 rounded-xl bg-gradient-to-l from-gray-50 to-white border border-gray-100">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <Icon name="Shield" size={14} className="text-blue-500" />
                    <span>{productInfoForDisplay?.warranty}</span>
                  </div>
                  <div className="w-px h-4 bg-gray-200" />
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <Icon name="Award" size={14} className="text-amber-500" />
                    <span>برند: {productInfoForDisplay?.brand}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════
             PRODUCT DETAILS TABS
             ═══════════════════════════════════════ */}
          <div className="mt-16">
            <Suspense fallback={<div className="h-64 bg-gray-50 rounded-2xl animate-pulse" />}>
              {productInfoForDisplay && <ProductTabs product={productInfoForDisplay} />}
            </Suspense>
          </div>

          {/* ═══════════════════════════════════════
             PRODUCT INFO (hidden on desktop, visible on mobile after tabs)
             ═══════════════════════════════════════ */}
          <div className="mt-8 lg:hidden">
            <Suspense fallback={<div className="h-24 bg-gray-50 rounded-xl animate-pulse" />}>
              {productInfoForDisplay && (
                <ProductInfo
                  product={productInfoForDisplay}
                  onAddToCart={() => handleAddToCart(quantity)}
                  onAddToWishlist={() => handleAddToWishlist(product.id)}
                  isInWishlist={isInWishlist}
                  isLoading={isAddingToCart}
                />
              )}
            </Suspense>
          </div>

          {/* ═══════════════════════════════════════
             RECOMMENDATIONS
             ═══════════════════════════════════════ */}
          <div className="mt-20 space-y-16">
            <Suspense fallback={<div className="h-48 bg-gray-50 rounded-2xl animate-pulse" />}>
              <RelatedProducts productId={product.id} />
            </Suspense>
            <Suspense fallback={<div className="h-48 bg-gray-50 rounded-2xl animate-pulse" />}>
              <FrequentlyBoughtTogether productId={product.id} />
            </Suspense>
            <Suspense fallback={<div className="h-48 bg-gray-50 rounded-2xl animate-pulse" />}>
              <YouMayAlsoLike productId={product.id} />
            </Suspense>
          </div>
        </div>
      </main>

      {/* ── Sticky Footer (Mobile) ── */}
      {productInfoForDisplay && (
        <StickyFooter
          price={productInfoForDisplay.price.toLocaleString('fa-IR') + ' تومان'}
          originalPrice={discountPercent > 0 ? productInfoForDisplay.originalPrice.toLocaleString('fa-IR') + ' تومان' : undefined}
          discountPercent={discountPercent > 0 ? discountPercent : undefined}
          onAddToCart={() => handleAddToCart(quantity)}
          loading={isAddingToCart}
          isAvailable={productInfoForDisplay.isAvailable && productInfoForDisplay.stock > 0}
        />
      )}
    </div>
  );
};

export default ProductDetailClient;
