"use client";

import React, { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Button from "@/shared/ui/Button";
import { productHref } from "@/shared/utils/product-url";
import { FiChevronLeft, FiChevronRight, FiEye } from "react-icons/fi";
import { useTranslations, useLocale } from "next-intl";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";
import { formatMoney } from "@/lib/format-money";
import { useMomentumCarousel } from "@/shared/hooks/useBlockCarousel";

/**
 * =========================================================
 * FeaturedProducts Component
 * PixelStack Enterprise UI Component Library
 * ---------------------------------------------------------
 * Displays a horizontally scrollable list of featured
 * products with optimized navigation and card rendering.
 * =========================================================
 */

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

interface Price {
  amount: number;
  currency: string;
}

interface Pricing {
  priceRange?: {
    start?: {
      gross: Price;
    };
  };
}

interface Product {
  id: string;
  slug: string;
  name: string;
  seoTitle?: string | null;
  thumbnail?: {
    url: string;
    alt?: string;
  };
  pricing?: Pricing;
}

interface FeaturedProductsProps {
  title: string;
  subtitle?: string;
  products?: Product[];
  // Kept for block-renderer compatibility (every block receives it);
  // no longer used — the card has no variant context to add anything.
  onAddToCart?: (productId: string) => void;
}

/* -------------------------------------------------------------------------- */
/*                              Helper Functions                              */
/* -------------------------------------------------------------------------- */

/**
 * Formats price values using the configured display currency (Toman),
 * locale-aware. Conversion from the stored (source) currency is handled
 * inside `formatMoney`.
 */
const formatPrice = (amount: number, currency: string, locale?: string): string => {
  return formatMoney(amount, currency, locale);
};

/* -------------------------------------------------------------------------- */
/*                              Product Card UI                               */
/* -------------------------------------------------------------------------- */

const ProductCard = React.memo<{
  product: Product;
  onProductClick: (product: Product) => void;
}>(({ product, onProductClick }) => {
  const { name, thumbnail, pricing } = product;
  const price = pricing?.priceRange?.start?.gross;
  const t = useTranslations("products");
  const locale = useLocale();

  const media: StrapiMedia | null = thumbnail?.url
    ? { url: thumbnail.url, alternativeText: thumbnail.alt }
    : null;
  const { src, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
  });

  // Suppress the click when the pointer actually dragged (Embla moves the
  // track under the cursor, so compare press vs release coordinates locally)
  const pressPosRef = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      onPointerDown={(e: React.PointerEvent) => {
        pressPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onClick={(e: React.MouseEvent) => {
        const p = pressPosRef.current;
        pressPosRef.current = null;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
        onProductClick(product);
      }}
      className="group bg-white dark:bg-[#0a0a0a] rounded-2xl border border-gray-100 dark:border-white/5 shadow-sm dark:shadow-none md:hover:shadow-md transition-colors duration-200 cursor-pointer flex flex-col w-full h-full"
    >
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="relative h-56 overflow-hidden rounded-t-2xl"
      >
        <Image
          src={src}
          alt={thumbnail?.alt || name}
          fill
          sizes="(max-width: 640px) 160px, (max-width: 768px) 180px, 240px"
          quality={75}
          decoding="async"
          draggable={false}
          className="w-full h-full object-cover md:group-hover:scale-105 transition-transform duration-300"
          fetchPriority="low"
          style={imgStyle}
          onError={(e) => {
            const el = e.currentTarget;
            if (!el.src.includes('/error.svg')) {
              el.src = '/error.svg';
            }
          }}
        />
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2 group-hover:text-zinc-900 dark:group-hover:text-white flex-grow">
          {name}
        </h3>

        <div className="flex items-center justify-between my-3">
          {price ? (
            <span className="text-lg font-bold text-gray-800 dark:text-gray-100">
              {formatPrice(price.amount, price.currency, locale)}
            </span>
          ) : (
            <span className="text-lg font-bold text-gray-500 dark:text-gray-400">
              {t("noProducts")}
            </span>
          )}
        </div>

        <Button
          variant="primary"
          size="sm"
          fullWidth
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            // Go to the product page so the shopper picks the variant
            // (e.g. color) there — the card has no variant context.
            onProductClick(product);
          }}
        >
          <span className="me-2">{t("viewProduct")}</span>
          <FiEye />
        </Button>
      </div>
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/*                         Featured Products Component                        */
/* -------------------------------------------------------------------------- */

const FeaturedProducts: React.FC<FeaturedProductsProps> = ({
  title,
  subtitle,
  products = [],
}) => {
  const ft = useTranslations("products");
  const router = useRouter();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  const direction = rtl ? 'rtl' : 'ltr';

  // Embla momentum carousel: free-mode momentum (touch + mouse drag),
  // RTL-aware, start-aligned, trimmed boundary gaps.
  const [emblaRef, emblaApi] = useMomentumCarousel({
    direction,
  });

  const handleProductClick = useCallback(
    (product: Product) => {
      // Click-vs-drag is filtered inside ProductCard (press/release coords).
      const href = productHref(product, locale);
      router.push(href || `/${locale}/product/${product.slug}`);
    },
    [router, locale]
  );

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  return (
    <section className="py-12 bg-gray-50/50 dark:bg-transparent overflow-hidden">
      <div className="w-full max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-gray-800 dark:text-[#E6E6E6]">{title}</h2>

            {subtitle && (
              <p className="text-base text-gray-600 dark:text-gray-400 mt-2">{subtitle}</p>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <button
              onClick={scrollPrev}
              className="w-10 h-10 bg-white dark:bg-[#0a0a0a] hover:bg-gray-100 dark:hover:bg-white/10 rounded-full flex items-center justify-center border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300"
              aria-label={ft("prevSlide")}
            >
              {rtl ? <FiChevronRight size={20} /> : <FiChevronLeft size={20} />}
            </button>

            <button
              onClick={scrollNext}
              className="w-10 h-10 bg-white dark:bg-[#0a0a0a] hover:bg-gray-100 dark:hover:bg-white/10 rounded-full flex items-center justify-center border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300"
              aria-label={ft("nextSlide")}
            >
              {rtl ? <FiChevronLeft size={20} /> : <FiChevronRight size={20} />}
            </button>
          </div>
        </div>

        {/* Embla momentum carousel viewport */}
        <div className="overflow-hidden !py-4 touch-pan-y select-none" ref={emblaRef} dir={direction} data-horizontal-scroll>
          <div className="flex gap-4 sm:gap-6" style={{ willChange: 'transform' }}>
            {products.map((product) => (
              <div
                key={product.id}
                className="flex-[0_0_240px] sm:flex-[0_0_260px] lg:flex-[0_0_280px] xl:flex-[0_0_300px] min-w-0 flex-shrink-0"
              >
                <ProductCard
                  product={product}
                  onProductClick={handleProductClick}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default React.memo(FeaturedProducts);