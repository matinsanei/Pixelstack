// src/app/(main)/product/[productSlug]/ProductDetailClient.tsx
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
import { formatMoney } from "@/lib/format-money";
import { useCart } from "@/core/providers/CartContext";
import Toast from "./components/Toast";
import ProductHeroSection from "./components/ProductHeroSection";
import AdditionalBlocksRenderer from "./components/AdditionalBlocksRenderer";
import ProductNotFound from "./components/ProductNotFound";
import StickyFooter from "./components/StickyFooter";
import { useProductData } from "./hooks/useProductData";
import { useWishlist } from "./hooks/useWishlist";
import { useToast } from "./hooks/useToast";

// Lazy-loaded components
const ProductInfo = React.lazy(() => import("./components/ProductInfo"));
const ProductTabs = React.lazy(() => import("./components/ProductTabs"));
const RelatedProducts = React.lazy(
  () => import("./components/RelatedProducts"),
);
const BreadcrumbNavigation = React.lazy(
  () => import("./components/BreadcrumbNavigation"),
);
const FrequentlyBoughtTogether = React.lazy(
  () => import("./components/FrequentlyBoughtTogether"),
);
const YouMayAlsoLike = React.lazy(() => import("./components/YouMayAlsoLike"));
const Lightbox = React.lazy(() => import("./components/Lightbox"));

// Chunk fallback for the lazy Lightbox — only visible if the preloaded chunk
// somehow hasn't landed by the time the user opens the gallery.
const LightboxFallback: React.FC = () => (
  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm">
    <div className="flex items-center justify-center p-4 rounded-2xl bg-white/10">
      <div className="w-9 h-9 border-2 border-white/20 border-t-purple-500 rounded-full animate-spin" />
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
  const productSlug =
    typeof params.productSlug === "string" ? params.productSlug : "";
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
  } = useProductData(initialProduct, productSlug);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImageIndex, setLightboxImageIndex] = useState(0);
  const openLightbox = useCallback((index: number) => {
    setLightboxImageIndex(index);
    setLightboxOpen(true);
  }, []);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Warm up the lazy Lightbox chunk on mount so opening the gallery never
  // suspends at click time (which used to bubble to the router loading
  // boundary and wipe the root theme class).
  useEffect(() => {
    import("./components/Lightbox").catch(() => {});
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

  if (!initialProduct || !productSlug) return <ProductNotFound />;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0c0c0e] transition-colors duration-300 pt-16 md:pt-10">
      <Head>
        <title>
          {productInfoForDisplay?.name || initialProduct.name} | PixelStack
        </title>
        <meta
          name="description"
          content={initialProduct.seoDescription || initialProduct.description}
        />
        {productInfoForDisplay?.images?.[0] && (
          <link
            rel="preload"
            href={productInfoForDisplay.images[0]}
            as="image"
          />
        )}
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
                priceCurrency: productInfoForDisplay?.currency || undefined,
                price: productInfoForDisplay?.price || 0,
                availability: initialProduct.isAvailable
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
                url: `${process.env.NEXT_PUBLIC_BASE_URL || ""}/product/${initialProduct.slug}`,
              },
            }),
          }}
        />
      </Head>

      {toast && <Toast toast={toast} onDismiss={dismissToast} />}

      <main className="lg:pt-8 sm:pb-16 sm:pt-8">
        {/* Breadcrumb - centered */}
        <section className="w-full product-hero-enter">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Suspense
              fallback={
                <div className="h-4 w-48 bg-gray-100 dark:bg-[#1e1e27] rounded animate-pulse mb-6" />
              }
            >
              <BreadcrumbNavigation product={breadcrumbProduct} />
            </Suspense>
          </div>
        </section>

        {/* Hero Section - centered */}
        <section className="w-full mt-8 lg:mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {productInfoForDisplay && (
              <ProductHeroSection
                productInfoForDisplay={productInfoForDisplay}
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

        {/* Tabs - centered */}
        <section id="product-tabs" className="w-full mt-16 scroll-mt-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Suspense
              fallback={
                <div className="h-64 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />
              }
            >
              {productInfoForDisplay && (
                <ProductTabs product={productInfoForDisplay} />
              )}
            </Suspense>
          </div>
        </section>

        {/* CMS Dynamic Blocks – FULL WIDTH (no wrapper) */}
        {additionalBlocks && additionalBlocks.length > 0 && (
          <section className="w-full mt-16">
            <AdditionalBlocksRenderer
              blocks={additionalBlocks}
              onAddToCart={handleBlockAddToCart}
            />
          </section>
        )}

        {/* Mobile-only product info - centered */}
        <section className="w-full mt-8 lg:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Suspense
              fallback={
                <div className="h-24 bg-gray-50 dark:bg-[#141419] rounded-xl animate-pulse" />
              }
            >
              {productInfoForDisplay && (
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

        {/* Recommendations - centered */}
        <section className="w-full mt-20 pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <Suspense
              fallback={
                <div className="h-48 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />
              }
            >
              <RelatedProducts productId={initialProduct.id} />
            </Suspense>
            <Suspense
              fallback={
                <div className="h-48 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />
              }
            >
              <FrequentlyBoughtTogether productId={initialProduct.id} />
            </Suspense>
            <Suspense
              fallback={
                <div className="h-48 bg-gray-50 dark:bg-[#141419] rounded-2xl animate-pulse" />
              }
            >
              <YouMayAlsoLike productId={initialProduct.id} />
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
          price={formatMoney(productInfoForDisplay.price, productInfoForDisplay.currency, locale)}
          originalPrice={
            discountPercent > 0
              ? formatMoney(productInfoForDisplay.originalPrice, productInfoForDisplay.currency, locale)
              : undefined
          }
          discountPercent={discountPercent > 0 ? discountPercent : undefined}
          onAddToCart={() => handleAddToCart(quantity)}
          loading={isAddingToCart}
          isAvailable={
            productInfoForDisplay.isAvailable && productInfoForDisplay.stock > 0
          }
        />
      )}
    </div>
  );
};

export default ProductDetailClient;
