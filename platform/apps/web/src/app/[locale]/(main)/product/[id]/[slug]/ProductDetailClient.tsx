// src/app/(main)/product/[id]/[slug]/ProductDetailClient.tsx
"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  Suspense,
  useTransition,
} from "react";
import { useParams } from "next/navigation";
import Head from "next/head";
import { useTranslations, useLocale } from "next-intl";
import { Product } from "@/shared/types/product";
import { productHref } from "@/shared/utils/product-url";
import { formatMoney } from "@/lib/format-money";
import { convertAmount, getDisplayCode } from "@/config/currency";
import { useCart } from "@/core/providers/CartContext";
import Toast from "./components/Toast";
import ProductHeroSection from "./components/ProductHeroSection";
import ProductNotFound from "./components/ProductNotFound";
import StickyFooter from "./components/StickyFooter";
import { useProductData } from "./hooks/useProductData";
import { useDeferredReady } from "@/shared/hooks/useDeferredReady";
import { useWishlist } from "./hooks/useWishlist";
import { useToast } from "./hooks/useToast";

// Lazy-loaded components
const ProductInfo = React.lazy(() => import("./components/ProductInfo"));
const ProductTabs = React.lazy(() => import("./components/ProductTabs"));
const RelatedProducts = React.lazy(
  () => import("./components/RelatedProducts"),
);
const FrequentlyBoughtTogether = React.lazy(
  () => import("./components/FrequentlyBoughtTogether"),
);
const YouMayAlsoLike = React.lazy(() => import("./components/YouMayAlsoLike"));
const Lightbox = React.lazy(() => import("./components/Lightbox"));
// Code-split the entire CMS block tree (ComponentMap → 16 blocks + embla + the
// Artemis host) out of the initial graph. The product page usually renders ZERO
// blocks, yet this subtree was being parsed on every product page (~83KB).
const AdditionalBlocksRenderer = React.lazy(
  () => import("./components/AdditionalBlocksRenderer")
);

// Chunk fallback for the lazy Lightbox — only visible if the preloaded chunk
// somehow hasn't landed by the time the user opens the gallery.
const LightboxFallback: React.FC = () => (
  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm">
    <div className="flex items-center justify-center p-4 rounded-2xl bg-white/10">
      <div className="w-9 h-9 border-2 border-[#FAF7F2]/25 border-t-[#8CA86E] rounded-full animate-spin" />
    </div>
  </div>
);

export type { ProductInfoForDisplay } from "./hooks/useProductData";

interface ProductDetailClientProps {
  initialProduct: Product;
  channelSlug: string;
  additionalBlocks?: any[];
}

const ProductDetailClient: React.FC<ProductDetailClientProps> = ({
  initialProduct,
  channelSlug,
  additionalBlocks,
}) => {
  const params = useParams();
  const productId = typeof params.id === "string" ? params.id : "";
  const t = useTranslations("product");
  const locale = useLocale();
  const { addToCart } = useCart();
  const [, startTransition] = useTransition();
  const [isClient, setIsClient] = useState(false);

  // Custom hooks
  const { toast, showToast, dismissToast } = useToast();
  const { wishlist, isInWishlist, handleAddToWishlist } = useWishlist(isClient);
  const {
    variants,
    selectedVariant,
    setSelectedVariant,
    productInfoForDisplay,
    breadcrumbProduct,
    discountPercent,
    stockStatus,
  } = useProductData(initialProduct, productId);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImageIndex, setLightboxImageIndex] = useState(0);
  const openLightbox = useCallback((index: number) => {
    setLightboxImageIndex(index);
    setLightboxOpen(true);
  }, []);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [quantity, setQuantity] = useState(1);

  // Defer below-the-fold JS off the initial main thread (the ~1.5 MB payload is
  // the dominant mobile TBT cost). Sections keep their skeleton until the user
  // scrolls near them — no visible change, no layout shift.
  const [tabsRef, tabsReady] = useDeferredReady<HTMLElement>();
  const [recommendationsRef, recommendationsReady] = useDeferredReady<HTMLElement>();
  const [mobileInfoRef, mobileInfoReady] = useDeferredReady<HTMLElement>();

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Warm up the lazy Lightbox chunk so opening the gallery never suspends at
  // click time. Deferred to idle so the download doesn't compete with the LCP
  // image or the initial JS on mobile.
  useEffect(() => {
    const warmup = () => import("./components/Lightbox").catch(() => {});
    if (typeof requestIdleCallback !== "undefined") {
      const id = requestIdleCallback(warmup, { timeout: 2000 });
      return () => cancelIdleCallback(id);
    }
    const t = setTimeout(warmup, 1000);
    return () => clearTimeout(t);
  }, []);

  const handleAddToCart = useCallback(
    async (qty: number = 1) => {
      if (!selectedVariant) {
        showToast(t("selectVariant"), "info");
        return;
      }
      if (productInfoForDisplay && productInfoForDisplay.stock <= 0) {
        showToast(t("outOfStockToast"), "error");
        return;
      }
      if (productInfoForDisplay && !productInfoForDisplay.isAvailableForPurchase) {
        showToast(t("comingSoonToast"), "info");
        return;
      }
      setIsAddingToCart(true);
      try {
        startTransition(() => {});
        await addToCart(selectedVariant.id, qty, channelSlug);
        showToast(t("addedToCart"), "success", {
          label: t("viewCart"),
          href: `/${locale}/cart`,
        });
      } catch (error: any) {
        showToast(error.message || t("unexpectedError"), "error");
      } finally {
        setIsAddingToCart(false);
      }
    },
    [
      selectedVariant,
      productInfoForDisplay,
      channelSlug,
      addToCart,
      showToast,
      t,
      locale,
      startTransition,
    ],
  );

  const handleBlockAddToCart = useCallback(
    (productId: string, qty: number = 1) => handleAddToCart(qty),
    [handleAddToCart],
  );

  const onAddToWishlist = useCallback(
    (id: string) => handleAddToWishlist(id, showToast),
    [handleAddToWishlist, showToast],
  );

  const handleShare = useCallback(async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: initialProduct?.name, url });
      } catch {}
    } else {
      await navigator.clipboard.writeText(url);
      showToast(t("linkCopied"), "info");
    }
  }, [initialProduct?.name, showToast, t]);

  const handleNotify = useCallback(() => {
    showToast(t("notificationUpdates"), "info");
  }, [showToast, t]);

  const handleViewAllFeatures = useCallback(() => {
    document
      .getElementById("product-tabs")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  if (!initialProduct || !productId) return <ProductNotFound />;

  return (
    <div className="min-h-screen bg-white dark:bg-[#000000] transition-colors duration-300 pt-16 md:pt-10">
      <Head>
        <title>
          {productInfoForDisplay?.name || initialProduct.name} | PixelStack
        </title>
        <meta
          name="description"
          content={initialProduct.seoDescription || initialProduct.description}
        />
        {/* NOTE: no manual <link rel="preload"> for the product image — the
            priority <Image> in ProductImageGallery already emits a responsive
            srcset preload. A raw full-resolution preload here previously
            fetched the variant-swatch file at full size on the critical path
            and competed with the LCP. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org/",
              "@type": "Product",
              name: initialProduct.name,
              image: productInfoForDisplay?.images || [],
              description:
                initialProduct.seoDescription ||
                initialProduct.description ||
                "",
              sku: initialProduct.externalReference || initialProduct.id,
              offers: {
                "@type": "Offer",
                // Microdata must match what the customer SEES: display currency
                // (Toman) + converted amount, not the stored Rial amount.
                priceCurrency: getDisplayCode(),
                price: convertAmount(
                  productInfoForDisplay?.price || 0,
                  productInfoForDisplay?.currency,
                ),
                availability: initialProduct.isAvailable
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
                url: `${process.env.NEXT_PUBLIC_BASE_URL || ""}${productHref(initialProduct, locale) || `/${locale}/product/${initialProduct.slug}`}`,
              },
            }).replace(/</g, "\\u003c"),
          }}
        />
      </Head>

      {toast && <Toast toast={toast} onDismiss={dismissToast} />}

      <main className="lg:pt-8 sm:pb-16 sm:pt-8">
        {/* Hero Section - centered */}
        <section className="w-full mt-2 lg:mt-1">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {productInfoForDisplay && (
              <ProductHeroSection
                productInfoForDisplay={productInfoForDisplay}
                breadcrumbProduct={breadcrumbProduct}
                variants={variants}
                selectedVariant={selectedVariant}
                setSelectedVariant={setSelectedVariant}
                quantity={quantity}
                setQuantity={setQuantity}
                discountPercent={discountPercent}
                stockStatus={stockStatus}
                handleAddToCart={handleAddToCart}
                handleAddToWishlist={onAddToWishlist}
                isInWishlist={isInWishlist(initialProduct.id)}
                handleShare={handleShare}
                handleNotify={handleNotify}
                handleViewAllFeatures={handleViewAllFeatures}
                isAddingToCart={isAddingToCart}
                openLightbox={openLightbox}
              />
            )}
          </div>
        </section>

        {/* Tabs - centered (deferred until scrolled near → keeps TBT low) */}
        <section id="product-tabs" ref={tabsRef} className="w-full mt-16 scroll-mt-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Suspense
              fallback={
                <div className="h-64 bg-gray-50 dark:bg-[#0a0a0a] rounded-2xl animate-pulse" />
              }
            >
              {productInfoForDisplay && tabsReady && (
                <ProductTabs product={productInfoForDisplay} />
              )}
            </Suspense>
          </div>
        </section>

        {/* CMS Dynamic Blocks – FULL WIDTH (no wrapper) */}
        {additionalBlocks && additionalBlocks.length > 0 && (
          <section className="w-full mt-16">
            <Suspense
              fallback={
                <div className="h-40 bg-gray-50 dark:bg-[#0a0a0a] rounded-2xl animate-pulse" />
              }
            >
              <AdditionalBlocksRenderer
                blocks={additionalBlocks}
                onAddToCart={handleBlockAddToCart}
              />
            </Suspense>
          </section>
        )}

        {/* Mobile-only product info - centered (deferred until scrolled near) */}
        <section ref={mobileInfoRef} className="w-full mt-8 lg:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Suspense
              fallback={
                <div className="h-24 bg-gray-50 dark:bg-[#0a0a0a] rounded-xl animate-pulse" />
              }
            >
              {productInfoForDisplay && mobileInfoReady && (
                <ProductInfo
                  product={productInfoForDisplay}
                  onAddToCart={() => handleAddToCart(quantity)}
                  onAddToWishlist={() => onAddToWishlist(initialProduct.id)}
                  isInWishlist={isInWishlist(initialProduct.id)}
                  isLoading={isAddingToCart}
                />
              )}
            </Suspense>
          </div>
        </section>

        {/* Recommendations - centered (deferred until scrolled near → TBT stays low) */}
        <section ref={recommendationsRef} className="w-full mt-20 pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <Suspense
              fallback={
                <div className="h-48 bg-gray-50 dark:bg-[#0a0a0a] rounded-2xl animate-pulse" />
              }
            >
              {recommendationsReady && <RelatedProducts productId={initialProduct.id} />}
            </Suspense>
            <Suspense
              fallback={
                <div className="h-48 bg-gray-50 dark:bg-[#0a0a0a] rounded-2xl animate-pulse" />
              }
            >
              {recommendationsReady && <FrequentlyBoughtTogether productId={initialProduct.id} />}
            </Suspense>
            <Suspense
              fallback={
                <div className="h-48 bg-gray-50 dark:bg-[#0a0a0a] rounded-2xl animate-pulse" />
              }
            >
              {recommendationsReady && <YouMayAlsoLike productId={initialProduct.id} />}
            </Suspense>
          </div>
        </section>
      </main>

      {/* Lightbox Modal */}
      {lightboxOpen && productInfoForDisplay && (
        <Suspense fallback={<LightboxFallback />}>
          <Lightbox
            images={productInfoForDisplay.images}
            initialIndex={lightboxImageIndex}
            onClose={() => setLightboxOpen(false)}
          />
        </Suspense>
      )}

      {/* Sticky mobile footer */}
      {productInfoForDisplay && (
        <StickyFooter
          price={formatMoney(productInfoForDisplay.mainPrice, productInfoForDisplay.currency, locale)}
          originalPrice={
            discountPercent > 0
              ? formatMoney(productInfoForDisplay.mainOriginalPrice, productInfoForDisplay.currency, locale)
              : undefined
          }
          discountPercent={discountPercent > 0 ? discountPercent : undefined}
          onAddToCart={() => handleAddToCart(quantity)}
          loading={isAddingToCart}
          isAvailable={
            productInfoForDisplay.isAvailable && productInfoForDisplay.stock > 0
          }
          comingSoon={!productInfoForDisplay.isAvailableForPurchase}
        />
      )}
    </div>
  );
};

export default ProductDetailClient;
