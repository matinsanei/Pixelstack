"use client";

import React, { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Button from "@/shared/ui/Button";
import Container from "@/shared/ui/Container";
import { productHref } from "@/shared/utils/product-url";
import { FiChevronLeft, FiChevronRight, FiShoppingCart } from "react-icons/fi";
import { useTranslations, useLocale } from "next-intl";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";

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
  onAddToCart: (productId: string) => void;
}

/* -------------------------------------------------------------------------- */
/*                              Helper Functions                              */
/* -------------------------------------------------------------------------- */

/**
 * Formats price values using the Persian locale while preserving
 * the original currency provided by the backend.
 */
const formatPrice = (amount: number, currency: string, locale?: string): string => {
  return new Intl.NumberFormat(locale || undefined, {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 0,
  }).format(amount);
};

/* -------------------------------------------------------------------------- */
/*                              Product Card UI                               */
/* -------------------------------------------------------------------------- */

const ProductCard: React.FC<{
  product: Product;
  onProductClick: (product: Product) => void;
  onAddToCart: (productId: string) => void;
}> = ({ product, onProductClick, onAddToCart }) => {
  const { name, thumbnail, pricing } = product;
  const price = pricing?.priceRange?.start?.gross;
  const t = useTranslations("products");
  const locale = useLocale();

  const media: StrapiMedia | null = thumbnail?.url
    ? { url: thumbnail.url, alternativeText: thumbnail.alt }
    : null;
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
  });

  return (
    <div
      onClick={() => onProductClick(product)}
      className="group bg-white rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col hover:-translate-y-1"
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
          className={`w-full h-full object-cover transition-all duration-700 group-hover:scale-105`}
          fetchPriority="low"
          style={imgStyle}
        />
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <h3 className="text-lg font-semibold text-gray-800 mb-2 group-hover:text-blue-700 flex-grow">
          {name}
        </h3>

        <div className="flex items-center justify-between my-3">
          {price ? (
            <span className="text-lg font-bold text-gray-800">
              {formatPrice(price.amount, price.currency, locale)}
            </span>
          ) : (
            <span className="text-lg font-bold text-gray-500">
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
            onAddToCart(product.id);
          }}
        >
          <span className="me-2">{t("addToCart")}</span>
          <FiShoppingCart />
        </Button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                         Featured Products Component                        */
/* -------------------------------------------------------------------------- */

const FeaturedProducts: React.FC<FeaturedProductsProps> = ({
  title,
  subtitle,
  products = [],
  onAddToCart,
}) => {
  const ft = useTranslations("products");
  const router = useRouter();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleProductClick = useCallback(
    (product: Product) => {
      const href = productHref(product, locale);
      router.push(href || `/${locale}/product/${product.slug}`);
    },
    [router, locale]
  );

  const scroll = useCallback((direction: "next" | "prev") => {
    if (scrollContainerRef.current) {
      const scrollAmount = scrollContainerRef.current.offsetWidth;
      scrollContainerRef.current.scrollBy({
        left: direction === "next" ? scrollAmount : -scrollAmount,
        behavior: "smooth",
      });
    }
  }, []);

  return (
    <section className="py-12 bg-gray-50/50">
      <Container>
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-gray-800">{title}</h2>

            {subtitle && (
              <p className="text-base text-gray-600 mt-2">{subtitle}</p>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <button
              onClick={() => scroll("prev")}
              className="w-10 h-10 bg-white hover:bg-gray-100 rounded-full flex items-center justify-center border"
              aria-label={ft("prevSlide")}
            >
              {rtl ? <FiChevronRight size={20} /> : <FiChevronLeft size={20} />}
            </button>

            <button
              onClick={() => scroll("next")}
              className="w-10 h-10 bg-white hover:bg-gray-100 rounded-full flex items-center justify-center border"
              aria-label={ft("nextSlide")}
            >
              {rtl ? <FiChevronLeft size={20} /> : <FiChevronRight size={20} />}
            </button>
          </div>
        </div>

        <div
          ref={scrollContainerRef}
          className="grid gap-6 overflow-x-auto scrollbar-hide lg:grid-cols-4"
          style={{
            gridAutoFlow: "column",
            gridAutoColumns: "minmax(260px, 1fr)",
          }}
        >
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onProductClick={handleProductClick}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </Container>
    </section>
  );
};

export default FeaturedProducts;