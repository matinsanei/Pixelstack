'use client';

import React from 'react';
import Button from '@/components/ui/Button';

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
  <div className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
    <div className="flex items-center justify-between px-4 py-3 max-w-lg mx-auto gap-4">
      {/* Price Section */}
      <div className="flex flex-col items-start min-w-0">
        {discountPercent && discountPercent > 0 && originalPrice && (
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-xs text-gray-400 line-through">{originalPrice}</span>
            <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-md">
              {discountPercent}%-
            </span>
          </div>
        )}
        <span className="text-lg font-extrabold text-gray-900 tracking-tight">{price}</span>
      </div>

      {/* Add to Cart Button */}
      <Button
        variant="primary"
        size="md"
        onClick={onAddToCart}
        loading={loading}
        disabled={!isAvailable}
        iconName="ShoppingCart"
        iconPosition="right"
        className="!rounded-xl !px-6 !py-3 !text-sm !font-bold shadow-lg flex-shrink-0"
      >
        {!isAvailable ? 'ناموجود' : 'افزودن به سبد'}
      </Button>
    </div>
  </div>
);

export default StickyFooter;
