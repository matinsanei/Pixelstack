'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { productHref } from '@/shared/utils/product-url';
import { Eye } from '@phosphor-icons/react';
import { useTranslations, useLocale } from 'next-intl';
import { formatMoney } from '@/lib/format-money';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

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

  return (
    <Link href={productHref(product, locale) || '#'} prefetch={false} className="h-full block group">
      <article className="h-full bg-white dark:bg-[#141419] rounded-2xl border border-gray-100 dark:border-white/5 overflow-hidden relative transition-[transform,box-shadow,border-color] duration-300 ease-out shadow-sm dark:shadow-none hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:hover:shadow-lg hover:border-purple-200 dark:hover:border-purple-500/30 hover:-translate-y-1">
        <div
          ref={setRef as React.RefCallback<HTMLDivElement>}
          className="relative w-full aspect-[4/5] bg-gray-50 dark:bg-white/5 overflow-hidden"
        >
          <Image
            src={src}
            alt={thumbnail?.alt || name}
            className={`object-cover object-center transition-transform duration-700 group-hover:scale-110`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, (max-width: 1536px) 20vw, 17vw"
            quality={70}
            decoding="async"
            fetchPriority="low"
            style={imgStyle}
          />

          {/* Badge: New Product */}
          <div className="absolute top-3 start-3 bg-purple-600 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm z-10">
{pt('common.new')}
          </div>

          {/* Action Overlay (visible on hover for desktop devices) —
              single "view product" affordance; the whole card already links
              to the product page where the shopper picks the variant */}
          <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-20 flex gap-2 justify-center pb-6 bg-gradient-to-t from-white/90 to-transparent dark:from-[#141419]/95 dark:to-transparent pt-10">
            <span
              className="
                bg-gray-900 dark:bg-white text-white dark:text-gray-900
                ps-4 pe-5 py-2.5 rounded-full
                hover:bg-purple-600 dark:hover:bg-purple-500 dark:hover:text-white
                transition-colors shadow-lg
                flex items-center gap-2 text-sm font-semibold
              "
            >
              <Eye size={18} />
              {pt('products.viewProduct')}
            </span>
          </div>
        </div>

        {/* Product Information */}
        <div className="p-4 flex flex-col gap-2">
          {/* Product Title */}
          <h3 className="text-gray-800 dark:text-gray-100 font-medium text-sm leading-6 line-clamp-2 min-h-[3rem] group-hover:text-purple-600 dark:group-hover:text-[#C084FC] transition-colors">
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
    <section className="w-full py-10 md:py-12 bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex items-end justify-between mb-8 pb-4 border-b border-gray-100 dark:border-white/5">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-[#E6E6E6] tracking-tight mb-2 relative inline-block">
              {title || t("products.title")}

              {/* Decorative accent dot */}
              <span className="absolute -top-1 -start-2 w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
            </h2>

            <p className="text-gray-500 dark:text-gray-400 text-sm hidden sm:block">
              {t("products.subtitle")}
            </p>
          </div>

          <Link
            href="/products"
            className="text-purple-600 dark:text-[#C084FC] text-sm font-semibold hover:text-purple-800 dark:hover:text-purple-300 transition-colors flex items-center gap-1"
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

export default NewProducts;