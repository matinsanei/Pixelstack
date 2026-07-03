// src/app/(main)/products/components/ProductCardList.tsx

"use client";

import React, { useCallback, useMemo } from "react";
import Link from "next/link";
import SmartImage from "@/shared/ui/SmartImage";
import Icon from "@/shared/ui/AppIcon";
import type { Product } from "@/shared/types/filters";

interface ProductCardListProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const SALEOR_URL =
  process.env.NEXT_PUBLIC_SALEOR_URL || "http://saleor-api:8000";

const ProductCardList: React.FC<ProductCardListProps> = ({
  product,
  onAddToCart,
  onToggleWishlist,
  isInWishlist,
}) => {
  const outOfStock = useMemo(
    () =>
      product.isAvailable === false ||
      (product.stock != null && product.stock === 0),
    [product.isAvailable, product.stock]
  );

  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (onToggleWishlist) {
        onToggleWishlist(product.id);
      }
    },
    [onToggleWishlist, product.id]
  );

  const handleQuickAddToCart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!outOfStock) {
        onAddToCart(product.id);
      }
    },
    [onAddToCart, product.id, outOfStock]
  );

  const formatPrice = useCallback((price?: number | null) => {
    if (price === null || typeof price === "undefined") {
      return "N/A";
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  }, []);

  const discountPercentage = useMemo(() => {
    if (
      product.originalPrice &&
      product.price &&
      product.originalPrice > product.price
    ) {
      return Math.round(
        ((product.originalPrice - product.price) /
          product.originalPrice) *
          100
      );
    }
    return 0;
  }, [product.price, product.originalPrice]);

  const imageUrl = useMemo(() => {
    if (product.image && product.image.trim() !== "") {
      if (product.image.startsWith("http")) {
        return product.image;
      }
      return `${SALEOR_URL}${
        product.image.startsWith("/") ? "" : "/"
      }${product.image}`;
    }
    return undefined;
  }, [product.image]);

  return (
    <Link
      href={`/product/${product.slug || ""}`}
      className="group flex w-full bg-white rounded-2xl border border-gray-100 dark:border-white/[0.04] overflow-hidden cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.1)] dark:bg-[#16161a] dark:hover:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.5)]"
      aria-label={`View details of ${product.name}`}
    >
      <div className="relative w-1/3 sm:w-1/4 md:w-1/5 flex-shrink-0 aspect-square bg-gray-50 dark:bg-[#1a1a1f] overflow-hidden">
        <SmartImage
          src={imageUrl}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          sizes="(max-width: 640px) 33vw, 25vw"
        />

        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          {product.isNew && (
            <span className="inline-flex items-center bg-gray-900/80 backdrop-blur-md text-white text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md">
              New
            </span>
          )}

          {discountPercentage > 0 && (
            <span className="inline-flex items-center bg-gray-900/80 backdrop-blur-md text-white text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md">
              -{discountPercentage}%
            </span>
          )}
        </div>

        {outOfStock && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center">
            <span className="text-white text-[10px] font-semibold uppercase tracking-wider bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-grow p-4 sm:p-5 justify-between min-w-0">
        <div className="flex-grow">
          <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-gray-50 line-clamp-2 leading-snug mb-1.5 group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors">
            {product.name}
          </h3>

          {product.description && (
            <p className="hidden md:block text-xs text-gray-500 dark:text-gray-400 mb-3 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex items-end justify-between mt-3">
          <div className="flex flex-col items-start">
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight">
                {formatPrice(product.price)}
              </span>
            </div>

            {product.originalPrice &&
              product.price &&
              product.originalPrice > product.price && (
                <span className="text-xs text-gray-400 dark:text-gray-500 line-through mt-0.5">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
          </div>

          <div className="flex items-center gap-2">
            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-1">
                <Icon
                  name="Star"
                  size={13}
                  className="text-amber-400 fill-current"
                />
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {product.rating.toFixed(1)}
                </span>
              </div>
            )}

            {onToggleWishlist && (
              <button
                onClick={handleWishlistToggle}
                className={`p-2 rounded-full transition-colors ${
                  isInWishlist
                    ? "bg-gray-900 dark:bg-white text-white dark:text-gray-900"
                    : "bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/20 hover:text-gray-700 dark:hover:text-white"
                }`}
                aria-label={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
              >
                <Icon
                  name="Heart"
                  size={16}
                  className={isInWishlist ? "fill-current" : ""}
                />
              </button>
            )}

            <button
              onClick={handleQuickAddToCart}
              className={`flex items-center justify-center p-2 rounded-full transition-colors ${
                outOfStock
                  ? "bg-gray-100 dark:bg-white/5 text-gray-300 dark:text-gray-600 cursor-not-allowed"
                  : "bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-200"
              }`}
              disabled={outOfStock}
              aria-label={outOfStock ? "Unavailable" : "Quick add to cart"}
            >
              <Icon name="Plus" size={16} />
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(ProductCardList);
