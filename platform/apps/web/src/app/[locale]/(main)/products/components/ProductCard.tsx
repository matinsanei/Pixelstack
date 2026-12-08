"use client";

// ProductCard — generic card used outside the main product grid
// (e.g. homepage CMS blocks, search results widgets).
// Discount display mirrors ProductCardGrid: no extra server queries.

import React, { useCallback, useMemo } from "react";
import { formatMoney, intlLocale } from "@/lib/format-money";
import { useRouter } from "next/navigation";
import Icon from "@/shared/ui/AppIcon";
import SmartImage from "@/shared/ui/SmartImage";
import { productHref } from "@/shared/utils/product-url";
import { useTranslations, useLocale } from "next-intl";
import { useShop } from "@/core/providers/ShopContext";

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

interface ProductCardProps {
  product: Product;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const DEFAULT_IMAGE = "/error.svg";

function resolveImageUrl(image?: string): string {
  if (!image || image.trim() === "") return DEFAULT_IMAGE;
  if (image.startsWith("http") || image.startsWith("/images/")) return image;
  if (!image.startsWith("/media")) return `/media/${image.replace(/^\/+/, "")}`;
  return image;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onToggleWishlist,
  isInWishlist,
}) => {
  const router = useRouter();
  const t = useTranslations("product");
  const locale = useLocale();
  const shop = useShop();

  const outOfStock = useMemo(
    () => product.isAvailable === false || product.stock === 0,
    [product.isAvailable, product.stock],
  );

  // GROSS price consistent with cart and product page
  const displayPrice = product.grossPrice ?? product.price ?? 0;
  const displayOriginalPrice = product.originalPriceGross ?? product.originalPrice ?? 0;

  const discountPercentage = useMemo(() => {
    if (displayOriginalPrice > 0 && displayPrice > 0 && displayOriginalPrice > displayPrice) {
      return Math.round(((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100);
    }
    return 0;
  }, [displayPrice, displayOriginalPrice]);

  const hasValidPrice = displayPrice > 0;
  const imageUrl = useMemo(() => resolveImageUrl(product.image), [product.image]);

  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onToggleWishlist?.(product.id);
    },
    [onToggleWishlist, product.id],
  );

  const handleCardClick = useCallback(() => {
    const href = productHref(product, locale);
    if (href) router.push(href);
    else if (product.slug) router.push(`/${locale}/product/${product.slug}`);
  }, [router, product, locale]);

  const formatPrice = useCallback(
    (price?: number) => (typeof price === "number" ? formatMoney(price, product.currency, intlLocale(locale), shop.settings.currency) : ""),
    [product.currency, locale, shop.settings.currency],
  );

  return (
    <div
      onClick={handleCardClick}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleCardClick(); }
      }}
      role="button"
      tabIndex={0}
      className="group flex flex-col h-full bg-white dark:bg-[#0a0a0a] rounded-2xl border border-gray-100 dark:border-white/[0.04] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
      aria-label={`مشاهده ${product.name || "محصول"}`}
    >
      {/* Image */}
      <div className="relative w-full aspect-[4/5] min-h-[180px] max-h-[260px] overflow-hidden from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 rounded-t-2xl flex items-center justify-center">
        <SmartImage
          src={imageUrl}
          alt={product.name || "Product"}
          className="object-cover object-center transition-all duration-500 group-hover:scale-110"
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          quality={75}
          priority={false}
        />

        {/* Discount badge */}
        {discountPercentage > 0 && (
          <div
            aria-label={`${discountPercentage}% تخفیف`}
            className="absolute top-3 left-3 z-10 flex items-center gap-0.5 bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-[0_2px_8px_rgba(239,68,68,0.4)]"
          >
            <Icon name="Tag" size={11} className="opacity-90" />
            -{discountPercentage}%
          </div>
        )}

        {/* Wishlist */}
        {onToggleWishlist && (
          <button
            onClick={handleWishlistToggle}
            type="button"
            aria-label={isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
            aria-pressed={isInWishlist}
            className={`
              absolute top-3 right-3 z-10 p-2.5 rounded-full shadow-lg
              bg-white/95 dark:bg-zinc-900/95
              transition-all duration-300 hover:scale-110
              opacity-0 group-hover:opacity-100
              focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400
              ${isInWishlist ? "text-red-500 shadow-red-200 dark:shadow-red-900" : "text-gray-500 dark:text-gray-300 hover:text-red-500"}
            `}
          >
            <Icon name="Heart" size={18} className={isInWishlist ? "fill-current" : ""} />
          </button>
        )}

        {/* Out of stock */}
        {outOfStock && (
          <div className="absolute inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center rounded-t-2xl">
            <div className="bg-white/95 dark:bg-zinc-900/95 px-4 py-2 rounded-lg shadow-lg">
              <span className="text-gray-800 dark:text-gray-100 font-semibold text-sm">
                {t("outOfStock")}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col flex-1 p-3">
        {product.brand && (
          <span className="text-xs font-medium text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-1.5 py-0.5 rounded-full self-start mb-2">
            {product.brand}
          </span>
        )}

        <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100 line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors flex-grow">
          {product.name || "محصول"}
        </h3>

        <div className="mt-2">
          <div className="flex items-end justify-between gap-2">
            <div className="flex flex-col">
              {hasValidPrice ? (
                <span
                  className={`text-base font-bold  ${discountPercentage > 0 ? "text-red-600 dark:text-red-400" : "text-gray-800 dark:text-gray-50"}`}
                >
                  {formatPrice(displayPrice)}
                </span>
              ) : (
                <span className="text-sm font-normal text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full">
                  تماس بگیرید
                </span>
              )}
              {discountPercentage > 0 && (
                <span className="text-xs font-normal text-gray-400 dark:text-gray-500 line-through tabular-nums mt-0.5">
                  {formatPrice(displayOriginalPrice)}
                </span>
              )}
            </div>

            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-0.5 mb-0.5">
                <span className="text-xs text-gray-700 dark:text-gray-200 font-medium tabular-nums">
                  {product.rating.toFixed(1)}
                </span>
                <Icon name="Star" size={14} className="text-yellow-400 fill-current" />
              </div>
            )}
          </div>

          {/* Savings row */}
          {discountPercentage > 0 && displayOriginalPrice > displayPrice && (
            <div className="flex items-center gap-1 mt-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <Icon name="TrendingDown" size={10} />
              <span>{formatPrice(displayOriginalPrice - displayPrice)} صرفه‌جویی</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
