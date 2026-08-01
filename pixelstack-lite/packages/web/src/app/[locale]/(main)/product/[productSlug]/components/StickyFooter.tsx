"use client";

import React from "react";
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
}

const StickyFooter: React.FC<StickyFooterProps> = ({
  price,
  originalPrice,
  discountPercent,
  onAddToCart,
  loading = false,
  isAvailable = true,
}) => (
  <div className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white/70 dark:bg-[#0c0c0e]/65 backdrop-blur-2xl border-t border-white/40 dark:border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.08)] supports-[backdrop-filter]:bg-white/55">
    <div className="flex items-center justify-between px-4 py-3 max-w-lg mx-auto gap-4">
      {/* Price display section */}
      <div className="flex flex-col items-start min-w-0">
        {discountPercent && discountPercent > 0 && originalPrice && (
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-xs text-gray-400 line-through">
              {originalPrice}
            </span>
            <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-md">
              {discountPercent}%-
            </span>
          </div>
        )}
        <span className="text-lg font-extrabold text-gray-900 tracking-tight">
          {price}
        </span>
      </div>

      {/* Primary purchase action */}
      <Button
        variant="primary"
        size="md"
        onClick={onAddToCart}
        loading={loading}
        disabled={!isAvailable}
        iconName="ShoppingCart"
        iconPosition="right"
        className="!rounded-xl !px-6 !py-3 !text-sm !font-bold shadow-lg flex-shrink-0 backdrop-blur-sm"
      >
        {!isAvailable ? "Out of stock" : "Add to cart"}
      </Button>
    </div>
  </div>
);

export default StickyFooter;
