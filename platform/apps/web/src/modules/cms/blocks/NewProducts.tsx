'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { productHref } from '@/shared/utils/product-url';
import { ShoppingCart, Eye } from '@phosphor-icons/react';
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
  onAddToCart?: (id: string | number) => void;
}> = ({ product, onAddToCart }) => {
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
    <Link href={productHref(product, locale) || '#'} className="h-full block group">
      <article className="h-full bg-white rounded-2xl border border-gray-100 overflow-hidden relative transition-all duration-300 ease-out hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:border-blue-100 hover:-translate-y-1">
        <div
          ref={setRef as React.RefCallback<HTMLDivElement>}
          className="relative w-full aspect-[4/5] bg-gray-50 overflow-hidden"
        >
          <Image
            src={src}
            alt={thumbnail?.alt || name}
            className={`object-cover object-center transition-all duration-700 group-hover:scale-110`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, (max-width: 1536px) 20vw, 17vw"
            fetchPriority="low"
            style={imgStyle}
          />

          {/* Badge: New Product */}
          <div className="absolute top-3 start-3 bg-blue-600 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm z-10">
{pt('common.new')}
          </div>

          {/* Action Overlay (visible on hover for desktop devices) */}
          <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-20 flex gap-2 justify-center pb-6 bg-gradient-to-t from-white/90 to-transparent pt-10">
            <button
              onClick={(e) => {
                e.preventDefault();
                if (onAddToCart) onAddToCart(product.id);
              }}
              className="
                bg-gray-900 text-white p-3 rounded-full
                hover:bg-blue-600 transition-colors shadow-lg
                flex items-center justify-center
              "
              title={pt('products.addToCart')}
            >
              <ShoppingCart size={18} />
            </button>

            <div className="bg-white text-gray-700 border border-gray-200 p-3 rounded-full shadow-lg flex items-center justify-center">
              <Eye size={18} />
            </div>
          </div>
        </div>

        {/* Product Information */}
        <div className="p-4 flex flex-col gap-2">
          {/* Product Title */}
          <h3 className="text-gray-800 font-medium text-sm leading-6 line-clamp-2 min-h-[3rem] group-hover:text-blue-600 transition-colors">
            {name}
          </h3>

          {/* Pricing Section */}
          <div className="flex items-center justify-between mt-1 pt-3 border-t border-dashed border-gray-100">
            {priceObj ? (
              <div className="flex flex-col items-start">
                <span className="text-gray-400 text-[10px] font-light">
                  {pt('common.price')}
                </span>

                <div className="flex items-center gap-1 text-gray-900">
                  <span className="text-lg font-bold">
                    {formatPrice(priceObj.amount, priceObj.currency, locale)}
                  </span>

                  <span className="text-xs font-light text-gray-500">
                    {pt('common.toman')}
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-gray-400 text-xs">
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
  onAddToCart,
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
    <section className="w-full py-16 bg-white">
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex items-end justify-between mb-8 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight mb-2 relative inline-block">
              {title || t("products.title")}

              {/* Decorative accent dot */}
              <span className="absolute -top-1 -start-2 w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            </h2>

            <p className="text-gray-500 text-sm hidden sm:block">
              {t("products.subtitle")}
            </p>
          </div>

          <Link
            href="/products"
            className="text-blue-600 text-sm font-semibold hover:text-blue-800 transition-colors flex items-center gap-1"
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
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default NewProducts;