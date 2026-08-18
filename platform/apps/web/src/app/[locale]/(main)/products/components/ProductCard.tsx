"use client";

import React, { useCallback, useMemo } from "react";
import { logger } from "@/lib/logger";
import { formatMoney } from "@/lib/format-money";
import { useRouter } from "next/navigation";
import Icon from "@/shared/ui/AppIcon";
import SmartImage from "@/shared/ui/SmartImage";
import { productHref } from "@/shared/utils/product-url";
import { useTranslations, useLocale } from "next-intl";

/**
 * Product entity definition used by the ProductCard component.
 */
interface Product {
  id: string;
  name: string;
  slug?: string;
  globalId?: string;
  image?: string;
  price?: number;
  netPrice?: number;
  grossPrice?: number;
  displayGrossPrices?: boolean;
  originalPrice?: number;
  originalPriceGross?: number;
  currency?: string | null;
  rating?: number;
  isAvailable?: boolean;
  stock?: number;
  brand?: string;
}

/**
 * Props accepted by ProductCard.
 */
interface ProductCardProps {
  product: Product;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}


/**
 * Fallback image used when no product image is available.
 */
const DEFAULT_IMAGE = "/images/placeholder.png";

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onToggleWishlist,
  isInWishlist,
}) => {
  const router = useRouter();
  const t = useTranslations("product");
  const locale = useLocale();

  /**
   * Development diagnostic log.
   * Provides visibility into rendered product payloads.
   */
  logger.log("[ProductCard] Rendered product:", product);

  /**
   * Determines whether the product should be considered out of stock.
   */
  const outOfStock = useMemo(
    () => product.isAvailable === false || product.stock === 0,
    [product.isAvailable, product.stock]
  );

  /**
   * Saleor "Show gross prices in storefront" toggle — the card shows the gross
   * (tax-included) price when ON, consistent with the grid + product page.
   */
  const displayGrossPrices = product.displayGrossPrices ?? true;
  const displayPrice = displayGrossPrices
    ? (product.grossPrice ?? product.price ?? 0)
    : (product.price ?? 0);
  const originalPriceNet = product.originalPrice ?? 0;
  const displayOriginalPrice = displayGrossPrices
    ? (product.originalPriceGross ?? originalPriceNet)
    : originalPriceNet;

  /**
   * Calculates discount percentage when displayOriginalPrice > displayPrice.
   */
  const discountPercentage = useMemo(() => {
    if (
      displayOriginalPrice > 0 &&
      displayPrice > 0 &&
      displayOriginalPrice > displayPrice
    ) {
      return Math.round(
        ((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100
      );
    }
    return 0;
  }, [displayPrice, displayOriginalPrice]);

  /**
   * Validates whether the product has a usable numeric price.
   */
  const hasValidPrice = useMemo(
    () =>
      displayPrice !== null &&
      typeof displayPrice !== "undefined" &&
      displayPrice > 0,
    [displayPrice]
  );

  /**
   * Resolves the product image URL.
   *
   * Handles three scenarios:
   * 1. Missing image → fallback placeholder
   * 2. Absolute URL → returned directly
   * 3. Relative path → normalized and prefixed with the Saleor media host
   */
  const imageUrl = useMemo(() => {
    if (
      !product.image ||
      typeof product.image !== "string" ||
      product.image.trim() === ""
    ) {
      logger.log(
        `[ProductCard] Missing image for product ${product.id}, using fallback`
      );
      return DEFAULT_IMAGE;
    }

    if (product.image.startsWith("http")) {
      logger.log(
        `[ProductCard] Using absolute image for product ${product.id}: ${product.image}`
      );
      return product.image;
    }

    let relative = product.image;

    if (!relative.startsWith("/media")) {
      relative = `/media/${relative.replace(/^\/+/, "")}`;
    }

    const fullUrl = relative;

    logger.log(
      `[ProductCard] Resolved relative image for product ${product.id}: ${fullUrl}`
    );

    return fullUrl;
  }, [product.image, product.id]);

  /**
   * Diagnostic log prior to image rendering.
   */
  logger.log(
    `[ProductCard] Rendering image for product ${product.id} with src: ${imageUrl}`
  );

  /**
   * Handles wishlist toggle interaction.
   * Stops event propagation to prevent card navigation.
   */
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

  /**
   * Navigates to the product detail page (canonical id-based URL).
   */
  const handleCardClick = useCallback(() => {
    const href = productHref(product, locale);
    if (href) {
      router.push(href);
    } else if (product.slug) {
      router.push(`/${locale}/product/${product.slug}`);
    }
  }, [router, product, locale]);

  /**
   * Formats price for the Persian locale.
   */
  const formatPrice = useCallback((price?: number) => {
    if (typeof price !== "number") return "";
    return formatMoney(price, product.currency, "fa-IR");
  }, [product.currency]);

  return (
    <div
      onClick={handleCardClick}
      className="group flex flex-col h-full bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-primary-200 dark:hover:border-primary-500 overflow-visible cursor-pointer transition-all duration-300"
      role="button"
      tabIndex={0}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleCardClick();
        }
      }}
    >
      <div
        className="
          relative
          w-full
          aspect-square
          min-h-[180px]
          max-h-[260px]
          overflow-hidden
          bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800
          rounded-t-2xl
          flex
          items-center
          justify-center
        "
      >
        <SmartImage
          src={imageUrl}
          alt={product.name || "Product"}
          className="object-cover object-center transition-all duration-500 group-hover:scale-110"
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          quality={75}
          priority={false}
        />

        {discountPercentage > 0 && (
          <div className="absolute top-3 left-3 z-10 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
            {discountPercentage}% OFF
          </div>
        )}

        {onToggleWishlist && (
          <button
            onClick={handleWishlistToggle}
            className={`absolute top-3 right-3 z-10 p-2.5 rounded-full bg-white/95 dark:bg-gray-800/95 shadow-lg transition-all duration-300 hover:bg-white dark:hover:bg-gray-700 hover:scale-110 opacity-0 group-hover:opacity-100 ${
              isInWishlist
                ? "text-red-500 shadow-red-200 dark:shadow-red-900"
                : "text-gray-500 dark:text-gray-300 hover:text-red-500"
            }`}
            aria-label={
              isInWishlist
                ? "Remove from wishlist"
                : "Add to wishlist"
            }
          >
            <Icon
              name="Heart"
              size={18}
              className={isInWishlist ? "fill-current" : ""}
            />
          </button>
        )}

        {outOfStock && (
          <div className="absolute inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center rounded-t-2xl">
            <div className="bg-white/95 dark:bg-gray-800/95 px-4 py-2 rounded-lg shadow-lg">
              <span className="text-gray-800 dark:text-gray-100 font-semibold text-sm">
                {t("outOfStock")}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-3">
        {product.brand && (
          <span className="text-xs font-medium text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-1.5 py-0.5 rounded-full self-start mb-2">
            {product.brand}
          </span>
        )}

        <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100 line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors flex-grow">
          {product.name || "Unnamed Product"}
        </h3>

        <div className="mt-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col items-end">
              {hasValidPrice ? (
                <span className="text-base font-bold text-gray-800 dark:text-gray-50">
                  {formatPrice(displayPrice)}
                </span>
              ) : (
                <span className="text-sm font-normal text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full">
                  Contact for price
                </span>
              )}

              {discountPercentage > 0 && (
                <span className="text-xs font-normal text-gray-400 dark:text-gray-500 line-through">
                  {formatPrice(displayOriginalPrice)}
                </span>
              )}
            </div>

            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-0.5">
                <span className="text-xs text-gray-700 dark:text-gray-200 font-medium">
                  {product.rating.toFixed(1)}
                </span>
                <Icon
                  name="Star"
                  size={14}
                  className="text-yellow-400 fill-current"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProductCard);