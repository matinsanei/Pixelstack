'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { productHref } from '@/shared/utils/product-url';
import { Eye } from '@/generated-icons';
import { useTranslations, useLocale } from 'next-intl';
import { formatMoney } from '@/lib/format-money';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';
import { EmbroideryHoopIcon } from '@/shared/ui/EmbroideryIcons';

// ============================================================================
// Types
// ============================================================================

interface ProductThumbnail {
  url: string;
  alt?: string;
}

interface Pricing {
  priceRange: {
    start: {
      gross: {
        amount: number;
        currency: string;
      };
    };
  };
}

interface ProductData {
  id: string | number;
  name: string;
  slug: string;
  seoTitle?: string | null;
  thumbnail?: ProductThumbnail;
  pricing?: Pricing;
}

interface NewProductsProps {
  title?: string;
  enrichedProducts?: ProductData[];
  onAddToCart?: (productId: string | number) => void;
  // Allows extra props coming from backend responses without type errors
  [key: string]: unknown;
}

// ============================================================================
// Helpers
// ============================================================================

// Formats price values in the product's currency (from Saleor), locale-aware.
const formatPrice = (amount: number, currency?: string | null, locale?: string) => {
  return formatMoney(amount, currency, locale);
};

// ============================================================================
// Sub-Component: Product Card
// ============================================================================

const ProductCard: React.FC<{
  product: ProductData;
}> = ({ product }) => {
  const pt = useTranslations();
  const locale = useLocale();
  const { name, slug, thumbnail, pricing } = product;
  const priceObj = pricing?.priceRange?.start?.gross;

  const media: StrapiMedia | null = thumbnail?.url
    ? { url: thumbnail.url, alternativeText: thumbnail.alt }
    : null;
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
  });
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(thumbnail?.url && src && !src.includes('/error.svg') && !imgFailed);

  return (
    <Link href={productHref(product, locale) || '#'} prefetch={false} className="h-full block group">
      <article className="h-full rounded-xl p-1.5 bg-alabaster border border-hairline overflow-hidden relative">
        <div
          ref={setRef as React.RefCallback<HTMLDivElement>}
          className="relative w-full aspect-[4/5] rounded-lg outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 bg-[var(--bg-surface-muted)] overflow-hidden flex items-center justify-center"
        >
          {showImage ? (
            <Image
              src={src}
              alt={thumbnail?.alt || name}
              className="object-cover object-center"
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, (max-width: 1536px) 20vw, 17vw"
              quality={75}
              decoding="async"
              fetchPriority="low"
              style={imgStyle}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <EmbroideryHoopIcon size={32} className="text-[var(--text-muted)]/45" />
          )}

          {/* Quiet editorial badge */}
          <div className="absolute top-2.5 start-2.5 rounded-md bg-alabaster/85 text-moss-ink text-[11px] font-medium px-2 py-0.5 border border-hairline/80 z-10">
            {pt('common.new')}
          </div>

          {/* Subtle gradient scrim on hover (with proper bg-gradient-to-t) */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-footer-bg/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10" />
        </div>

        {/* Product Information */}
        <div className="py-3.5 px-1 flex flex-col gap-1.5 text-start">
          {/* Product Title */}
          <h3 className="text-forest-ink font-medium text-sm leading-6 line-clamp-2 min-h-[3rem] rtl:tracking-normal group-hover:text-moss-ink transition-colors">
            {name}
          </h3>

          {/* Pricing Section */}
          <div className="flex items-center justify-between mt-1 pt-3 border-t border-dashed border-gray-100 dark:border-white/10">
            {priceObj ? (
              <div className="flex flex-col items-start">
                <span className="text-gray-400 dark:text-gray-500 text-[10px] font-light">
                  {pt('common.price')}
                </span>

                <div className="flex items-center gap-1 text-gray-900 dark:text-gray-100">
                  <span className="text-lg font-bold">
                    {formatPrice(priceObj.amount, priceObj.currency, locale)}
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-gray-400 dark:text-gray-500 text-xs">
                {pt('common.contactForPrice')}
              </span>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
};

// ============================================================================
// Main Component
// ============================================================================

const NewProducts: React.FC<NewProductsProps> = ({
  title,
  enrichedProducts,
  items,
  ...props
}) => {
  // Supports multiple possible backend field names
  const productList = enrichedProducts || items || props.data;
  const t = useTranslations();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';

  // Safety guard: do not render the section if no products exist
  if (!Array.isArray(productList) || productList.length === 0) {
    return null;
  }

  return (
    <section className="w-full py-10 md:py-12 bg-white dark:bg-[#000000] transition-colors duration-300">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex items-end justify-between mb-8 pb-4 border-b border-gray-100 dark:border-white/5">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-[#E6E6E6] tracking-tight mb-2 relative inline-block">
              {title || t("products.title")}

              {/* Decorative accent dot */}
              <span className="absolute -top-1 -start-2 w-2 h-2 bg-zinc-900 rounded-full animate-pulse" />
            </h2>

            <p className="text-gray-500 dark:text-gray-400 text-sm hidden sm:block">
              {t("products.subtitle")}
            </p>
          </div>

          <Link
            href="/products"
            className="text-zinc-900 dark:text-zinc-100 text-sm font-semibold hover:text-zinc-700 dark:hover:text-white transition-colors flex items-center gap-1"
          >
            {t("products.viewAll")}
            <span>{rtl ? "\u2190" : "\u2192"}</span>
          </Link>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 gap-y-8 sm:gap-x-6">
          {productList.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(NewProducts);