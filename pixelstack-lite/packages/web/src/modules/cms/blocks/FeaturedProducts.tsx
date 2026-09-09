"use client";

import React, { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Button from "@/shared/ui/Button";
import Container from "@/shared/ui/Container";
import { FiChevronLeft, FiChevronRight, FiShoppingCart } from "react-icons/fi";
import { useTranslations } from "next-intl";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";
import type { Swiper as SwiperType } from "swiper";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, A11y } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";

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
const formatPrice = (amount: number, currency: string): string => {
  return new Intl.NumberFormat("fa-IR", {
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
  onProductClick: (slug: string) => void;
  onAddToCart: (productId: string) => void;
}> = ({ product, onProductClick, onAddToCart }) => {
  const { name, thumbnail, pricing } = product;
  const price = pricing?.priceRange?.start?.gross;
  const t = useTranslations("products");

  const media: StrapiMedia | null = thumbnail?.url
    ? { url: thumbnail.url, alternativeText: thumbnail.alt }
    : null;
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
  });

  return (
    <div
      onClick={() => onProductClick(product.slug)}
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
              {formatPrice(price.amount, price.currency)}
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
          <span className="ml-2">{t("addToCart")}</span>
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
  const router = useRouter();
  const [swiperInstance, setSwiperInstance] = React.useState<SwiperType | null>(null);

  /**
   * Navigates to the product detail page.
   */
  const handleProductClick = useCallback(
    (productSlug: string) => {
      router.push(`/product/${productSlug}`);
    },
    [router]
  );

  /**
   * Scrolls the horizontal product list.
   */
  const scroll = useCallback((direction: "next" | "prev") => {
    if (!swiperInstance) return;
    if (direction === "next") {
      swiperInstance.slideNext();
    } else {
      swiperInstance.slidePrev();
    }
  }, [swiperInstance]);

  /**
   * Prevent rendering when no products exist.
   */
  if (!products || products.length === 0) {
    return null;
  }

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
              aria-label="Previous slide"
            >
              <FiChevronRight size={20} />
            </button>

            <button
              onClick={() => scroll("next")}
              className="w-10 h-10 bg-white hover:bg-gray-100 rounded-full flex items-center justify-center border"
              aria-label="Next slide"
            >
              <FiChevronLeft size={20} />
            </button>
          </div>
        </div>

        <Swiper
          modules={[Navigation, A11y]}
          onSwiper={setSwiperInstance}
          spaceBetween={24}
          slidesPerView={1.2}
          breakpoints={{
            480: { slidesPerView: 1.5 },
            640: { slidesPerView: 2.2 },
            768: { slidesPerView: 3.2 },
            1024: { slidesPerView: 4 },
          }}
          className="w-full !pb-4"
        >
          {products.map((product) => (
            <SwiperSlide key={product.id} className="h-auto">
              <ProductCard
                product={product}
                onProductClick={handleProductClick}
                onAddToCart={onAddToCart}
              />
            </SwiperSlide>
          ))}
        </Swiper>
      </Container>
    </section>
  );
};

export default FeaturedProducts;