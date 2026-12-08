"use client";

// shared/ui/ProductCard — standalone card with add-to-cart button.
// Used on product pages (related / recommended widgets).
// Discount fields (grossPrice, originalPriceGross) flow from the
// Saleor DB via the BFF without any extra runtime queries.

import React, { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import SmartImage from "@/shared/ui/SmartImage";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney, intlLocale } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import { useTranslations, useLocale } from "next-intl";
import { useShop } from "@/core/providers/ShopContext";

interface Product {
  id: string;
  name: string;
  slug?: string;
  globalId?: string;
  image?: string;
  /** Net selling price (discounted when a Saleor sale is active) */
  price?: number;
  /** Gross (tax-included) selling price — preferred display value */
  grossPrice?: number;
  /** Net undiscounted base price */
  originalPrice?: number;
  /** Gross undiscounted base price — used for strikethrough */
  originalPriceGross?: number;
  currency?: string | null;
  rating?: number;
  isAvailable?: boolean;
  stock?: number;
}

interface ProductCardProps {
  product: Product;
  onAddToCart: (quantity: number) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  onToggleWishlist,
  isInWishlist,
}) => {
  const router = useRouter();
  const t = useTranslations("product");
  const locale = useLocale();
  const shop = useShop();

  const outOfStock = product.isAvailable === false || product.stock === 0;

  // Always display GROSS price — consistent with the grid cards and cart.
  const displayPrice = product.grossPrice ?? product.price ?? 0;
  const displayOriginalPrice = product.originalPriceGross ?? product.originalPrice ?? 0;

  const discountPercentage = useMemo(() => {
    if (displayOriginalPrice > 0 && displayPrice > 0 && displayOriginalPrice > displayPrice) {
      return Math.round(((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100);
    }
    return 0;
  }, [displayPrice, displayOriginalPrice]);

  const hasValidPrice = displayPrice > 0;

  const formatPrice = useCallback(
    (price?: number) => (typeof price === "number" ? formatMoney(price, product.currency, intlLocale(locale), shop.settings.currency) : ""),
    [product.currency, locale, shop.settings.currency],
  );

  const handleAddToCart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToCart(1);
  }, [onAddToCart]);

  const handleWishlistToggle = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleWishlist?.(product.id);
  }, [onToggleWishlist, product.id]);

  const handleCardClick = useCallback(() => {
    const href = productHref(product, locale);
    if (href) router.push(href);
    else if (product.slug) router.push(`/${locale}/product/${product.slug}`);
  }, [router, product, locale]);

  return (
    <div
      onClick={handleCardClick}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleCardClick(); }
      }}
      role="button"
      tabIndex={0}
      aria-label={`مشاهده ${product.name}`}
      className="group flex flex-col h-full bg-white dark:bg-[#0a0a0a] rounded-2xl border border-gray-200 dark:border-white/[0.04] shadow-sm overflow-hidden cursor-pointer transition-colors duration-200 md:hover:shadow-lg md:hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
    >
      {/* Image */}
      <div className="relative w-full h-56 overflow-hidden bg-gray-50 dark:bg-[#0a0a0a] rounded-t-2xl">
        <SmartImage
          src={product.image || undefined}
          alt={product.name}
          fill
          className="object-contain object-center md:group-hover:scale-105 transition-transform duration-300"
          sizes="(max-width: 768px) 100vw, 33vw"
          quality={85}
        />

        {/* Discount badge */}
        {discountPercentage > 0 && (
          <div className="absolute top-3 left-3 z-10 flex items-center gap-0.5 bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-[0_2px_8px_rgba(239,68,68,0.4)]">
            <Icon name="Tag" size={11} />
            -{discountPercentage}%
          </div>
        )}

        {onToggleWishlist && (
          <button
            onClick={handleWishlistToggle}
            type="button"
            aria-label={isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
            aria-pressed={isInWishlist}
            className={`
              absolute top-3 right-3 z-10 p-2.5 rounded-full shadow-lg
              bg-white/95 dark:bg-gray-800/95
              transition-all duration-300 hover:scale-110
              opacity-0 group-hover:opacity-100
              focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400
              ${isInWishlist ? "text-red-500" : "text-gray-500 dark:text-gray-300 hover:text-red-500"}
            `}
          >
            <Icon name="Heart" size={18} className={isInWishlist ? "fill-current" : ""} />
          </button>
        )}

        {outOfStock && (
          <div className="absolute inset-0 bg-white/70 dark:bg-black/60 backdrop-blur-[2px] flex items-center justify-center">
            <span className="text-gray-800 dark:text-gray-100 font-semibold border border-gray-400 dark:border-gray-500 px-4 py-2 rounded-lg text-sm">
              {t("outOfStock")}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col flex-grow p-4">
        <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100 line-clamp-2 leading-relaxed h-10 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
          {product.name}
        </h3>

        <div className="mt-auto pt-3">
          <div className="flex items-end justify-between gap-2">
            {/* Prices */}
            <div className="flex flex-col">
              {hasValidPrice ? (
                <>
                  <span className={`text-base font-extrabold tabular-nums ${discountPercentage > 0 ? "text-red-600 dark:text-red-400" : "text-gray-800 dark:text-gray-50"}`}>
                    {formatPrice(displayPrice)}
                  </span>
                  {discountPercentage > 0 && (
                    <span className="text-xs text-gray-400 dark:text-gray-500 line-through mt-0.5 tabular-nums">
                      {formatPrice(displayOriginalPrice)}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-sm font-semibold text-gray-500 dark:text-gray-400 py-1">
                  تماس بگیرید
                </span>
              )}
            </div>

            {/* Add-to-cart or rating */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {product.rating != null && product.rating > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                    {product.rating.toFixed(1)}
                  </span>
                  <Icon name="Star" size={15} className="text-yellow-400 fill-current" />
                </div>
              )}

              {!outOfStock && hasValidPrice && (
                <button
                  onClick={handleAddToCart}
                  type="button"
                  aria-label={`افزودن ${product.name} به سبد خرید`}
                  className="flex-shrink-0 p-2 rounded-full bg-primary-50 dark:bg-white/10 text-primary-600 dark:text-gray-200 transition-all duration-300 hover:bg-primary-100 dark:hover:bg-white/20 hover:scale-110 opacity-0 group-hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
                >
                  <Icon name="ShoppingCart" size={20} />
                </button>
              )}
            </div>
          </div>

          {/* Savings callout */}
          {discountPercentage > 0 && displayOriginalPrice > displayPrice && (
            <div className="flex items-center gap-1 mt-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <Icon name="TrendingDown" size={10} />
              <span>{formatPrice(displayOriginalPrice - displayPrice)} صرفه‌جویی</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProductCard);
