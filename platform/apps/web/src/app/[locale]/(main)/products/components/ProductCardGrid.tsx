// src/app/(main)/products/components/ProductCardGrid.tsx

"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import SmartImage from "@/shared/ui/SmartImage";
import LottieBadge from "@/shared/ui/LottieBadge";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import type { Product } from "@/shared/types/filters";

interface ProductCardGridProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const ProductCardGrid: React.FC<ProductCardGridProps> = ({
  product,
  onToggleWishlist,
  isInWishlist = false,
}) => {
  const locale = useLocale();
  const t = useTranslations("product");
  const [isHeartAnimating, setIsHeartAnimating] = useState(false);
  const animationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const outOfStock = useMemo(
    () =>
      product.isAvailable === false ||
      (product.stock != null && product.stock === 0),
    [product.isAvailable, product.stock]
  );

  // Saleor "Show gross prices in storefront" toggle — cards show the gross
  // (tax-included) price when ON, consistent with the product page and cart.
  const displayGrossPrices = product.displayGrossPrices ?? true;
  const displayPrice = displayGrossPrices
    ? (product.grossPrice ?? product.price)
    : product.price;
  const originalPriceNet = product.originalPrice ?? 0;
  const displayOriginalPrice = displayGrossPrices
    ? (product.originalPriceGross ?? originalPriceNet)
    : originalPriceNet;

  const discountPercentage = useMemo(() => {
    if (displayOriginalPrice > 0 && displayPrice > 0 && displayOriginalPrice > displayPrice) {
      return Math.round(
        ((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100
      );
    }
    return 0;
  }, [displayPrice, displayOriginalPrice]);

  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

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

  const imageUrl = useMemo(() => {
    if (product.image && product.image.trim() !== "") {
      if (product.image.startsWith("http")) {
        return product.image;
      }

      const relativePath = product.image.startsWith("/media")
        ? product.image
        : `/media/${product.image}`;

      return relativePath;
    }

    return undefined;
  }, [product.image]);

  React.useEffect(() => {
    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, []);

  return (
    <Link
      href={productHref(product, locale) || `/${locale}/product/${product.slug || ""}`}
      className="group relative flex flex-col h-full w-full bg-white rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_60px_-12px_rgba(0,0,0,0.12)] dark:bg-[#16161a] dark:hover:shadow-[0_20px_60px_-12px_rgba(0,0,0,0.5)] border border-gray-100 dark:border-white/[0.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2"
      aria-label={`View details for ${product.name || "Unnamed Product"}`}
    >
      <div className="relative w-full aspect-[4/5] min-h-[240px] max-h-[340px] overflow-hidden bg-gray-50 dark:bg-[#1a1a1f]">
        <SmartImage
          src={imageUrl}
          alt={product.name || "Unnamed Product"}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          loading="lazy"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

        <div className="absolute top-3 left-3 right-3 flex items-start justify-between z-10">
          <div className="flex flex-col gap-1.5">
            {product.isNew && (
              <span className="inline-flex items-center gap-1 bg-gray-900/80 backdrop-blur-md text-white text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md">
                New
              </span>
            )}

            {discountPercentage > 0 && (
              <span className="inline-flex items-center gap-1 bg-gray-900/80 backdrop-blur-md text-white text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md">
                -{discountPercentage}%
              </span>
            )}
          </div>

          {onToggleWishlist && (
            <button
              onClick={handleWishlistToggle}
              className={`p-2 rounded-full backdrop-blur-md transition-all duration-300 transform active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${
                isInWishlist
                  ? "bg-gray-900/80 text-white shadow-lg opacity-100"
                  : "bg-white/80 text-gray-600 hover:bg-white hover:text-gray-900 opacity-0 group-hover:opacity-100 dark:bg-black/50 dark:text-gray-300 dark:hover:bg-black/70 dark:hover:text-white"
              } ${isHeartAnimating ? "scale-110" : ""}`}
              style={{
                transition: "transform 0.15s cubic-bezier(0.34, 1.2, 0.64, 1), opacity 0.3s ease, background-color 0.3s ease",
              }}
              aria-label={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
            >
              <Icon
                name="Heart"
                size={16}
                className={`${isInWishlist ? "fill-current" : ""} transition-transform duration-200 ${
                  isHeartAnimating ? "scale-110" : ""
                }`}
              />
            </button>
          )}
        </div>

        {outOfStock && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-20">
            <span className="bg-white/95 dark:bg-gray-900/95 text-gray-900 dark:text-white font-semibold text-xs uppercase tracking-wider px-4 py-2 rounded-lg">
              {t("outOfStock")}
            </span>
          </div>
        )}

        {product.animatedBadge?.lottie_file?.url && (
          <div className="absolute bottom-0 left-0 z-10">
            <LottieBadge
              animationUrl={product.animatedBadge.lottie_file.url}
              className="w-24 h-24 sm:w-28 sm:h-28"
            />
          </div>
        )}
      </div>

      {product.animatedBadge && (
        <div className="px-4 sm:px-5 pt-3 pb-1 bg-white dark:bg-[#16161a]">
          {product.animatedBadge.titleh1 && (
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 leading-tight">
              {product.animatedBadge.titleh1}
            </p>
          )}
          {product.animatedBadge.titleh2 && (
            <p className="text-[11px] text-gray-400 dark:text-gray-500 leading-tight">
              {product.animatedBadge.titleh2}
            </p>
          )}
          {product.animatedBadge.titleh3 && (
            <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-tight">
              {product.animatedBadge.titleh3}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col flex-grow p-4 sm:p-5 bg-white dark:bg-[#16161a]">
        <h3 className="text-sm sm:text-[15px] font-semibold text-gray-900 dark:text-gray-50 line-clamp-2 leading-snug mb-2.5 group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors duration-200">
          {product.name || "Unnamed Product"}
        </h3>

        <div className="mt-auto">
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col">
              {discountPercentage > 0 && (
                <span className="text-xs text-gray-400 dark:text-gray-500 line-through mb-0.5">
                  {formatMoney(displayOriginalPrice, product.currency, locale)}
                </span>
              )}
              <span className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight">
                {formatMoney(displayPrice, product.currency, locale)}
              </span>
            </div>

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
          </div>
        </div>
      </div>
    </Link>
  );
};

const arePropsEqual = (
  prevProps: ProductCardGridProps,
  nextProps: ProductCardGridProps
): boolean => {
  const prevProduct = prevProps.product;
  const nextProduct = nextProps.product;

  return (
    prevProduct.id === nextProduct.id &&
    prevProduct.price === nextProduct.price &&
    prevProduct.grossPrice === nextProduct.grossPrice &&
    prevProduct.originalPrice === nextProduct.originalPrice &&
    prevProduct.originalPriceGross === nextProduct.originalPriceGross &&
    prevProduct.displayGrossPrices === nextProduct.displayGrossPrices &&
    prevProduct.isAvailable === nextProduct.isAvailable &&
    prevProduct.stock === nextProduct.stock &&
    prevProduct.name === nextProduct.name &&
    prevProduct.image === nextProduct.image &&
    prevProduct.slug === nextProduct.slug &&
    prevProduct.isNew === nextProduct.isNew &&
    prevProduct.rating === nextProduct.rating &&
    prevProduct.animatedBadge === nextProduct.animatedBadge &&
    prevProps.isInWishlist === nextProps.isInWishlist &&
    prevProps.onToggleWishlist === nextProps.onToggleWishlist &&
    prevProps.onAddToCart === nextProps.onAddToCart
  );
};

export default React.memo(ProductCardGrid, arePropsEqual);
