// src/app/(main)/product/[productSlug]/components/ProductHeroSection.tsx
import React, { Suspense, useCallback, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney } from "@/lib/format-money";
import Tooltip from "@/shared/ui/Tooltip";
import VariantSelectorButtons from "./VariantSelectorButtons";
import ProductAttributeDetails from "./ProductAttributeDetails";
import TrustBadges from "./TrustBadges";
import GallerySkeleton from "./GallerySkeleton";
import { useCompare } from "../hooks/useCompare";
import type { Variant } from "@/shared/types/variant";
import type { ProductInfoForDisplay } from "../ProductDetailClient";
import ProductImageGallery from "./ProductImageGallery";
import StickyProductBar from "./StickyProductBar";
import BreadcrumbNavigation from "./BreadcrumbNavigation";

/**
 * Desktop-only parallax float for the add-to-cart button.
 * As the user scrolls, the button drifts at a different speed than the page
 * (and than the sticky gallery), creating a subtle "floating" effect. Runs on
 * requestAnimationFrame, desktop only (lg+), and clamps so it never overlaps
 * its neighbors.
 */
function useButtonParallax() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!window.matchMedia("(min-width: 1024px)").matches) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const offset = Math.max(-12, Math.min(12, window.scrollY * -0.06));
      el.style.transform = `translate3d(0, ${offset}px, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return ref;
}

interface ProductHeroSectionProps {
  productInfoForDisplay: ProductInfoForDisplay;
  breadcrumbProduct?: {
    name: string;
    category?: string;
    categorySlug?: string;
    categoryPath?: Array<{ name: string; slug: string }>;
  } | null;
  variants: Variant[];
  selectedVariant: Variant | null;
  setSelectedVariant: (v: Variant | null) => void;
  quantity: number;
  setQuantity: React.Dispatch<React.SetStateAction<number>>;
  discountPercent: number;
  stockStatus: { label: string; color: string; bg: string };
  handleAddToCart: (qty?: number) => void;
  handleAddToWishlist: (productId: string) => void;
  isInWishlist: boolean;
  handleShare: () => void;
  handleNotify: () => void;
  handleViewAllFeatures: () => void;
  isAddingToCart: boolean;
  openLightbox: (index: number) => void;
}

const ProductHeroSection: React.FC<ProductHeroSectionProps> = ({
  productInfoForDisplay,
  breadcrumbProduct,
  variants,
  selectedVariant,
  setSelectedVariant,
  quantity,
  setQuantity,
  discountPercent,
  stockStatus,
  handleAddToCart,
  handleAddToWishlist,
  isInWishlist,
  handleShare,
  handleNotify,
  handleViewAllFeatures,
  isAddingToCart,
  openLightbox,
}) => {
  const t = useTranslations("product");
  const router = useRouter();
  const { isInCompare, toggleCompare } = useCompare();
  const btnParallaxRef = useButtonParallax();
  const handleCompare = useCallback(() => {
    const newSlugs = toggleCompare(productInfoForDisplay.slug);
    router.push(`/compare?products=${newSlugs.join(",")}`);
  }, [toggleCompare, productInfoForDisplay.slug, router]);

  /**
   * Effective quantity ceiling for the selected variant: the lower of the
   * available stock and Saleor's per-checkout quantity limit (when set).
   */
  const effectiveMaxQuantity = React.useMemo(() => {
    const stockCap = productInfoForDisplay.stock || 99;
    const limit = productInfoForDisplay.maxQuantityPerCheckout;
    return limit != null && limit > 0 ? Math.min(stockCap, limit) : stockCap;
  }, [
    productInfoForDisplay.stock,
    productInfoForDisplay.maxQuantityPerCheckout,
  ]);

  const handleQuantityChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const rawValue = event.target.value;
      if (rawValue === "") {
        setQuantity(1);
        return;
      }

      const parsedValue = Number(rawValue);
      if (Number.isNaN(parsedValue)) {
        return;
      }

      setQuantity(Math.min(effectiveMaxQuantity, Math.max(1, parsedValue)));
    },
    [effectiveMaxQuantity, setQuantity],
  );

  const atMaxQuantity =
    productInfoForDisplay.maxQuantityPerCheckout != null &&
    productInfoForDisplay.maxQuantityPerCheckout > 0 &&
    quantity >= effectiveMaxQuantity;
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
      {/* Gallery */}
      <div className="lg:col-span-7 product-hero-enter product-hero-enter-d1">
        {breadcrumbProduct && (
          <BreadcrumbNavigation
            product={{
              category: breadcrumbProduct.category || t("uncategorized"),
              categorySlug: breadcrumbProduct.categorySlug || "unknown",
              name: breadcrumbProduct.name,
            }}
          />
        )}
        <div className="lg:self-start lg:sticky lg:top-[86px]">
          <Suspense fallback={<GallerySkeleton />}>
            <ProductImageGallery
              images={productInfoForDisplay.images}
              productName={productInfoForDisplay.name}
              onImageClick={openLightbox}
            />
          </Suspense>
        </div>
      </div>

      {/* Details */}
      <div className="lg:col-span-5 px-5 product-hero-enter product-hero-enter-d2">
        <div className="space-y-5">
          {/* Category + SKU */}
          <div className="flex items-center gap-2 text-xs">
            {productInfoForDisplay.category && (
              <span className="px-2.5 py-1 rounded-md bg-gray-50 dark:bg-[#141419] border border-gray-100 dark:border-white/10 text-gray-500 dark:text-[#9CA3AF] font-medium">
                {productInfoForDisplay.category}
              </span>
            )}
            <span className="text-gray-300 dark:text-white/20">|</span>
            <span className="text-gray-400 dark:text-[#6B7280]">
              SKU:{" "}
              {typeof productInfoForDisplay?.sku === "string"
                ? productInfoForDisplay.sku.slice(0, 8)
                : "N/A"}
            </span>
          </div>

          <h1 className="text-2xl sm:text-[28px] font-bold text-gray-900 dark:text-[#E6E6E6] leading-snug">
            {productInfoForDisplay.name}
          </h1>

          {/* Rating */}
          {productInfoForDisplay.rating && productInfoForDisplay.rating > 0 && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <Icon
                    key={i}
                    name="Star"
                    size={14}
                    className={
                      i < Math.round(productInfoForDisplay.rating!)
                        ? "text-amber-400 dark:text-amber-300"
                        : "text-gray-200 dark:text-white/10"
                    }
                  />
                ))}
              </div>
              <span className="text-sm text-gray-500 dark:text-[#9CA3AF]">
                {productInfoForDisplay.rating} {t("outOf5")} ·{" "}
                {productInfoForDisplay.reviewCount} {t("reviewsCount")}
              </span>
            </div>
          )}

          <div className="h-px bg-gray-100 dark:bg-white/10" />

          {/* Pricing */}
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              {discountPercent > 0 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-bold shadow-md">
                  {discountPercent}
                  {t("off")}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-sm text-gray-400 dark:text-[#6B7280] line-through">
                  {formatMoney(productInfoForDisplay.mainOriginalPrice, productInfoForDisplay.currency, "fa-IR")}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-gray-900 dark:text-[#E6E6E6]">
                  {formatMoney(productInfoForDisplay.mainPrice, productInfoForDisplay.currency, "fa-IR")}
                </span>
              </div>

              {/* Tax breakdown — inline beside the price, driven entirely by
                  Saleor's tax configuration (never hardcoded). Shown whenever
                  tax applies. In GROSS display mode (toggle ON) it shows the
                  net base + VAT; in NET display mode (toggle OFF) it shows the
                  VAT + the total incl. tax. */}
              {productInfoForDisplay.showSeparateTax &&
                productInfoForDisplay.tax?.chargeTaxes &&
                productInfoForDisplay.tax.rate != null &&
                productInfoForDisplay.tax.rate > 0 &&
                productInfoForDisplay.taxAmount > 0 && (
                  <div className="text-xs rounded-lg bg-gray-50/80 dark:bg-[#141419]/60 border border-gray-100 dark:border-white/5 px-3 py-2">
                    {productInfoForDisplay.displayGrossPrices ? (
                      <>
                        <div className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                          <span>{t("netPrice")}</span>
                          <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                            {formatMoney(
                              productInfoForDisplay.mainPrice -
                                productInfoForDisplay.taxAmount,
                              productInfoForDisplay.currency,
                              "fa-IR",
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                          <span>
                            {t("tax")} ({productInfoForDisplay.tax.rate}%)
                          </span>
                          <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                            {formatMoney(
                              productInfoForDisplay.taxAmount,
                              productInfoForDisplay.currency,
                              "fa-IR",
                            )}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                          <span>
                            {t("tax")} ({productInfoForDisplay.tax.rate}%)
                          </span>
                          <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                            {formatMoney(
                              productInfoForDisplay.taxAmount,
                              productInfoForDisplay.currency,
                              "fa-IR",
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-gray-500 dark:text-[#9CA3AF]">
                          <span>{t("totalWithTax")}</span>
                          <span className="font-semibold text-gray-700 dark:text-[#E6E6E6]">
                            {formatMoney(
                              productInfoForDisplay.mainPrice +
                                productInfoForDisplay.taxAmount,
                              productInfoForDisplay.currency,
                              "fa-IR",
                            )}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}
            </div>
          </div>

          {/* Stock badge */}
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border ${stockStatus.bg} ${stockStatus.color}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${productInfoForDisplay.stock > 0 ? "bg-emerald-500" : "bg-red-500"} animate-pulse`}
            />
            {stockStatus.label}
          </div>

          {/* Variant selector */}
          {variants.length > 0 && (
            <VariantSelectorButtons
              variants={variants}
              onSelect={setSelectedVariant}
              selectedVariantId={selectedVariant?.id}
            />
          )}

          {/* Quantity + Add to cart — whole purchase cluster shares the parallax float */}
          <div ref={btnParallaxRef} className="will-change-transform space-y-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-600 dark:text-[#9CA3AF]">
                {t("quantity")}
              </span>
              <div className="flex items-center border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden bg-white dark:bg-[#141419]">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:bg-gray-50 dark:hover:bg-white/5 active:bg-gray-100 dark:active:bg-white/10 transition-colors"
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  <Icon name="Minus" size={14} />
                </button>
                <input
                  type="number"
                  min={1}
                  max={effectiveMaxQuantity}
                  value={quantity}
                  onChange={handleQuantityChange}
                  inputMode="numeric"
                  aria-label={t("quantity")}
                  className="w-16 h-10 text-center text-sm font-bold text-gray-800 dark:text-white border-x border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/5 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  onClick={() =>
                    setQuantity((q) => Math.min(effectiveMaxQuantity, q + 1))
                  }
                  className="w-10 h-10 flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:bg-gray-50 dark:hover:bg-white/5 active:bg-gray-100 dark:active:bg-white/10 transition-colors"
                  disabled={atMaxQuantity}
                  aria-label="Increase quantity"
                >
                  <Icon name="Plus" size={14} />
                </button>
              </div>
              {atMaxQuantity && (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  {t("maxQuantityHint", { count: effectiveMaxQuantity })}
                </span>
              )}
            </div>

            <button
              onClick={() => handleAddToCart(quantity)}
              disabled={
                isAddingToCart ||
                !productInfoForDisplay.isAvailable ||
                productInfoForDisplay.stock <= 0 ||
                !productInfoForDisplay.isAvailableForPurchase
              }
              className="relative w-full flex items-center justify-center gap-2 bg-purple-700 hover:bg-purple-800 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white font-bold py-3.5 px-4 rounded-xl shadow-md shadow-purple-700/30 dark:shadow-purple-500/40 transition-all duration-200 ease-out hover:scale-[1.01] hover:shadow-lg hover:shadow-purple-700/40 dark:hover:shadow-purple-500/50 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#0c0c0e] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-md overflow-visible"
              style={{
                boxShadow: "0 0 0 0 rgba(168,85,247,0)",
                transition: "all 0.2s cubic-bezier(0.2, 0.9, 0.4, 1.1)",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow =
                  "0 0 0 3px rgba(168,85,247,0.3), 0 10px 20px -5px rgba(0,0,0,0.2)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow =
                  "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)";
              }}
            >
              {isAddingToCart ? (
                <>
                  <svg
                    className="animate-spin h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>{t("adding")}</span>
                </>
              ) : (
                <>
                  <Icon name="ShoppingCart" size={20} />
                  <span>
                    {!productInfoForDisplay.isAvailableForPurchase
                      ? t("comingSoon")
                      : !productInfoForDisplay.isAvailable ||
                          productInfoForDisplay.stock <= 0
                        ? t("outOfStock")
                        : t("addToCart")}
                  </span>
                </>
              )}
            </button>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
              <button
                onClick={() => handleAddToWishlist(productInfoForDisplay.id)}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all border whitespace-nowrap ${
                  isInWishlist
                    ? "bg-pink-50 dark:bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-500/30 hover:bg-pink-100 dark:hover:bg-pink-500/20"
                    : "bg-white dark:bg-[#141419] text-gray-600 dark:text-[#BDBDBD] border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-gray-50 dark:hover:bg-white/5"
                }`}
              >
                <Icon name="Heart" size={16} />
                <span>{isInWishlist ? t("inWishlist") : t("wishlist")}</span>
              </button>

              <button
                onClick={handleShare}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium bg-white dark:bg-[#141419] text-gray-600 dark:text-[#BDBDBD] border border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-gray-50 dark:hover:bg-white/5 transition-all whitespace-nowrap"
              >
                <Icon name="Share2" size={16} />
                <span>{t("shareProduct")}</span>
              </button>

              <button
                onClick={handleCompare}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all border whitespace-nowrap ${
                  isInCompare(productInfoForDisplay.slug)
                    ? "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-500/30 hover:bg-blue-100 dark:hover:bg-blue-500/20"
                    : "bg-white dark:bg-[#141419] text-gray-600 dark:text-[#BDBDBD] border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-gray-50 dark:hover:bg-white/5"
                }`}
              >
                <Icon name="BarChart3" size={16} />
                <span>
                  {isInCompare(productInfoForDisplay.id)
                    ? t("inCompare")
                    : t("compare")}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 overflow-x-clip lg:overflow-x-visible">
              <Tooltip
                content={`Notifications\nاطلاعرسانیها`}
                placement="bottom"
              >
                <button
                  onClick={handleNotify}
                  aria-label={t("notificationUpdates")}
                  className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-400 dark:text-[#6B7280] bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 hover:text-purple-600 dark:hover:text-[#C084FC] hover:border-purple-300 dark:hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/50 active:scale-95"
                >
                  <Icon name="Bell" size={16} />
                </button>
              </Tooltip>

              <Tooltip
                content={`View all features\nمشاهده همه ویژگیها`}
                placement="bottom"
              >
                <button
                  onClick={handleViewAllFeatures}
                  aria-label={t("viewAllFeatures")}
                  className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-400 dark:text-[#6B7280] bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 hover:text-purple-600 dark:hover:text-[#C084FC] hover:border-purple-300 dark:hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/50 active:scale-95"
                >
                  <Icon name="List" size={16} />
                </button>
              </Tooltip>
            </div>
          </div>

          <div className="h-px bg-gray-100 dark:bg-white/10" />

          {/* Key features — must stay BELOW the buy box */}
          {productInfoForDisplay.features.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-[#E6E6E6]">
                {t("keyFeatures")}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {productInfoForDisplay.features.map((f) => (
                  <div
                    key={f.label}
                    className="flex items-start gap-2 text-xs text-gray-600 dark:text-[#BDBDBD] bg-gray-50/80 dark:bg-[#141419]/50 rounded-lg px-3 py-2.5 border border-gray-100 dark:border-white/5"
                  >
                    <Icon
                      name="Check"
                      size={12}
                      className="text-emerald-500 flex-shrink-0 mt-0.5"
                    />
                    <span>
                      <strong className="text-gray-700 dark:text-[#E6E6E6]">
                        {f.label}:
                      </strong>{" "}
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Informational variant attributes (dates, files, rich text, ...) */}
          {selectedVariant && (
            <ProductAttributeDetails attributes={selectedVariant.attributes} />
          )}

          <TrustBadges />

          <div className="flex items-center gap-4 p-3 rounded-xl bg-gradient-to-l from-gray-50 to-white dark:from-[#141419] dark:to-[#0c0c0e] border border-gray-100 dark:border-white/10">
            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-[#9CA3AF]">
              <Icon name="Shield" size={14} className="text-blue-500" />
              <span>{productInfoForDisplay.warranty}</span>
            </div>
            {productInfoForDisplay.brand && (
              <>
                <div className="w-px h-4 bg-gray-200 dark:bg-white/10" />
                <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-[#9CA3AF]">
                  <Icon name="Award" size={14} className="text-amber-500" />
                  <span>
                    {t("brand")} {productInfoForDisplay.brand}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      </div>

      <StickyProductBar
        product={productInfoForDisplay}
        quantity={quantity}
        handleAddToCart={handleAddToCart}
        isAddingToCart={isAddingToCart}
        targetRef={btnParallaxRef}
      />
    </>
  );
};

export default ProductHeroSection;
