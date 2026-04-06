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
      return "Unknown";
    }
    return new Intl.NumberFormat("en-US").format(price);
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
      className="flex w-full bg-white rounded-xl border border-gray-200 overflow-hidden cursor-pointer transition-shadow duration-300 hover:shadow-lg dark:bg-gray-800 dark:border-gray-700"
      aria-label={`View details of ${product.name}`}
    >
      <div className="relative w-1/3 sm:w-1/4 md:w-1/5 flex-shrink-0 aspect-square bg-gray-50 dark:bg-gray-700">
        <SmartImage
          src={imageUrl}
          alt={product.name}
          className="w-full h-full object-cover"
          sizes="(max-width: 640px) 33vw, 25vw"
        />

        {product.isNew && (
          <div className="absolute top-1 right-1 z-10 bg-primary-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full shadow-md">
            New ✨
          </div>
        )}

        {discountPercentage > 0 && (
          <div className="absolute top-1 left-1 z-10 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full shadow-md">
            {discountPercentage}% OFF
          </div>
        )}

        {outOfStock && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <span className="text-white font-semibold border border-white px-3 py-1 rounded-md text-xs">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-grow p-4 sm:p-5 justify-between">
        <div className="flex-grow">
          <h3 className="text-base sm:text-lg font-bold text-gray-800 line-clamp-2 leading-tight mb-2 hover:text-primary-600 transition-colors dark:text-gray-100">
            {product.name}
          </h3>

          {product.description && (
            <p className="hidden md:block text-sm text-gray-600 mb-3 line-clamp-2 dark:text-gray-300">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div className="flex flex-col items-start">
            <span className="text-lg sm:text-xl font-extrabold text-primary-700 dark:text-primary-400">
              {formatPrice(product.price)}{" "}
              <span className="text-sm font-normal">Toman</span>
            </span>

            {product.originalPrice &&
              product.price &&
              product.originalPrice > product.price && (
                <span className="text-xs text-gray-400 line-through mt-1">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
          </div>

          <div className="flex items-center gap-2">
            {onToggleWishlist && (
              <button
                onClick={handleWishlistToggle}
                className={`p-2 rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 ${
                  isInWishlist ? "text-red-500" : ""
                }`}
                aria-label={
                  isInWishlist
                    ? "Remove from wishlist"
                    : "Add to wishlist"
                }
              >
                <Icon
                  name="Heart"
                  size={20}
                  className={isInWishlist ? "fill-current" : ""}
                />
              </button>
            )}

            <button
              onClick={handleQuickAddToCart}
              className={`flex items-center justify-center p-2 rounded-full text-white transition-colors ${
                outOfStock
                  ? "bg-gray-300 cursor-not-allowed"
                  : "bg-primary-600 hover:bg-primary-700"
              }`}
              disabled={outOfStock}
              aria-label={
                outOfStock
                  ? "Unavailable"
                  : "Quick add to cart"
              }
            >
              <Icon name="Plus" size={20} />
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(ProductCardList);