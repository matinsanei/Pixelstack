// src/app/(main)/products/components/ProductCardList.tsx
// Enterprise Product Card — List View
// Mirrors the same discount data flow as ProductCardGrid:
//   originalPrice > price ⟹ sale badge + strikethrough. Zero extra queries.

"use client";

import React, { useCallback, useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import SmartImage from "@/shared/ui/SmartImage";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import type { Product } from "@/shared/types/filters";

interface ProductCardListProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const ProductCardList: React.FC<ProductCardListProps> = ({
  product,
  onAddToCart,
  onToggleWishlist,
  isInWishlist,
}) => {
  const locale = useLocale();
  const t = useTranslations("product");

  const outOfStock = useMemo(
    () =>
      product.isAvailable === false ||
      (product.stock != null && product.stock === 0),
    [product.isAvailable, product.stock],
  );

  // GROSS price — tax-included, consistent with grid + cart + product page.
  const displayPrice = product.grossPrice ?? product.price ?? 0;
  const displayOriginalPrice =
    product.originalPriceGross ?? product.originalPrice ?? 0;

  const discountPercentage = useMemo(() => {
    if (
      displayOriginalPrice > 0 &&
      displayPrice > 0 &&
      displayOriginalPrice > displayPrice
    ) {
      return Math.round(
        ((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100,
      );
    }
    return 0;
  }, [displayPrice, displayOriginalPrice]);

  const savingsAmount = discountPercentage > 0
    ? displayOriginalPrice - displayPrice
    : 0;

  const imageUrl = useMemo(() => {
    if (!product.image?.trim()) return undefined;
    if (product.image.startsWith("http") || product.image.startsWith("/images/")) return product.image;
    return product.image.startsWith("/media")
      ? product.image
      : `/media/${product.image}`;
  }, [product.image]);

  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onToggleWishlist?.(product.id);
    },
    [onToggleWishlist, product.id],
  );

  const handleQuickAdd = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!outOfStock) onAddToCart(product.id);
    },
    [onAddToCart, product.id, outOfStock],
  );

  const href =
    productHref(product, locale) ||
    `/${locale}/product/${product.slug || ""}`;

  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={`مشاهده جزئیات ${product.name}`}
      className="
        group flex w-full
        bg-white dark:bg-[#0a0a0a]
        rounded-xl overflow-hidden
        border border-gray-100 dark:border-white/[0.04]
        transition-all duration-200
        hover:border-gray-200 dark:hover:border-white/10
        hover:shadow-md dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.3)]
        focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400
      "
    >
      {/* ── Thumbnail ─────────────────────────────────────────────────────── */}
      <div className="relative w-[120px] sm:w-[150px] md:w-[170px] flex-shrink-0 overflow-hidden bg-gray-50 dark:bg-[#0a0a0a]">
        <SmartImage
          src={imageUrl}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 120px, 170px"
        />

        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          {product.isNew && (
            <span className="inline-flex items-center bg-gray-900/80 backdrop-blur-md text-white text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md">
              جدید
            </span>
          )}
          {discountPercentage > 0 && (
            <span className="inline-flex items-center gap-0.5 bg-red-500 text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shadow-[0_2px_6px_rgba(239,68,68,0.35)]">
              <Icon name="Tag" size={8} />
              -{discountPercentage}%
            </span>
          )}
        </div>

        {outOfStock && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center">
            <span className="text-white text-[10px] font-semibold uppercase tracking-wider bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-md">
              {t("outOfStock")}
            </span>
          </div>
        )}
      </div>

      {/* ── Content area ─────────────────────────────────────────────────── */}
      <div className="flex flex-col flex-grow p-4 sm:p-5 justify-between min-w-0 border-l border-gray-100 dark:border-white/[0.06]">
        {/* Name + description */}
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-gray-50 line-clamp-2 leading-snug mb-1.5 group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors">
            {product.name}
          </h3>
          {product.description && (
            <p className="hidden md:block text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        {/* Price block + actions */}
        <div className="flex items-end justify-between mt-3 gap-3">
          {/* Prices */}
          <div className="flex flex-col items-start min-w-0">
            {discountPercentage > 0 && (
              <span className="text-xs text-gray-400 dark:text-gray-500 line-through leading-none mb-0.5 tabular-nums">
                {formatMoney(displayOriginalPrice, product.currency, locale)}
              </span>
            )}
            <span
              className={`
                text-lg sm:text-xl font-bold tracking-tight tabular-nums leading-none
                ${discountPercentage > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-gray-900 dark:text-white"
                }
              `}
            >
              {displayPrice > 0
                ? formatMoney(displayPrice, product.currency, locale)
                : <span className="text-xs text-gray-500 dark:text-gray-400 font-normal">تماس بگیرید</span>
              }
            </span>
            {savingsAmount > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                <Icon name="TrendingDown" size={10} />
                {formatMoney(savingsAmount, product.currency, locale)} صرفه‌جویی
              </span>
            )}
          </div>

          {/* Rating + wishlist + quick-add */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {product.rating != null && product.rating > 0 && (
              <div className="hidden sm:flex items-center gap-1">
                <Icon name="Star" size={13} className="text-amber-400 fill-current" />
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400 tabular-nums">
                  {product.rating.toFixed(1)}
                </span>
              </div>
            )}

            {onToggleWishlist && (
              <button
                onClick={handleWishlistToggle}
                type="button"
                aria-label={isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
                aria-pressed={isInWishlist}
                className={`
                  p-2 rounded-full transition-all duration-200 active:scale-90
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400
                  ${isInWishlist
                    ? "bg-red-500 text-white shadow-md shadow-red-500/30"
                    : "bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/20 hover:text-red-500 dark:hover:text-red-400"
                  }
                `}
              >
                <Icon name="Heart" size={16} className={isInWishlist ? "fill-current" : ""} />
              </button>
            )}

            <button
              onClick={handleQuickAdd}
              type="button"
              disabled={outOfStock}
              aria-label={outOfStock ? t("outOfStock") : "افزودن سریع به سبد خرید"}
              className={`
                flex items-center justify-center p-2 rounded-full transition-all duration-200 active:scale-90
                focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400
                ${outOfStock
                  ? "bg-gray-100 dark:bg-white/5 text-gray-300 dark:text-gray-600 cursor-not-allowed"
                  : "bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-200"
                }
              `}
            >
              <Icon name="ShoppingCart" size={16} />
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(ProductCardList);
