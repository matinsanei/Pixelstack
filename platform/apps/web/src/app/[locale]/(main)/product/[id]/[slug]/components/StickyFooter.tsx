"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Button from "@/shared/ui/Button";

/**
 * =====================================================
 * StickyFooter Component
 * Mobile-optimized sticky purchase bar for product pages.
 *
 * Features:
 * - Displays product pricing and optional discount details
 * - Provides quick access to "Add to Cart"
 * - Visible only on small screens (hidden on large screens)
 *
 * Developed by PixelStack
 * =====================================================
 */

interface StickyFooterProps {
  price: string;
  originalPrice?: string;
  discountPercent?: number;
  onAddToCart: () => void;
  loading?: boolean;
  isAvailable?: boolean;
  /** True when the product is published but not yet available for purchase */
  comingSoon?: boolean;
}

const StickyFooter: React.FC<StickyFooterProps> = ({
  price,
  originalPrice,
  discountPercent,
  onAddToCart,
  loading = false,
  isAvailable = true,
  comingSoon = false,
}) => {
  const t = useTranslations("product");

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white/70 dark:bg-[#000000]/65 backdrop-blur-2xl border-t border-white/40 dark:border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.08)] supports-[backdrop-filter]:bg-white/55   "  >
      <div className="flex items-center justify-between gap-3 px-4 py-1 max-w-lg mx-auto min-h-[76px] rtl:flex-row-reverse">
        {/* Price display section */}
        <div className="flex min-w-0 flex-col items-start justify-center shrink-0">
          {discountPercent && discountPercent > 0 && originalPrice && (
            <div className="flex items-center gap-1.5 mb-0.5 whitespace-nowrap">
              <span className="text-xs text-gray-400 line-through">
                {originalPrice}
              </span>
              <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-md">
                {discountPercent}%-
              </span>
            </div>
          )}
          <span className="text-lg font-extrabold text-gray-900 dark:text-white tracking-tight whitespace-nowrap">
            {price}
          </span>
        </div>

        {/* Primary purchase action */}
        <Button
          variant="primary"
          size="md"
          onClick={onAddToCart}
          loading={loading}
          disabled={!isAvailable || comingSoon}
          iconName="ShoppingCart"
          iconPosition="right"
          className="!rounded-xl !px-6 !py-3 !text-sm !font-bold shadow-lg flex-shrink-0 backdrop-blur-sm whitespace-nowrap"
        >
          {comingSoon ? t("comingSoon") : !isAvailable ? t("outOfStock") : t("addToCart")}
        </Button>
      </div>
    </div>
  );
};

export default StickyFooter;
