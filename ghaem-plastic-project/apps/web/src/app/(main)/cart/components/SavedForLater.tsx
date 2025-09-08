// components/cart/SavedForLater.tsx
"use client";

import React, { useState, useCallback } from 'react';
import Icon from '@/components/AppIcon';
import Button from '@/components/ui/Button';
import Image from 'next/image';

// --- Type Definitions ---
interface SavedItem {
  id: string;
  name: string;
  image: string;
  price: number;
  originalPrice?: number | null;
  inStock: boolean;
}

interface SavedForLaterProps {
  savedItems: SavedItem[];
  onMoveToCart: (id: string) => void;
  onRemoveFromSaved: (id: string) => void;
}

const SavedForLater: React.FC<SavedForLaterProps> = ({ savedItems, onMoveToCart, onRemoveFromSaved }) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const formatPrice = useCallback((price: number) => {
    return new Intl.NumberFormat('fa-IR').format(price);
  }, []);

  const formatPersianNumber = useCallback((num: number | string) => {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    return num.toString().replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)]);
  }, []);

  if (!savedItems || savedItems.length === 0) {
    return null;
  }

  const inStockItemsCount = savedItems.filter(item => item.inStock).length;

  return (
    <div className="mt-8 bg-surface border border-border rounded-lg shadow-elevation-1">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-secondary-50 transition-colors duration-200"
        aria-expanded={isExpanded}
        aria-controls="saved-items-content"
      >
        <div className="flex items-center gap-3">
          <Icon name="Heart" size={20} className="text-secondary-600" />
          <h2 className="text-lg font-medium text-text-primary">
            ذخیره شده برای بعد
          </h2>
          <span className="bg-secondary-100 text-secondary-700 px-2 py-1 rounded-full text-sm font-medium">
            {formatPersianNumber(savedItems.length)}
          </span>
        </div>
        
        <Icon 
          name="ChevronDown" 
          size={20} 
          className={`text-secondary-600 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Saved Items */}
      {isExpanded && (
        <div id="saved-items-content" className="border-t border-border">
          <div className="p-4 space-y-4">
            {savedItems.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 p-3 bg-secondary-50 rounded-lg hover:bg-secondary-100 transition-colors duration-200"
              >
                {/* Product Image */}
                <div className="flex-shrink-0 w-16 h-16 relative overflow-hidden rounded-md bg-white">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="64px"
                    style={{ objectFit: 'cover' }}
                    className="w-full h-full"
                  />
                </div>

                {/* Product Details */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium text-text-primary line-clamp-2 mb-1">
                    {item.name}
                  </h3>
                  
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-semibold text-primary-700">
                      {formatPersianNumber(formatPrice(item.price))} ﷼
                    </span>
                    {item.originalPrice && item.originalPrice > item.price && (
                      <span className="text-xs text-secondary-500 line-through">
                        {formatPersianNumber(formatPrice(item.originalPrice))} ﷼
                      </span>
                    )}
                  </div>

                  {/* Stock Status */}
                  <div className="flex items-center gap-1 mb-2">
                    {item.inStock ? (
                      <>
                        <Icon name="CheckCircle" size={14} className="text-success-600" />
                        <span className="text-xs text-success-600">موجود در انبار</span>
                      </>
                    ) : (
                      <>
                        <Icon name="XCircle" size={14} className="text-error-600" />
                        <span className="text-xs text-error-600">ناموجود</span>
                      </>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => onMoveToCart(item.id)}
                      disabled={!item.inStock}
                      iconName="ShoppingCart"
                      iconPosition="right"
                    >
                      افزودن به سبد
                    </Button>
                    
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => onRemoveFromSaved(item.id)}
                      iconName="Trash2"
                      className="text-error-600 hover:text-error-700 hover:bg-error-50"
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Footer Actions */}
          <div className="border-t border-border p-4 bg-secondary-25">
            <div className="flex items-center justify-between">
              <span className="text-sm text-secondary-600">
                {formatPersianNumber(inStockItemsCount)} محصول موجود
              </span>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  savedItems.filter(item => item.inStock).forEach(item => {
                    onMoveToCart(item.id);
                  });
                }}
                disabled={inStockItemsCount === 0}
                iconName="ShoppingCart"
                iconPosition="right"
              >
                افزودن همه به سبد
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SavedForLater;