// src/app/(main)/products/components/ProductCardGrid.tsx
// Enterprise Product Card — Grid View
// Discount data comes from Saleor via the materialized view (DB direct read,
// no extra runtime queries). originalPrice > price ⟹ sale is active.

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import SmartImage from "@/shared/ui/SmartImage";
import LottieBadge from "@/shared/ui/LottieBadge";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import type { Product } from "@/shared/types/filters";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface ProductCardGridProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Discount badge — memoised, renders nothing when there is no active discount
// ─────────────────────────────────────────────────────────────────────────────

const DiscountBadge = React.memo(function DiscountBadge({
  percentage,
}: {
  percentage: number;
}) {
  if (percentage <= 0) return null;
  return (
    <span
      aria-label={`${percentage}% off`}
      className="
        inline-flex items-center gap-0.5
        bg-red-500 text-white
        text-[10px] font-bold uppercase tracking-wider
        px-2 py-0.5 rounded-md
        shadow-[0_2px_8px_rgba(239,68,68,0.4)]
      "
    >
      <Icon name="Tag" size={9} className="opacity-90" />
      -{percentage}%
    </span>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// Availability overlay
// ─────────────────────────────────────────────────────────────────────────────

const OutOfStockOverlay = React.memo(function OutOfStockOverlay({
  label,
}: {
  label: string;
}) {
  return (
    <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center z-20">
      <span className="bg-white/95 dark:bg-gray-900/95 text-gray-900 dark:text-white font-semibold text-xs uppercase tracking-wider px-4 py-2 rounded-lg shadow">
        {label}
      </span>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// Neutral brand placeholder for products without an image — light/dark aware so
// it blends with the grid instead of standing out like a bug.
// ─────────────────────────────────────────────────────────────────────────────

const NoImagePlaceholder = React.memo(function NoImagePlaceholder({
  label,
}: {
  label: string;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-100 dark:bg-[#0a0a0a] z-10">
      <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm">
        <Icon name="Camera" size={28} className="text-gray-300 dark:text-gray-600" />
      </div>
      <span className="text-xs font-medium text-gray-400 dark:text-gray-600">
        {label}
      </span>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// Price block — net/gross toggling, strikethrough when discounted
// ─────────────────────────────────────────────────────────────────────────────

const PriceBlock = React.memo(function PriceBlock({
  displayPrice,
  displayOriginalPrice,
  discountPercentage,
  currency,
  locale,
}: {
  displayPrice: number;
  displayOriginalPrice: number;
  discountPercentage: number;
  currency?: string | null;
  locale: string;
}) {
  const hasPrice = displayPrice > 0;

  if (!hasPrice) {
    return (
      <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-full">
        تماس بگیرید
      </span>
    );
  }

  return (
    <div className="flex flex-col items-start">
      {discountPercentage > 0 && (
        <span className="text-xs text-gray-400 dark:text-gray-500 line-through leading-none mb-0.5">
          {formatMoney(displayOriginalPrice, currency, locale)}
        </span>
      )}
      <span
        className={`
          text-lg sm:text-xl font-bold tracking-tight leading-none
          ${discountPercentage > 0
            ? "text-red-600 dark:text-red-400"
            : "text-gray-900 dark:text-white"
          }
        `}
      >
        {formatMoney(displayPrice, currency, locale)}
      </span>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// Main card
// ─────────────────────────────────────────────────────────────────────────────

const ProductCardGrid: React.FC<ProductCardGridProps> = ({
  product,
  onToggleWishlist,
  isInWishlist = false,
}) => {
  const locale = useLocale();
  const t = useTranslations("product");

  const [isHeartAnimating, setIsHeartAnimating] = useState(false);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Derived values (all stable — no new allocations on re-render) ──────────

  const outOfStock = useMemo(
    () =>
      product.isAvailable === false ||
      (product.stock != null && product.stock === 0),
    [product.isAvailable, product.stock],
  );

  // Always show GROSS (tax-included) price — consistent with cart and product page.
  const displayPrice = product.grossPrice ?? product.price ?? 0;

  // Compare-at price: the undiscounted base price. When both gross variants are
  // present we use them; otherwise fall back to the net originalPrice so the
  // strikethrough is still shown on stores that don't enable gross prices.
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

  const imageUrl = useMemo(() => {
    if (!product.image?.trim()) return undefined;
    if (product.image.startsWith("http") || product.image.startsWith("/images/")) return product.image;
    return product.image.startsWith("/media")
      ? product.image
      : `/media/${product.image}`;
  }, [product.image]);

  const href =
    productHref(product, locale) ||
    `/${locale}/product/${product.slug || ""}`;

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
      setIsHeartAnimating(true);
      heartTimerRef.current = setTimeout(() => setIsHeartAnimating(false), 300);
      onToggleWishlist?.(product.id);
    },
    [onToggleWishlist, product.id],
  );

  useEffect(
    () => () => {
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    },
    [],
  );

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <Link
      href={href}
      prefetch={false}
      className="
        group relative flex flex-col h-full w-full
        bg-white dark:bg-[#0a0a0a]
        rounded-2xl overflow-hidden
        border border-gray-100 dark:border-white/[0.04]
        transition-all duration-300
        hover:-translate-y-1.5
        hover:shadow-[0_20px_60px_-12px_rgba(0,0,0,0.12)]
        dark:hover:shadow-[0_20px_60px_-12px_rgba(0,0,0,0.5)]
        focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2
      "
      aria-label={`مشاهده جزئیات ${product.name || "محصول"}`}
    >
      {/* ── Image area ──────────────────────────────────────────────────────── */}
      <div className="relative w-full aspect-[4/5] min-h-[220px] max-h-[320px] overflow-hidden bg-gray-50 dark:bg-[#0a0a0a]">
        <SmartImage
          src={imageUrl}
          alt={product.name || "Product"}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          loading="lazy"
        />

        {/* Hover gradient */}
        <div className="absolute inset-0 from-black/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

        {/* Top badges row */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between z-10">
          <div className="flex flex-col gap-1.5">
            {product.isNew && (
              <span className="inline-flex items-center bg-gray-900/80 backdrop-blur-md text-white text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md">
                جدید
              </span>
            )}
            <DiscountBadge percentage={discountPercentage} />
          </div>

          {onToggleWishlist && (
            <button
              onClick={handleWishlistToggle}
              type="button"
              aria-label={
                isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"
              }
              aria-pressed={isInWishlist}
              className={`
                p-2 rounded-full backdrop-blur-md transition-all duration-300
                active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400
                ${isInWishlist
                  ? "bg-red-500/90 text-white shadow-lg shadow-red-500/30 opacity-100"
                  : "bg-white/80 dark:bg-black/50 text-gray-600 dark:text-gray-300 opacity-0 group-hover:opacity-100 hover:bg-white dark:hover:bg-black/70 hover:text-gray-900 dark:hover:text-white"
                }
                ${isHeartAnimating ? "scale-110" : ""}
              `}
            >
              <Icon
                name="Heart"
                size={16}
                className={`transition-transform duration-200 ${isInWishlist ? "fill-current" : ""} ${isHeartAnimating ? "scale-110" : ""}`}
              />
            </button>
          )}
        </div>

        {/* Out-of-stock overlay */}
        {outOfStock && <OutOfStockOverlay label={t("outOfStock")} />}

        {/* Lottie animated badge (optional, from Strapi) */}
        {product.animatedBadge?.lottie_file?.url && (
          <div className="absolute bottom-0 left-0 z-10 pointer-events-none">
            <LottieBadge
              animationUrl={product.animatedBadge.lottie_file.url}
              className="w-24 h-24 sm:w-28 sm:h-28"
            />
          </div>
        )}
      </div>

      {/* ── Animated badge meta (from Strapi) ──────────────────────────────── */}
      {product.animatedBadge && (
        <div className="px-4 sm:px-5 pt-3 pb-1 bg-white dark:bg-[#0a0a0a]">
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

      {/* ── Info area ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col flex-grow p-4 sm:p-5 bg-white dark:bg-[#0a0a0a]">
        {/* Product name */}
        <h3
          className="
            text-sm sm:text-[15px] font-semibold leading-snug line-clamp-2 mb-3
            text-gray-900 dark:text-gray-50
            group-hover:text-gray-600 dark:group-hover:text-gray-300
            transition-colors duration-200
          "
        >
          {product.name || "محصول بدون نام"}
        </h3>

        {/* Price + rating */}
        <div className="mt-auto flex items-end justify-between gap-2">
          <PriceBlock
            displayPrice={displayPrice}
            displayOriginalPrice={displayOriginalPrice}
            discountPercentage={discountPercentage}
            currency={product.currency}
            locale={locale}
          />

          {product.rating != null && product.rating > 0 && (
            <div className="flex items-center gap-1 flex-shrink-0 mb-0.5">
              <Icon name="Star" size={13} className="text-amber-400 fill-current" />
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400 tabular-nums">
                {product.rating.toFixed(1)}
              </span>
            </div>
          )}
        </div>

        {/* Savings callout — only when a real discount is present */}
        {discountPercentage > 0 && displayOriginalPrice > displayPrice && (
          <div className="mt-2 flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            <Icon name="TrendingDown" size={11} />
            <span>
              {formatMoney(displayOriginalPrice - displayPrice, product.currency, locale)} صرفه‌جویی
            </span>
          </div>
        )}
      </div>
    </Link>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Stable memo comparator — avoids re-renders when parent re-renders with same data
// ─────────────────────────────────────────────────────────────────────────────

const arePropsEqual = (
  prev: ProductCardGridProps,
  next: ProductCardGridProps,
): boolean =>
  prev.product.id === next.product.id &&
  prev.product.price === next.product.price &&
  prev.product.grossPrice === next.product.grossPrice &&
  prev.product.originalPrice === next.product.originalPrice &&
  prev.product.originalPriceGross === next.product.originalPriceGross &&
  prev.product.isAvailable === next.product.isAvailable &&
  prev.product.stock === next.product.stock &&
  prev.product.name === next.product.name &&
  prev.product.image === next.product.image &&
  prev.product.slug === next.product.slug &&
  prev.product.isNew === next.product.isNew &&
  prev.product.rating === next.product.rating &&
  prev.product.animatedBadge === next.product.animatedBadge &&
  prev.isInWishlist === next.isInWishlist &&
  prev.onToggleWishlist === next.onToggleWishlist &&
  prev.onAddToCart === next.onAddToCart;

export default React.memo(ProductCardGrid, arePropsEqual);
