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
   SKELETON LOADERS (enhanced for both themes)
----------------------------------------------------------------------------- */
const GallerySkeleton = () => (
  <div className="space-y-3">
    <div className="aspect-square bg-gray-100 dark:bg-[#1e1e27] rounded-2xl animate-pulse" />
    <div className="flex gap-2">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="w-16 h-16 bg-gray-100 dark:bg-[#1e1e27] rounded-lg animate-pulse" />
      ))}
    </div>
  </div>
);

const DetailSkeleton = () => (
  <div className="space-y-6">
    <div className="h-8 w-3/4 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse" />
    <div className="h-4 w-1/2 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse" />
    <div className="h-px bg-gray-200 dark:bg-white/10" />
    <div className="h-12 w-40 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse" />
    <div className="h-px bg-gray-200 dark:bg-white/10" />
    <div className="space-y-2">
      <div className="h-10 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse" />
      <div className="h-10 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse" />
    </div>
  </div>
);

/* -----------------------------------------------------------------------------
   LIGHTBOX COMPONENT (enhanced with theme & animations)
----------------------------------------------------------------------------- */
interface LightboxProps {
  images: string[];
  initialIndex: number;
  onClose: () => void;
}

const Lightbox: React.FC<LightboxProps> = ({ images, initialIndex, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  const [isOpening, setIsOpening] = useState(true);
  const [isImageTransitioning, setIsImageTransitioning] = useState(false);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setIsOpening(false));
    return () => cancelAnimationFrame(raf);
  }, []);

  const closeWithAnimation = useCallback(() => {
    setIsClosing(true);
    setTimeout(onClose, 300);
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWithAnimation();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeWithAnimation, goPrev, goNext]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
    return () => {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, []);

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
      {/* Backdrop - dark with blur */}
      <div
        className={`absolute inset-0 bg-black/85 dark:bg-black/90 backdrop-blur-lg transition-all duration-300 ease-out ${
          isOpening || isClosing ? "opacity-0" : "opacity-100"
        }`}
        onClick={closeWithAnimation}
      />

      <div
        className={`relative w-[90vw] h-[90vh] transition-all duration-300 ease-[cubic-bezier(0.2,0.9,0.4,1.1)] will-change-transform ${
          isOpening || isClosing ? "scale-95 opacity-0" : "scale-100 opacity-100"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="absolute -top-12 right-0 text-white p-2 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500"
          onClick={closeWithAnimation}
          aria-label="Close"
        >
          <Icon name="X" size={24} />
        </button>

        {images.length > 1 && (
          <>
            <button
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500 hidden sm:flex items-center justify-center"
              onClick={(e) => { e.stopPropagation(); goPrev(); }}
              aria-label="Previous image"
            >
              <Icon name="ChevronLeft" size={28} />
            </button>
            <button
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500 hidden sm:flex items-center justify-center"
              onClick={(e) => { e.stopPropagation(); goNext(); }}
              aria-label="Next image"
            >
              <Icon name="ChevronRight" size={28} />
            </button>
          </>
        )}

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

        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/60 dark:bg-black/80 backdrop-blur-md text-white text-sm font-medium rounded-full border border-white/20 shadow-lg">
          {currentIndex + 1} / {images.length}
        </div>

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
   TOAST NOTIFICATION (theme-aware)
----------------------------------------------------------------------------- */
interface ToastData {
  id: string;
  message: string;
  tone: "success" | "info" | "error";
}

const Toast: React.FC<{ toast: ToastData; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  const toneClasses = {
    success: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300",
    error: "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300",
    info: "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-300",
  };
  const iconMap = { success: "CheckCircle", error: "AlertCircle", info: "Info" };

  return (
    <div
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-5 py-3 rounded-xl border shadow-lg backdrop-blur-sm transition-all duration-300 animate-in slide-in-from-top-2 ${toneClasses[toast.tone]}`}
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
   TRUST BADGES (theme-aware, enhanced)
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
        className="flex items-center gap-3 p-3 rounded-xl bg-white/50 dark:bg-[#141419]/50 border border-gray-100 dark:border-white/5 hover:border-purple-200 dark:hover:border-purple-500/30 transition-all duration-200 group"
      >
        <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#0c0c0e] border border-gray-100 dark:border-white/10 flex items-center justify-center shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform">
          <Icon name={badge.icon} size={16} className="text-gray-500 dark:text-[#9CA3AF]" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-gray-700 dark:text-[#E6E6E6] truncate">{badge.label}</div>
          <div className="text-[10px] text-gray-400 dark:text-[#6B7280] truncate">{badge.sub}</div>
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
  
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [product] = useState<Product | null>(initialProduct);
  const [isClient, setIsClient] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [quantity, setQuantity] = useState(1);

  const showToast = useCallback((message: string, tone: "success" | "info" | "error" = "success") => {
    const id = `${Date.now()}`;
    setToast({ id, message, tone });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 4000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const variants = useMemo(() => product?.variants || [], [product?.variants]);

  useEffect(() => {
    if (variants.length) {
      const firstInStock = variants.find((v) => v.quantityAvailable > 0);
      setSelectedVariant(firstInStock || variants[0]);
    } else {
      setSelectedVariant(null);
    }
  }, [variants, productSlug]);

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

  const discountPercent = useMemo(() => {
    if (!productInfoForDisplay) return 0;
    const { price, originalPrice } = productInfoForDisplay;
    if (originalPrice > price && price > 0) {
      return Math.round(((originalPrice - price) / originalPrice) * 100);
    }
    return 0;
  }, [productInfoForDisplay]);

  const stockStatus = useMemo(() => {
    if (!productInfoForDisplay) return { label: "", color: "", bg: "" };
    const stock = productInfoForDisplay.stock;
    if (stock <= 0) return { label: "Out of stock", color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20" };
    if (stock <= 5) return { label: `Only ${stock} left`, color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20" };
    return { label: "In stock", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20" };
  }, [productInfoForDisplay]);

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

  if (!product || !productSlug) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0c0c0e]">
        <div className="flex items-center justify-center py-32">
          <div className="text-center space-y-5 max-w-md mx-auto px-4">
            <div className="w-20 h-20 rounded-2xl bg-gray-50 dark:bg-[#141419] flex items-center justify-center mx-auto">
              <Icon name="Package" size={32} className="text-gray-300 dark:text-[#6B7280]" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">Product not found</h1>
            <p className="text-gray-500 dark:text-[#9CA3AF] text-sm">The product you are looking for does not exist or has been removed.</p>
            <Button variant="primary" onClick={() => (window.location.href = "/products")} className="mt-4">
              Back to shop
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------
     MAIN RENDER (Enterprise Dark / Light)
  ------------------------------------------------------------------------- */
  return (
    <div className="min-h-screen bg-white dark:bg-[#0c0c0e] transition-colors duration-300 pt-10">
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
                priceCurrency: "USD",
                price: productInfoForDisplay?.price || 0,
                availability: product.isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                url: `${process.env.NEXT_PUBLIC_BASE_URL || ""}/product/${product.slug}`,
              },
            }),
          }}
        />
      </Head>

      {toast && <Toast toast={toast} onDismiss={dismissToast} />}

      <main className=" lg:pt-8 sm:pb-16 sm:pt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <Suspense fallback={<div className="h-4 w-48 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse mb-6" />}>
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
            <div className="lg:col-span-5 px-5">
              <div className="lg:sticky lg:top-6 space-y-5">
                {/* Category + SKU */}
                <div className="flex items-center gap-2 text-xs">
                  {productInfoForDisplay?.category && (
                    <span className="px-2.5 py-1 rounded-md bg-gray-50 dark:bg-[#141419] border border-gray-100 dark:border-white/10 text-gray-500 dark:text-[#9CA3AF] font-medium">
                      {productInfoForDisplay.category}
                    </span>
                  )}
                  <span className="text-gray-300 dark:text-white/20">|</span>
                  <span className="text-gray-400 dark:text-[#6B7280]">SKU: {productInfoForDisplay?.sku?.slice(0, 8)}</span>
                </div>

                <h1 className="text-2xl sm:text-[28px] font-bold text-gray-900 dark:text-[#E6E6E6] leading-snug">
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
                            i < Math.round(productInfoForDisplay.rating || 0) 
                              ? "text-amber-400 dark:text-amber-300" 
                              : "text-gray-200 dark:text-white/10"
                          }
                        />
                      ))}
                    </div>
                    <span className="text-sm text-gray-500 dark:text-[#9CA3AF]">
                      {productInfoForDisplay.rating} out of 5 · {productInfoForDisplay.reviewCount} reviews
                    </span>
                  </div>
                )}

                <div className="h-px bg-gray-100 dark:bg-white/10" />

                {/* Pricing */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    {discountPercent > 0 && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-bold shadow-md">
                        {discountPercent}% OFF
                      </span>
                    )}
                    {discountPercent > 0 && productInfoForDisplay && (
                      <span className="text-sm text-gray-400 dark:text-[#6B7280] line-through">
                        {productInfoForDisplay.originalPrice.toLocaleString()} USD
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-gray-900 dark:text-[#E6E6E6]">
                      {productInfoForDisplay?.price?.toLocaleString()}
                    </span>
                    <span className="text-sm text-gray-400 dark:text-[#6B7280] font-medium">USD</span>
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

                <div className="h-px bg-gray-100 dark:bg-white/10" />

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
                    <span className="text-sm font-medium text-gray-600 dark:text-[#9CA3AF]">Quantity:</span>
                    <div className="flex items-center border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden bg-white dark:bg-[#141419]">
                      <button
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-10 h-10 flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:bg-gray-50 dark:hover:bg-white/5 active:bg-gray-100 dark:active:bg-white/10 transition-colors"
                        disabled={quantity <= 1}
                        aria-label="Decrease quantity"
                      >
                        <Icon name="Minus" size={14} />
                      </button>
                      <span className="w-12 h-10 flex items-center justify-center text-sm font-bold text-gray-800 dark:text-[#E6E6E6] border-x border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/5">
                        {quantity}
                      </span>
                      <button
                        onClick={() => setQuantity((q) => Math.min(productInfoForDisplay?.stock || 99, q + 1))}
                        className="w-10 h-10 flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:bg-gray-50 dark:hover:bg-white/5 active:bg-gray-100 dark:active:bg-white/10 transition-colors"
                        aria-label="Increase quantity"
                      >
                        <Icon name="Plus" size={14} />
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => handleAddToCart(quantity)}
                    disabled={
                      isAddingToCart ||
                      !productInfoForDisplay?.isAvailable ||
                      (productInfoForDisplay?.stock ?? 0) <= 0
                    }
                    className={`
                      relative w-full flex items-center justify-center gap-2 
                      bg-purple-700 hover:bg-purple-800 
                      dark:bg-[#A855F7] dark:hover:bg-[#9333EA]
                      text-white font-bold py-3.5 px-4 rounded-xl
                      shadow-md shadow-purple-700/30 dark:shadow-purple-500/40
                      transition-all duration-200 ease-out
                      hover:scale-[1.01] hover:shadow-lg hover:shadow-purple-700/40 dark:hover:shadow-purple-500/50
                      focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#0c0c0e]
                      disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-md
                      overflow-visible
                    `}
                    style={{
                      boxShadow: '0 0 0 0 rgba(168,85,247,0)',
                      transition: 'all 0.2s cubic-bezier(0.2, 0.9, 0.4, 1.1)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(168,85,247,0.3), 0 10px 20px -5px rgba(0,0,0,0.2)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)';
                    }}
                  >
                    {isAddingToCart ? (
                      <>
                        <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Adding...</span>
                      </>
                    ) : (
                      <>
                        <Icon name="ShoppingCart" size={20} />
                        <span>
                          {!productInfoForDisplay?.isAvailable || (productInfoForDisplay?.stock ?? 0) <= 0
                            ? "Out of stock"
                            : "Add to cart"}
                        </span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAddToWishlist(product.id)}
                      className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                        isInWishlist
                          ? "bg-pink-50 dark:bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-500/30 hover:bg-pink-100 dark:hover:bg-pink-500/20"
                          : "bg-white dark:bg-[#141419] text-gray-600 dark:text-[#BDBDBD] border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-gray-50 dark:hover:bg-white/5"
                      }`}
                    >
                      <Icon name="Heart" size={16} />
                      <span>{isInWishlist ? "In wishlist" : "Wishlist"}</span>
                    </button>

                    <button
                      onClick={handleShare}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white dark:bg-[#141419] text-gray-600 dark:text-[#BDBDBD] border border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                    >
                      <Icon name="Share2" size={16} />
                      <span>Share</span>
                    </button>
                  </div>
                </div>

                <div className="h-px bg-gray-100 dark:bg-white/10" />

                {/* Key features */}
                {productInfoForDisplay && productInfoForDisplay.features.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-800 dark:text-[#E6E6E6]">Key features</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {productInfoForDisplay.features.map((f) => (
                        <div
                          key={f.label}
                          className="flex items-start gap-2 text-xs text-gray-600 dark:text-[#BDBDBD] bg-gray-50/80 dark:bg-[#141419]/50 rounded-lg px-3 py-2.5 border border-gray-100 dark:border-white/5"
                        >
                          <Icon name="Check" size={12} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-gray-700 dark:text-[#E6E6E6]">{f.label}:</strong> {f.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <TrustBadges />

                <div className="flex items-center gap-4 p-3 rounded-xl bg-gradient-to-l from-gray-50 to-white dark:from-[#141419] dark:to-[#0c0c0e] border border-gray-100 dark:border-white/10">
                  <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-[#9CA3AF]">
                    <Icon name="Shield" size={14} className="text-blue-500" />
                    <span>{productInfoForDisplay?.warranty}</span>
                  </div>
                  <div className="w-px h-4 bg-gray-200 dark:bg-white/10" />
                  <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-[#9CA3AF]">
                    <Icon name="Award" size={14} className="text-amber-500" />
                    <span>Brand: {productInfoForDisplay?.brand}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs section */}
          <div className="mt-16">
            <Suspense fallback={<div className="h-64 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />}>
              {productInfoForDisplay && <ProductTabs product={productInfoForDisplay} />}
            </Suspense>
          </div>

          {/* Mobile-only product info */}
          <div className="mt-8 lg:hidden">
            <Suspense fallback={<div className="h-24 bg-gray-50 dark:bg-[#141419] rounded-xl animate-pulse" />}>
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
            <Suspense fallback={<div className="h-48 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />}>
              <RelatedProducts productId={product.id} />
            </Suspense>
            <Suspense fallback={<div className="h-48 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />}>
              <FrequentlyBoughtTogether productId={product.id} />
            </Suspense>
            <Suspense fallback={<div className="h-48 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />}>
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