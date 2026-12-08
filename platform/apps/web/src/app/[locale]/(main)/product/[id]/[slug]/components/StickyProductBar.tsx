"use client";

import React, { useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import SmartImage from "@/shared/ui/SmartImage";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney, intlLocale } from "@/lib/format-money";
import { useShop } from "@/core/providers/ShopContext";
import type { ProductInfoForDisplay } from "../ProductDetailClient";

interface StickyProductBarProps {
  product: ProductInfoForDisplay;
  quantity: number;
  handleAddToCart: (qty?: number) => void;
  isAddingToCart: boolean;
  targetRef: React.RefObject<HTMLElement | null>;
}

/**
 * Desktop-only bar that slides in below the fixed navbar once the main
 * add-to-cart button has scrolled out of view. Shows a compact product
 * summary + a buy button and stays for the rest of the scroll path so the
 * user is always reminded to add the product to their cart.
 */
export default function StickyProductBar({
  product,
  quantity,
  handleAddToCart,
  isAddingToCart,
  targetRef,
}: StickyProductBarProps) {
  const t = useTranslations("product");
  const locale = useLocale();
  const shop = useShop();
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetRef]);

  const show = mounted && visible;
  const inStock = product.isAvailable && product.stock > 0;
  const thumb = product.images?.[0] ?? "/images/placeholder-v4.webp";

  return (
    <div
      className={`hidden lg:block fixed left-0 right-0 top-14 z-40 transition-[transform,opacity] duration-450 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] will-change-transform ${
        show
          ? "translate-y-0 opacity-100"
          : "-translate-y-full opacity-0 pointer-events-none"
      }`}
      aria-hidden={!show}
    >
      <div className="h-[68px] bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md border-b border-gray-200 dark:border-white/10 shadow-lg shadow-gray-900/5">
        <div className="max-w-7xl mx-auto h-full px-4 lg:px-8 flex items-center gap-4">
          <SmartImage
            src={thumb}
            alt={product.name}
            width={64}
            height={64}
            className="w-14 h-14 rounded-lg object-cover border border-gray-100 dark:border-white/10 flex-shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-gray-800 dark:text-[#E6E6E6] truncate max-w-[270px] xl:max-w-[460px]">
              {product.name}
            </span>
            <span className="text-lg font-extrabold text-zinc-900 dark:text-[#A855F7]">
              {formatMoney(product.price, product.currency, intlLocale(locale), shop.settings.currency)}
            </span>
          </div>

          <div className="flex-1" />

          {!inStock && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              {t("outOfStock")}
            </span>
          )}

          <button
            onClick={() => handleAddToCart(quantity)}
            disabled={isAddingToCart || !inStock}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-900 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white font-bold text-sm transition-all hover:scale-[1.03] hover:shadow-lg hover:shadow-sm dark:hover:shadow-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          >
            {isAddingToCart ? (
              <>
                <svg
                  className="animate-spin h-4 w-4 text-white"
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
                <Icon name="ShoppingCart" size={16} />
                <span>{inStock ? t("addToCart") : t("outOfStock")}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}