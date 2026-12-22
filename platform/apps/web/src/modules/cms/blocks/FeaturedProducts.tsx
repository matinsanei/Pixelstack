"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { productHref } from "@/shared/utils/product-url";
import { FiChevronLeft, FiChevronRight, FiEye } from "react-icons/fi";
import { useTranslations, useLocale } from "next-intl";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";
import { formatMoney } from "@/lib/format-money";
import { EmbroideryHoopIcon } from "@/shared/ui/EmbroideryIcons";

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
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(thumbnail?.url && src && !src.includes('/error.svg') && !imgFailed);

  // Suppress the click when the pointer actually dragged (Embla moves the
  // track under the cursor, so compare press vs release coordinates locally)
  const pressPosRef = useRef<{ x: number; y: number } | null>(null);

  return (
    <Link
      href={productHref(product, locale) || '#'}
      prefetch={false}
      onPointerDown={(e: React.PointerEvent) => {
        pressPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onClick={(e: React.MouseEvent) => {
        const p = pressPosRef.current;
        pressPosRef.current = null;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) {
          e.preventDefault();
          return;
        }
        onProductClick(product);
      }}
      className="group rounded-xl p-1.5 bg-alabaster border border-hairline flex flex-col w-full h-full text-start"
    >
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="relative aspect-[4/5] rounded-lg outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 overflow-hidden bg-[var(--bg-surface-muted)] flex items-center justify-center"
      >
        {showImage ? (
          <Image
            src={src}
            alt={thumbnail?.alt || name}
            fill
            sizes="(max-width: 640px) 168px, (max-width: 1024px) 220px, 270px"
            quality={75}
            decoding="async"
            draggable={false}
            className="w-full h-full object-cover"
            fetchPriority="low"
            style={imgStyle}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <EmbroideryHoopIcon size={32} className="text-[var(--text-muted)]/45" />
        )}
      </div>

      <div className="py-2.5 sm:py-3 px-1 flex flex-col flex-grow">
        <h3 className="text-[13px] sm:text-sm font-medium text-[var(--text-primary)] mb-2 leading-snug line-clamp-2 rtl:tracking-normal group-hover:text-[#425531] dark:group-hover:text-[#A3BC88] flex-grow transition-colors duration-150">
          {name}
        </h3>

        <div className="flex items-center justify-between gap-2 pt-1">
          {price ? (
            <span className="text-[13px] sm:text-sm font-bold text-[#425531] dark:text-[#A3BC88] tabular-nums">
              {formatPrice(price.amount, price.currency, locale)}
            </span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              {t("noProducts")}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] shrink-0">
            <span className="hidden sm:inline">{t("viewProduct")}</span>
            <FiEye className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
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

  const scrollRef = useRef<HTMLDivElement>(null);

  const handleProductClick = useCallback(
    (product: Product) => {
      const href = productHref(product, locale);
      router.push(href || `/${locale}/product/${product.slug}`);
    },
    [router, locale]
  );

  const scrollByDir = useCallback((dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: (rtl ? -dir : dir) * step, behavior: 'smooth' });
  }, [rtl]);

  const scrollPrev = useCallback(() => scrollByDir(-1), [scrollByDir]);
  const scrollNext = useCallback(() => scrollByDir(1), [scrollByDir]);

  return (
    <section className="py-10 sm:py-12 bg-[var(--bg-canvas)] overflow-hidden">
      <div className="w-full max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 mb-5 sm:mb-7">
          <div className="min-w-0">
            <h2 className="font-heading text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">{title}</h2>

            {subtitle && (
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5">{subtitle}</p>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              onClick={scrollPrev}
              className="w-10 h-10 bg-[var(--bg-surface)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] rounded-full flex items-center justify-center border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors duration-150 enabled:active:scale-[0.96]"
              aria-label={ft("prevSlide")}
            >
              {rtl ? <FiChevronRight size={20} /> : <FiChevronLeft size={20} />}
            </button>

            <button
              onClick={scrollNext}
              className="w-10 h-10 bg-[var(--bg-surface)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] rounded-full flex items-center justify-center border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors duration-150 enabled:active:scale-[0.96]"
              aria-label={ft("nextSlide")}
            >
              {rtl ? <FiChevronLeft size={20} /> : <FiChevronRight size={20} />}
            </button>
          </div>
        </div>

        {/* Native compositor-thread horizontal scroll (Digikala-style 120Hz momentum) */}
        <div
          ref={scrollRef}
          dir={direction}
          data-horizontal-scroll
          className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar overscroll-x-contain snap-x snap-proximity py-2"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {products.map((product) => (
            <div
              key={product.id}
              className="flex-[0_0_168px] sm:flex-[0_0_220px] lg:flex-[0_0_250px] xl:flex-[0_0_270px] min-w-0 shrink-0 snap-start"
            >
              <ProductCard
                product={product}
                onProductClick={handleProductClick}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(FeaturedProducts);