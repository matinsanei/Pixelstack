// src/app/(main)/product/[productSlug]/ProductDetailClient.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense, useTransition, useRef } from "react";
import { useParams } from "next/navigation";
import Head from "next/head";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import Button from "@/shared/ui/Button";
import VariantSelectorButtons from "./components/VariantSelectorButtons";
import StickyFooter from "./components/StickyFooter";
import { Product } from "@/shared/types/product";
import type { Variant } from "@/shared/types/variant";
import type { Specification } from "./components/ProductTabs";
import { useCart } from "@/core/providers/CartContext";

// Lazy-loaded components
const ProductImageGallery = React.lazy(() => import('./components/ProductImageGallery'));
const ProductInfo = React.lazy(() => import('./components/ProductInfo'));
const ProductTabs = React.lazy(() => import('./components/ProductTabs'));
const RelatedProducts = React.lazy(() => import('./components/RelatedProducts'));
const BreadcrumbNavigation = React.lazy(() => import('./components/BreadcrumbNavigation'));
const FrequentlyBoughtTogether = React.lazy(() => import('./components/FrequentlyBoughtTogether'));
const YouMayAlsoLike = React.lazy(() => import('./components/YouMayAlsoLike'));

/* -----------------------------------------------------------------------------
   TYPES
----------------------------------------------------------------------------- */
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

/* -----------------------------------------------------------------------------
   SKELETON LOADERS (clean & consistent)
----------------------------------------------------------------------------- */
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

const DetailSkeleton = () => (
  <div className="space-y-6">
    <div className="h-8 w-3/4 bg-gray-100 rounded animate-pulse" />
    <div className="h-4 w-1/2 bg-gray-100 rounded animate-pulse" />
    <div className="h-px bg-gray-100" />
    <div className="h-12 w-40 bg-gray-100 rounded animate-pulse" />
    <div className="h-px bg-gray-100" />
    <div className="space-y-2">
      <div className="h-10 bg-gray-100 rounded animate-pulse" />
      <div className="h-10 bg-gray-100 rounded animate-pulse" />
    </div>
  </div>
);

/* -----------------------------------------------------------------------------
   LIGHTBOX COMPONENT (full-featured image gallery)
----------------------------------------------------------------------------- */
/* -----------------------------------------------------------------------------
   LIGHTBOX COMPONENT with Enterprise-grade Animations
   - Smooth fade & scale transitions
   - Image crossfade on navigation
   - Touch swipe support for mobile
   - Focus trap & accessibility
   - GPU-accelerated animations
----------------------------------------------------------------------------- */
/* -----------------------------------------------------------------------------
   LIGHTBOX COMPONENT with Opening & Closing Animations
----------------------------------------------------------------------------- */
interface LightboxProps {
  images: string[];
  initialIndex: number;
  onClose: () => void;
}

const Lightbox: React.FC<LightboxProps> = ({ images, initialIndex, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  const [isOpening, setIsOpening] = useState(true); // <-- برای انیمیشن باز شدن
  const [isImageTransitioning, setIsImageTransitioning] = useState(false);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  // انیمیشن باز شدن: بعد از mount، state را false می‌کنیم تا کلاس‌ها عوض شوند
  useEffect(() => {
    // استفاده از requestAnimationFrame برای اطمینان از اعمال transition
    const raf = requestAnimationFrame(() => {
      setIsOpening(false);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const closeWithAnimation = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 300); // مطابق با duration انیمیشن
  }, [onClose]);

  const goPrev = useCallback(() => {
    if (isImageTransitioning) return;
    setIsImageTransitioning(true);
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
    setTimeout(() => setIsImageTransitioning(false), 250);
  }, [images.length, isImageTransitioning]);

  const goNext = useCallback(() => {
    if (isImageTransitioning) return;
    setIsImageTransitioning(true);
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
    setTimeout(() => setIsImageTransitioning(false), 250);
  }, [images.length, isImageTransitioning]);

  // کیبورد
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWithAnimation();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeWithAnimation, goPrev, goNext]);

  // قفل اسکرول بدنه
  useEffect(() => {
    document.body.style.overflow = "hidden";
    document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
    return () => {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, []);

  // سوآپ لمسی
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return;
    const deltaX = e.changedTouches[0].clientX - touchStart.x;
    const deltaY = e.changedTouches[0].clientY - touchStart.y;
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 50) {
      if (deltaX > 0) goPrev();
      else goNext();
    }
    setTouchStart(null);
  };

  // تعیین کلاس‌های انیمیشن برای کانتینر اصلی
  const getContainerClasses = () => {
    if (isOpening || isClosing) {
      return "scale-95 opacity-0";
    }
    return "scale-100 opacity-100";
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center will-change-transform ${
        isClosing ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Image lightbox"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Backdrop با انیمیشن باز/بسته */}
      <div
        className={`absolute inset-0 bg-black/85 backdrop-blur-lg transition-all duration-300 ease-out ${
          isOpening || isClosing ? "opacity-0" : "opacity-100"
        }`}
        onClick={closeWithAnimation}
      />

      {/* کانتینر اصلی محتوا (عکس و دکمه‌ها) */}
      <div
        className={`relative w-[90vw] h-[90vh] transition-all duration-300 ease-[cubic-bezier(0.2,0.9,0.4,1.1)] will-change-transform ${getContainerClasses()}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* دکمه بستن */}
        <button
          className="absolute -top-12 right-0 text-white p-2 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500"
          onClick={closeWithAnimation}
          aria-label="Close"
        >
          <Icon name="X" size={24} />
        </button>

        {/* دکمه‌های ناوبری (فقط دسکتاپ) */}
        {images.length > 1 && (
          <>
            <button
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500 hidden sm:flex items-center justify-center"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="Previous image"
            >
              <Icon name="ChevronLeft" size={28} />
            </button>
            <button
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500 hidden sm:flex items-center justify-center"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="Next image"
            >
              <Icon name="ChevronRight" size={28} />
            </button>
          </>
        )}

        {/* محفظه عکس با ابعاد ثابت */}
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-2xl">
          {images.map((img, idx) => (
            <div
              key={idx}
              className={`absolute inset-0 flex items-center justify-center transition-all duration-250 ease-in-out will-change-transform ${
                idx === currentIndex
                  ? "opacity-100 scale-100 z-10"
                  : "opacity-0 scale-95 z-0 pointer-events-none"
              }`}
            >
              <Image
                src={img}
                alt={`Product image ${idx + 1}`}
                width={1200}
                height={1200}
                className="object-contain w-full h-full drop-shadow-2xl"
                priority={idx === currentIndex}
                quality={90}
              />
            </div>
          ))}
        </div>

        {/* شمارنده تصاویر */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/60 backdrop-blur-md text-white text-sm font-medium rounded-full border border-white/20 shadow-lg">
          {currentIndex + 1} / {images.length}
        </div>

        {/* اسپینر بارگذاری هنگام تغییر عکس */}
        {isImageTransitioning && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm z-20 rounded-2xl">
            <div className="w-8 h-8 border-2 border-white/30 border-t-purple-500 rounded-full animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
};
/* -----------------------------------------------------------------------------
   PRODUCT IMAGE GALLERY (with click-to-open lightbox)
----------------------------------------------------------------------------- */
interface ProductImageGalleryProps {
  images: string[];
  productName: string;
}



/* -----------------------------------------------------------------------------
   TOAST NOTIFICATION
----------------------------------------------------------------------------- */
interface ToastData {
  id: string;
  message: string;
  tone: "success" | "info" | "error";
}

const Toast: React.FC<{ toast: ToastData; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  const toneClasses = {
    success: "bg-emerald-50 border-emerald-200 text-emerald-800",
    error: "bg-red-50 border-red-200 text-red-800",
    info: "bg-blue-50 border-blue-200 text-blue-800",
  };
  const iconMap = { success: "CheckCircle", error: "AlertCircle", info: "Info" };

  return (
    <div
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-5 py-3 rounded-xl border shadow-lg backdrop-blur-sm transition-all duration-300 ${toneClasses[toast.tone]}`}
      role="status"
      aria-live="polite"
    >
      <Icon name={iconMap[toast.tone]} size={18} />
      <span className="text-sm font-medium">{toast.message}</span>
      <button onClick={onDismiss} className="ml-2 opacity-60 hover:opacity-100 transition-opacity">
        <Icon name="X" size={14} />
      </button>
    </div>
  );
};

/* -----------------------------------------------------------------------------
   TRUST BADGES (English translated)
----------------------------------------------------------------------------- */
const TrustBadges: React.FC = () => (
  <div className="grid grid-cols-2 gap-3">
    {[
      { icon: "Truck", label: "Fast Shipping", sub: "Free over $50" },
      { icon: "Shield", label: "Authenticity Guarantee", sub: "7-day returns" },
      { icon: "Headphones", label: "24/7 Support", sub: "Live chat" },
      { icon: "CreditCard", label: "Secure Payment", sub: "Verified gateways" },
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

/* -----------------------------------------------------------------------------
   MAIN COMPONENT
----------------------------------------------------------------------------- */
const ProductDetailClient: React.FC<ProductDetailClientProps> = ({ initialProduct, channelSlug }) => {
  const params = useParams();
  const productSlug = typeof params.productSlug === "string" ? params.productSlug : "";
  const { addToCart } = useCart();
  const [, startTransition] = useTransition();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImageIndex, setLightboxImageIndex] = useState(0);
    const openLightbox = useCallback((index: number) => {
    setLightboxImageIndex(index);
    setLightboxOpen(true);
  }, []);
  // Core state
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [product] = useState<Product | null>(initialProduct);
  const [isClient, setIsClient] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Toast helper
  const showToast = useCallback((message: string, tone: "success" | "info" | "error" = "success") => {
    const id = `${Date.now()}`;
    setToast({ id, message, tone });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 4000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Hydration
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Variants handling
  const variants = useMemo(() => product?.variants || [], [product?.variants]);

  useEffect(() => {
    if (variants.length) {
      const firstInStock = variants.find((v) => v.quantityAvailable > 0);
      setSelectedVariant(firstInStock || variants[0]);
    } else {
      setSelectedVariant(null);
    }
  }, [variants, productSlug]);

  // Wishlist from localStorage
  useEffect(() => {
    if (isClient) {
      try {
        const saved = JSON.parse(localStorage.getItem("wishlist") || "[]") as string[];
        setWishlist(Array.isArray(saved) ? saved : []);
      } catch {
        setWishlist([]);
      }
    }
  }, [isClient]);

  // Build product display data (memoized)
  const productInfoForDisplay = useMemo<ProductInfoForDisplay | null>(() => {
    if (!product) return null;

    const baseStock = (product as unknown as { stock?: number }).stock ?? 999;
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
      warranty: "18 months warranty",
      features: [
        { label: "Connectivity", value: "Wired" },
        { label: "Interface", value: "USB" },
        { label: "Lighting", value: "RGB" },
        { label: "Switch color", value: "Blue" },
      ],
      specifications: [],
      usageInstructions: [],
      careInstructions: [],
      images: product.media?.map((img) => img.url) || [],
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
        images:
          selectedVariant.media && selectedVariant.media.length > 0
            ? selectedVariant.media.map((m) => m.url)
            : baseInfo.images,
        sku: selectedVariant.sku || product.externalReference || product.id,
      };
    }

    return baseInfo;
  }, [product, selectedVariant]);

  // Breadcrumb data
  const breadcrumbProduct = useMemo(
    () => ({
      id: productInfoForDisplay?.id || product?.id || "",
      name: productInfoForDisplay?.name || product?.name || "",
      slug: productInfoForDisplay?.slug || product?.slug || "",
      price: productInfoForDisplay?.price || 0,
      thumbnail: productInfoForDisplay?.images?.[0] ? { url: productInfoForDisplay.images[0] } : undefined,
      image: productInfoForDisplay?.images?.[0],
      category: productInfoForDisplay?.category || "Uncategorized",
      categorySlug: productInfoForDisplay?.categorySlug || "unknown",
    }),
    [product, productInfoForDisplay]
  );

  // Discount percentage
  const discountPercent = useMemo(() => {
    if (!productInfoForDisplay) return 0;
    const { price, originalPrice } = productInfoForDisplay;
    if (originalPrice > price && price > 0) {
      return Math.round(((originalPrice - price) / originalPrice) * 100);
    }
    return 0;
  }, [productInfoForDisplay]);

  // Stock status badge
  const stockStatus = useMemo(() => {
    if (!productInfoForDisplay) return { label: "", color: "", bg: "" };
    const stock = productInfoForDisplay.stock;
    if (stock <= 0) return { label: "Out of stock", color: "text-red-600", bg: "bg-red-50 border-red-100" };
    if (stock <= 5) return { label: `Only ${stock} left`, color: "text-amber-600", bg: "bg-amber-50 border-amber-100" };
    return { label: "In stock", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-100" };
  }, [productInfoForDisplay]);

  // Handlers
  const handleAddToCart = useCallback(
    async (qty: number = 1) => {
      if (!selectedVariant) {
        showToast("Please select a variant", "info");
        return;
      }
      if (productInfoForDisplay && productInfoForDisplay.stock <= 0) {
        showToast("This product is out of stock", "error");
        return;
      }

      setIsAddingToCart(true);
      try {
        startTransition(() => {});
        await addToCart(selectedVariant.id, qty, channelSlug);
        showToast("Product added to cart successfully", "success");
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown error";
        showToast(`Error: ${message}`, "error");
      } finally {
        setIsAddingToCart(false);
      }
    },
    [selectedVariant, productInfoForDisplay, channelSlug, addToCart, showToast, startTransition]
  );

  const handleAddToWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const isIn = prev.includes(productId);
        const updated = isIn ? prev.filter((id) => id !== productId) : [...prev, productId];
        try {
          localStorage.setItem("wishlist", JSON.stringify(updated));
        } catch {}
        showToast(isIn ? "Removed from wishlist" : "Added to wishlist", "success");
        return updated;
      });
    },
    [showToast]
  );

  const isInWishlist = useMemo(() => !!(product && wishlist.includes(product.id)), [wishlist, product]);

  const handleShare = useCallback(async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product?.name, url });
      } catch {}
    } else {
      await navigator.clipboard.writeText(url);
      showToast("Product link copied", "info");
    }
  }, [product?.name, showToast]);

  // Not found rendering
  if (!product || !productSlug) {
    return (
      <div className="min-h-screen bg-white">
        <div className="flex items-center justify-center py-32">
          <div className="text-center space-y-5 max-w-md mx-auto px-4">
            <div className="w-20 h-20 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto">
              <Icon name="Package" size={32} className="text-gray-300" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Product not found</h1>
            <p className="text-gray-500 text-sm">The product you are looking for does not exist or has been removed.</p>
            <Button variant="primary" onClick={() => (window.location.href = "/products")} className="mt-4">
              Back to shop
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------
     MAIN RENDER
  ------------------------------------------------------------------------- */
  return (
    <div className="min-h-screen bg-white">
      <Head>
        <title>{productInfoForDisplay?.name || product.name} | PixelStack</title>
        <meta name="description" content={product.seoDescription || product.description} />
        {productInfoForDisplay?.images?.[0] && <link rel="preload" href={productInfoForDisplay.images[0]} as="image" />}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org/",
              "@type": "Product",
              name: product.name,
              image: productInfoForDisplay?.images || [],
              description: product.seoDescription || product.description || "",
              sku: product.externalReference || product.id,
              offers: {
                "@type": "Offer",
                priceCurrency: "IRR",
                price: productInfoForDisplay?.price || 0,
                availability: product.isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                url: `${process.env.NEXT_PUBLIC_BASE_URL || ""}/product/${product.slug}`,
              },
            }),
          }}
        />
      </Head>

      {toast && <Toast toast={toast} onDismiss={dismissToast} />}

      <main className="mt-10 lg:pt-8  sm:pb-16 sm:pt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <Suspense fallback={<div className="h-4 w-48 bg-gray-100 rounded animate-pulse mb-6" />}>
            <BreadcrumbNavigation product={breadcrumbProduct} />
          </Suspense>

          {/* Hero Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            {/* Left column: Gallery */}
            <div className="lg:col-span-7">
              <Suspense fallback={<GallerySkeleton />}>
                {productInfoForDisplay && (
                  <ProductImageGallery
                    images={productInfoForDisplay.images}
                    productName={productInfoForDisplay.name}
                    onImageClick={openLightbox}
                  />
                )}
              </Suspense>
            </div>

            {/* Right column: Details */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-6 space-y-5">
                {/* Category + SKU */}
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  {productInfoForDisplay?.category && (
                    <span className="px-2.5 py-1 rounded-md bg-gray-50 border border-gray-100 text-gray-500 font-medium">
                      {productInfoForDisplay.category}
                    </span>
                  )}
                  <span className="text-gray-200">|</span>
                  <span>SKU: {productInfoForDisplay?.sku?.slice(0, 8)}</span>
                </div>

                <h1 className="text-2xl sm:text-[28px] font-bold text-gray-900 leading-snug">
                  {product.name}
                </h1>

                {/* Rating */}
                {productInfoForDisplay?.rating && productInfoForDisplay.rating > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Icon
                          key={i}
                          name="Star"
                          size={14}
                          className={
                            i < Math.round(productInfoForDisplay.rating || 0) ? "text-amber-400" : "text-gray-200"
                          }
                        />
                      ))}
                    </div>
                    <span className="text-sm text-gray-500">
                      {productInfoForDisplay.rating} out of 5 · {productInfoForDisplay.reviewCount} reviews
                    </span>
                  </div>
                )}

                <div className="h-px bg-gray-100" />

                {/* Pricing */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    {discountPercent > 0 && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-bold">
                        {discountPercent}% OFF
                      </span>
                    )}
                    {discountPercent > 0 && productInfoForDisplay && (
                      <span className="text-sm text-gray-400 line-through">
                        {productInfoForDisplay.originalPrice.toLocaleString()} USD
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-gray-900">
                      {productInfoForDisplay?.price?.toLocaleString()}
                    </span>
                    <span className="text-sm text-gray-400 font-medium">USD</span>
                  </div>
                </div>

                {/* Stock badge */}
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border ${stockStatus.bg} ${stockStatus.color}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${productInfoForDisplay && productInfoForDisplay.stock > 0 ? "bg-emerald-500" : "bg-red-500"} animate-pulse`}
                  />
                  {stockStatus.label}
                </div>

                <div className="h-px bg-gray-100" />

                {/* Variant selector */}
                {variants.length > 0 && (
                  <VariantSelectorButtons
                    variants={variants}
                    onSelect={setSelectedVariant}
                    selectedVariantId={selectedVariant?.id}
                  />
                )}

                {/* Quantity + Add to cart */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 font-medium">Quantity:</span>
                    <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white">
                      <button
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                        disabled={quantity <= 1}
                        aria-label="Decrease quantity"
                      >
                        <Icon name="Minus" size={14} />
                      </button>
                      <span className="w-12 h-10 flex items-center justify-center text-sm font-bold text-gray-800 border-x border-gray-200 bg-gray-50/50">
                        {quantity}
                      </span>
                      <button
                        onClick={() =>
                          setQuantity((q) => Math.min(productInfoForDisplay?.stock || 99, q + 1))
                        }
                        className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                        aria-label="Increase quantity"
                      >
                        <Icon name="Plus" size={14} />
                      </button>
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => handleAddToCart(quantity)}
                    disabled={
                      isAddingToCart ||
                      !productInfoForDisplay?.isAvailable ||
                      (productInfoForDisplay?.stock ?? 0) <= 0
                    }
                    loading={isAddingToCart}
                    iconName="ShoppingCart"
                    iconPosition="right"
                    className="!rounded-xl !py-3.5 !text-base !font-bold shadow-lg shadow-primary-500/20 hover:shadow-primary-500/30 transition-all"
                  >
                    {!productInfoForDisplay?.isAvailable || (productInfoForDisplay?.stock ?? 0) <= 0
                      ? "Out of stock"
                      : "Add to cart"}
                  </Button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAddToWishlist(product.id)}
                      className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                        isInWishlist
                          ? "bg-pink-50 text-pink-600 border-pink-200 hover:bg-pink-100"
                          : "bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      <Icon name="Heart" size={16} />
                      <span>{isInWishlist ? "In wishlist" : "Wishlist"}</span>
                    </button>

                    <button
                      onClick={handleShare}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white text-gray-600 border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all"
                    >
                      <Icon name="Share2" size={16} />
                      <span>Share</span>
                    </button>
                  </div>
                </div>

                <div className="h-px bg-gray-100" />

                {/* Key features */}
                {productInfoForDisplay && productInfoForDisplay.features.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-800">Key features</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {productInfoForDisplay.features.map((f) => (
                        <div
                          key={f.label}
                          className="flex items-start gap-2 text-xs text-gray-600 bg-gray-50/80 rounded-lg px-3 py-2.5 border border-gray-100"
                        >
                          <Icon name="Check" size={12} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-gray-700">{f.label}:</strong> {f.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <TrustBadges />

                <div className="flex items-center gap-4 p-3 rounded-xl bg-gradient-to-l from-gray-50 to-white border border-gray-100">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <Icon name="Shield" size={14} className="text-blue-500" />
                    <span>{productInfoForDisplay?.warranty}</span>
                  </div>
                  <div className="w-px h-4 bg-gray-200" />
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <Icon name="Award" size={14} className="text-amber-500" />
                    <span>Brand: {productInfoForDisplay?.brand}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs section */}
          <div className="mt-16">
            <Suspense fallback={<div className="h-64 bg-gray-50 rounded-2xl animate-pulse" />}>
              {productInfoForDisplay && <ProductTabs product={productInfoForDisplay} />}
            </Suspense>
          </div>

          {/* Mobile-only product info */}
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

          {/* Recommendations */}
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


       
      {/* Lightbox Modal */}
      {lightboxOpen && productInfoForDisplay && (
        <Lightbox
          images={productInfoForDisplay.images}
          initialIndex={lightboxImageIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}





      {/* Sticky mobile footer */}
      {productInfoForDisplay && (
        <StickyFooter
          price={productInfoForDisplay.price.toLocaleString() + " USD"}
          originalPrice={
            discountPercent > 0 ? productInfoForDisplay.originalPrice.toLocaleString() + " USD" : undefined
          }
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