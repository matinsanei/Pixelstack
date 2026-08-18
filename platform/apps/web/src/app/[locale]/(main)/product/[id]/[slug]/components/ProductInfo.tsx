import React from "react";
import { useTranslations, useLocale } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import Button from "@/shared/ui/Button";
import { formatMoney } from "@/lib/format-money";

interface ProductInfoProductType {
  id: string;
  price: number;
  originalPrice?: number;
  currency?: string | null;
  stock: number;
  netPrice?: number;
  grossPrice?: number;
  tax?: {
    rate?: number | null;
    chargeTaxes?: boolean;
  } | null;
  displayGrossPrices?: boolean;
  mainPrice?: number;
  mainOriginalPrice?: number;
  taxAmount?: number;
  showSeparateTax?: boolean;
  isAvailableForPurchase?: boolean;
}

interface ProductInfoProps {
  product: ProductInfoProductType;
  onAddToCart: (quantity: number) => void;
  onAddToWishlist: () => void;
  isInWishlist: boolean;
  isLoading: boolean;
}

const ProductInfo: React.FC<ProductInfoProps> = ({
  product,
  onAddToCart,
  onAddToWishlist,
  isInWishlist,
  isLoading,
}) => {
  const t = useTranslations("product");
  const locale = useLocale();

  const formatPrice = (price: number) => formatMoney(price, product.currency, locale);

  const mainPrice = product.mainPrice ?? product.price;
  const mainOriginalPrice = product.mainOriginalPrice ?? product.originalPrice;

  const discountPercent =
    mainOriginalPrice && mainOriginalPrice > mainPrice
      ? Math.round(
          ((mainOriginalPrice - mainPrice) / mainOriginalPrice) * 100
        )
      : 0;

  return (
    <div className="rounded-2xl border border-gray-100 dark:border-white/10 bg-white dark:bg-[#1c1c22] p-5 sm:p-6 space-y-5">
      {/* Pricing Section */}
      <div className="space-y-2">
        {discountPercent > 0 && (
          <div className="flex items-center gap-2">
            <span className="bg-gradient-to-r from-red-500 to-rose-500 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-sm">
              -{discountPercent}
              {t("off")}
            </span>
            {mainOriginalPrice && mainOriginalPrice > 0 && (
              <span className="text-gray-400 line-through text-sm">
                {formatPrice(mainOriginalPrice)}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              {formatPrice(mainPrice)}
            </span>
          </div>

          {/* Tax breakdown — inline beside the price, driven entirely by
              Saleor's tax configuration (never hardcoded). Shown whenever tax
              applies. In GROSS display mode (toggle ON) it shows the net base +
              VAT; in NET display mode (toggle OFF) it shows VAT + total. */}
          {product.showSeparateTax !== false &&
            product.tax?.chargeTaxes &&
            product.tax.rate != null &&
            product.tax.rate > 0 &&
            (product.taxAmount ?? 0) > 0 && (
              <div className="flex flex-col items-start text-xs rounded-lg bg-gray-50/80 dark:bg-[#141419]/60 border border-gray-100 dark:border-white/5 px-3 py-2">
                {product.displayGrossPrices ? (
                  <>
                    <span className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                      <span>{t("netPrice")}</span>
                      <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                        {formatPrice(
                          mainPrice - (product.taxAmount ?? 0),
                        )}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                      <span>
                        {t("tax")} ({product.tax.rate}%)
                      </span>
                      <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                        {formatPrice(
                          product.taxAmount ??
                            (product.grossPrice ?? product.price) -
                              (product.netPrice ?? product.price),
                        )}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                      <span>
                        {t("tax")} ({product.tax.rate}%)
                      </span>
                      <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                        {formatPrice(
                          product.taxAmount ??
                            (product.grossPrice ?? product.price) -
                              (product.netPrice ?? product.price),
                        )}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                      <span>{t("totalWithTax")}</span>
                      <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                        {formatPrice(
                          product.taxAmount != null
                            ? mainPrice + product.taxAmount
                            : (product.grossPrice ?? product.price),
                        )}
                      </span>
                    </span>
                  </>
                )}
              </div>
            )}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-gradient-to-r from-transparent via-gray-200 dark:via-white/10 to-transparent" />

      {/* Add To Cart */}
      <Button
        variant="primary"
        size="lg"
        fullWidth
        onClick={() => onAddToCart(1)}
        disabled={product.stock === 0 || isLoading || product.isAvailableForPurchase === false}
        loading={isLoading}
        iconName="ShoppingCart"
        iconPosition="right"
        className="!rounded-xl !py-3.5 !font-bold !text-sm sm:!text-base"
      >
        {product.isAvailableForPurchase === false
          ? t("comingSoon")
          : product.stock === 0
            ? t("outOfStock")
            : t("addToCart")}
      </Button>

      {/* Wishlist Toggle */}
      <button
        onClick={onAddToWishlist}
        disabled={isLoading}
        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all border ${
          isInWishlist
            ? "bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-900/30"
            : "bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20"
        }`}
      >
        <Icon name="Heart" size={16} className={isInWishlist ? "fill-current" : ""} />
        <span>
          {isInWishlist ? t("inWishlist") : t("wishlist")}
        </span>
      </button>

      {/* Stock Status */}
      <div className="flex items-center justify-center gap-2 text-xs">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            product.isAvailableForPurchase === false
              ? "bg-amber-500"
              : product.stock > 0
                ? "bg-emerald-500"
                : "bg-red-500"
          } ${product.stock > 0 ? "animate-pulse" : ""}`}
        />
        <span
          className={
            product.isAvailableForPurchase === false
              ? "text-amber-600 dark:text-amber-400"
              : product.stock > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
          }
        >
          {product.isAvailableForPurchase === false
            ? t("comingSoon")
            : product.stock > 0
              ? t("itemsAvailable", { count: product.stock })
              : t("outOfStock")}
        </span>
      </div>
    </div>
  );
};

export default ProductInfo;
