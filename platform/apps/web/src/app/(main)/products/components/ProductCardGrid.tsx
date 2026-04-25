// src/app/(main)/products/components/ProductCardGrid.tsx

"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SmartImage from "@/shared/ui/SmartImage";
import Icon from "@/shared/ui/AppIcon";
import type { Product } from "@/shared/types/filters";

interface ProductCardGridProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

/**
 * Base URL for Saleor media assets.
 * Falls back to the internal service URL if the environment variable is not defined.
 */
const SALEOR_URL =
  process.env.NEXT_PUBLIC_SALEOR_URL || "http://saleor-api:8000";

/**
 * Formats price as USD currency string.
 * Uses Intl.NumberFormat for consistent, locale-aware formatting.
 */
const formatCurrency = (price?: number | null): string => {
  if (price === null || typeof price === "undefined") {
    return "N/A";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
};

const ProductCardGrid: React.FC<ProductCardGridProps> = ({
  product,
  onToggleWishlist,
  isInWishlist = false,
}) => {
  const [isHeartAnimating, setIsHeartAnimating] = useState(false);
  const animationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Determines whether the product should be treated as out of stock.
   * The product is considered unavailable if:
   * - `isAvailable` is explicitly false
   * - stock value exists and equals zero
   */
  const outOfStock = useMemo(
    () =>
      product.isAvailable === false ||
      (product.stock != null && product.stock === 0),
    [product.isAvailable, product.stock]
  );

  /**
   * Calculates the discount percentage if an original price exists
   * and the current price is lower than the original.
   */
  const discountPercentage = useMemo(() => {
    if (
      product.originalPrice &&
      product.price &&
      product.originalPrice > product.price
    ) {
      return Math.round(
        ((product.originalPrice - product.price) / product.originalPrice) * 100
      );
    }
    return 0;
  }, [product.price, product.originalPrice]);

  /**
   * Handles wishlist toggle action with micro-animation feedback.
   * Prevents navigation because the card itself is wrapped in a Link component.
   */
  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Trigger heartbeat animation
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
      setIsHeartAnimating(true);
      animationTimeoutRef.current = setTimeout(() => {
        setIsHeartAnimating(false);
      }, 300);

      if (onToggleWishlist) {
        onToggleWishlist(product.id);
      }
    },
    [onToggleWishlist, product.id]
  );

  /**
   * Resolves the product image URL.
   *
   * Logic:
   * - If the image already contains a full URL, use it directly.
   * - If it is a relative media path, prefix it with the Saleor media base URL.
   * - If no image exists, return undefined so SmartImage can handle fallback behavior.
   */
  const imageUrl = useMemo(() => {
    if (product.image && product.image.trim() !== "") {
      if (product.image.startsWith("http")) {
        return product.image;
      }

      const relativePath = product.image.startsWith("/media")
        ? product.image
        : `/media/${product.image}`;

      return `${SALEOR_URL}${relativePath}`;
    }

    return undefined;
  }, [product.image]);

  // Cleanup animation timeout on unmount
  React.useEffect(() => {
    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, []);

  return (
    <Link
      href={`/product/${product.slug || ""}`}
      className="group relative flex flex-col h-full w-full bg-white rounded-xl overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-primary-500/10 dark:bg-gray-900 will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
      aria-label={`View details for ${product.name || "Unnamed Product"}`}
    >
      {/* Product Image Container - No gradient overlay, pure performance */}
<div className="relative w-full aspect-square min-h-[240px] max-h-[340px] overflow-hidden bg-gray-100 dark:bg-[#18181f]">        <SmartImage
          src={imageUrl}
          alt={product.name || "Unnamed Product"}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-110 will-change-transform"
          style={{
            backfaceVisibility: "hidden",
            transform: "translateZ(0)",
            imageRendering: "auto",
          }}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          loading="lazy"
        />

        {/* Badge container (New / Discount) */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between z-10">
          <div className="flex flex-col gap-2">
            {product.isNew && (
              <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg backdrop-blur-sm">
                <Icon name="Sparkles" size={12} />
                New
              </span>
            )}

            {discountPercentage > 0 && (
              <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg backdrop-blur-sm">
                <Icon name="Tag" size={12} />
                {discountPercentage}% OFF
              </span>
            )}
          </div>

          {/* Enhanced Wishlist Button with Micro-Interactions */}
          {onToggleWishlist && (
            <button
              onClick={handleWishlistToggle}
              className={`relative p-2.5 rounded-xl backdrop-blur-md transition-all duration-300 transform active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 ${
                isInWishlist
                  ? "bg-rose-500 text-white shadow-lg shadow-rose-500/50 opacity-100 scale-100"
                  : "bg-white/90 text-gray-600 hover:bg-rose-500 hover:text-white hover:shadow-lg hover:shadow-rose-500/50 dark:bg-gray-800/90 dark:text-gray-300 opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100"
              } ${isHeartAnimating ? "scale-110" : ""}`}
              style={{
                transition: "transform 0.15s cubic-bezier(0.34, 1.2, 0.64, 1)",
              }}
              aria-label={
                isInWishlist ? "Remove from wishlist" : "Add to wishlist"
              }
            >
              <Icon
                name="Heart"
                size={18}
                className={`${isInWishlist ? "fill-current" : ""} transition-transform duration-200 ${
                  isHeartAnimating ? "scale-110" : ""
                }`}
              />
            </button>
          )}
        </div>

        {/* Out-of-stock overlay with better UX */}
        {outOfStock && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20 pointer-events-none">
            <div className="bg-white/95 dark:bg-gray-900/95 px-6 py-3 rounded-xl shadow-2xl transform transition-transform duration-300 group-hover:scale-105">
              <span className="text-gray-900 dark:text-white font-bold text-sm">
                Out of Stock
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Product content section */}
<div className="flex flex-col flex-grow p-4 bg-white dark:bg-[#18181f]">
        {/* Product name */}
        <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-2 leading-snug mb-3 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors duration-200">
          {product.name || "Unnamed Product"}
        </h3>

        {/* Pricing and rating section */}
        <div className="mt-auto">
          <div className="flex items-end justify-between gap-3">
            {/* Price display - using centralized formatter */}
            <div className="flex flex-col">
              {discountPercentage > 0 && (
                <span className="text-xs text-gray-400 dark:text-gray-500 line-through mb-1">
                  {formatCurrency(product.originalPrice)}
                </span>
              )}

              <div className="flex items-baseline gap-1.5">
                <span className="text-lg sm:text-xl font-black text-gray-900 dark:text-white">
                  {formatCurrency(product.price)}
                </span>
              </div>
            </div>

            {/* Product rating */}
            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1.5 rounded-lg">
                <Icon
                  name="Star"
                  size={14}
                  className="text-amber-400 fill-current"
                />
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  {product.rating.toFixed(1)}
                </span>
              </div>
            )}
          </div>

          {/* Quick view indicator with smooth animation */}
          <div className="mt-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 will-change-transform">
            <div className="w-full bg-gradient-to-r from-primary-600 to-primary-500 text-white text-center text-sm font-bold py-2.5 rounded-lg shadow-lg shadow-primary-500/30 transform transition-transform duration-200 hover:scale-[1.02] active:scale-98">
              Quick View
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};

/**
 * Custom comparison function for React.memo to prevent unnecessary re-renders
 * Only re-renders when critical product data or wishlist state changes
 */
const arePropsEqual = (
  prevProps: ProductCardGridProps,
  nextProps: ProductCardGridProps
): boolean => {
  const prevProduct = prevProps.product;
  const nextProduct = nextProps.product;

  return (
    prevProduct.id === nextProduct.id &&
    prevProduct.price === nextProduct.price &&
    prevProduct.originalPrice === nextProduct.originalPrice &&
    prevProduct.isAvailable === nextProduct.isAvailable &&
    prevProduct.stock === nextProduct.stock &&
    prevProduct.name === nextProduct.name &&
    prevProduct.image === nextProduct.image &&
    prevProduct.slug === nextProduct.slug &&
    prevProduct.isNew === nextProduct.isNew &&
    prevProduct.rating === nextProduct.rating &&
    prevProps.isInWishlist === nextProps.isInWishlist &&
    prevProps.onToggleWishlist === nextProps.onToggleWishlist &&
    prevProps.onAddToCart === nextProps.onAddToCart
  );
};

export default React.memo(ProductCardGrid, arePropsEqual);