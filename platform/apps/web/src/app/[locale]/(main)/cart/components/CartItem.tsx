// components/cart/CartItem.tsx
"use client";

import React, { useState, useCallback } from "react";
import { useTranslations, useLocale } from 'next-intl';
import { intlLocale } from "@/lib/format-money";
import Icon from "@/shared/ui/AppIcon";
import Image from "next/image";

/**
 * Props definition for CartItem component.
 */
interface CartItemProps {
  item: {
    id: string;
    name: string;
    image: string;
    price: number;
    originalPrice?: number;
    quantity: number;
    maxQuantity?: number;
    stock: number;
    isAvailable: boolean;
    attributes?: { [key: string]: string };
  };
  onUpdateQuantity: (id: string, quantity: number) => Promise<void>;
  onRemoveItem: (id: string) => void;
  onSaveForLater: (id: string) => void;
}

const CartItem: React.FC<CartItemProps> = ({
  item,
  onUpdateQuantity,
  onRemoveItem,
  onSaveForLater,
}) => {
  const t = useTranslations('cart');
  const locale = useLocale();
  const isFa = locale.split(/[-_]/)[0]?.toLowerCase() === 'fa';
  const [isUpdating, setIsUpdating] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  /**
   * Handles quantity adjustments (increment/decrement).
   */
  const handleQuantityChange = useCallback(
    async (newQuantity: number) => {
      if (newQuantity < 1) return;

      setIsUpdating(true);
      try {
        await onUpdateQuantity(item.id, newQuantity);
      } finally {
        setIsUpdating(false);
      }
    },
    [item.id, onUpdateQuantity]
  );

  /**
   * Formats numeric values using locale-driven grouping (fa keeps Persian digits).
   */
  const formatPrice = useCallback((price: number) => {
    return new Intl.NumberFormat(intlLocale(locale)).format(price);
  }, [locale]);

  /**
   * Converts digits to Persian numerals for fa, plain digits otherwise.
   */
  const formatPersianNumber = useCallback((num: number | string) => {
    if (!isFa) return num.toString();
    const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
    return num.toString().replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)]);
  }, [isFa]);

  return (
    <div
      className="group bg-surface border border-border/60 rounded-xl p-5 shadow-sm hover:shadow-xl transition-all duration-300 relative transform hover:-translate-y-1"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex flex-col md:flex-row gap-6">
        {/* Product Image Section */}
        <div className="relative">
          <div className="flex-shrink-0 w-full md:w-32 h-32 relative overflow-hidden rounded-xl bg-gradient-to-br from-secondary-50 to-secondary-100">
            <Image
              src={item.image}
              alt={item.name}
              fill
              sizes="(max-width: 768px) 100vw, 128px"
              style={{ objectFit: "cover" }}
              className="w-full h-full transform transition-transform duration-300 group-hover:scale-110"
            />

            {/* Discount Badge */}
            {item.originalPrice &&
              item.originalPrice > item.price && (
                <div className="absolute top-2 right-2 bg-accent-600 text-white text-xs font-bold px-2 py-1 rounded-full transform -rotate-12 shadow-lg animate-bounce">
                  {formatPersianNumber(
                    Math.round((1 - item.price / item.originalPrice) * 100)
                  )}
                  {t('percentDiscount')}
                </div>
              )}
          </div>

          {/* Hover Action Buttons */}
          <div
            className={`absolute -left-3 top-1/2 -translate-y-1/2 flex flex-col gap-2 transition-all duration-300 ${
              isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
            }`}
          >
            <button
              onClick={() => onSaveForLater(item.id)}
              className="p-2 bg-white rounded-full shadow-lg hover:bg-primary-50 transition-colors duration-200 hover:scale-110"
              title={t('saveForLater')}
            >
              <Icon name="Heart" size={18} className="text-primary-600" />
            </button>

            <button
              onClick={() => onRemoveItem(item.id)}
              className="p-2 bg-white rounded-full shadow-lg hover:bg-error-50 transition-colors duration-200 hover:scale-110"
              title={t('removeFromCart')}
            >
              <Icon name="Trash2" size={18} className="text-error" />
            </button>
          </div>
        </div>

        {/* Product Information */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex flex-col">
            {/* Product Name */}
            <h3 className="text-lg font-semibold text-text-primary group-hover:text-zinc-900 dark:group-hover:text-white transition-all duration-300">
              {item.name}
            </h3>

            {/* Attributes */}
            {item.attributes && (
              <div className="flex flex-wrap gap-2 my-3">
                {Object.entries(item.attributes).map(([key, value]) => (
                  <span
                    key={key}
                    className="text-xs font-medium bg-gradient-to-r from-secondary-50 to-secondary-100 text-secondary-700 px-3 py-1.5 rounded-full border border-secondary-200/50 shadow-sm"
                  >
                    {key}: {value}
                  </span>
                ))}
              </div>
            )}

            {/* Price and Quantity Section */}
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              {/* Unit Price */}
              <div className="flex flex-col">
                <span className="text-xs text-secondary-600 mb-1">{t('unitPrice')}</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-bold text-zinc-900 dark:text-white">
                    {formatPersianNumber(formatPrice(item.price))}
                  </span>
                  <span className="text-sm text-secondary-600">﷼</span>
                </div>
              </div>

              {/* Quantity Controls */}
              <div className="flex flex-col">
                <span className="text-xs text-secondary-600 mb-1">{t('quantityLabel')}</span>
                <div className="flex items-center bg-secondary-50 rounded-full p-1 w-fit">
                  <button
                    onClick={() => handleQuantityChange(item.quantity - 1)}
                    disabled={item.quantity <= 1 || isUpdating}
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white text-primary-600 disabled:text-secondary-400 disabled:hover:bg-transparent transition-all duration-200 hover:scale-110"
                  >
                    <Icon name="Minus" size={16} />
                  </button>

                  <span className="w-12 text-center font-bold text-primary-700">
                    {formatPersianNumber(item.quantity)}
                  </span>

                  <button
                    onClick={() => handleQuantityChange(item.quantity + 1)}
                    disabled={
                      isUpdating ||
                      Boolean(item.maxQuantity && item.quantity >= item.maxQuantity)
                    }
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white text-primary-600 disabled:text-secondary-400 disabled:hover:bg-transparent transition-all duration-200 hover:scale-110"
                  >
                    <Icon name="Plus" size={16} />
                  </button>
                </div>
              </div>

              {/* Total Price */}
              <div className="flex flex-col md:items-end">
                <span className="text-xs text-secondary-600 mb-1">{t('totalPrice')}</span>
                <div className="flex flex-col md:items-end">
                  <div className="text-xl font-bold text-primary-700 group-hover:scale-105 transition-transform duration-300">
                    {formatPersianNumber(formatPrice(item.price * item.quantity))} ﷼
                  </div>

                  {item.originalPrice &&
                    item.originalPrice > item.price && (
                      <div className="text-sm text-secondary-400 line-through">
                        {formatPersianNumber(
                          formatPrice(item.originalPrice * item.quantity)
                        )}{" "}
                        ﷼
                      </div>
                    )}
                </div>
              </div>
            </div>

            {/* Stock & Availability Messages */}
            <div className="mt-4 space-y-2">
              {item.stock <= 5 && item.stock > 0 && (
                <div className="flex items-center gap-2 bg-warning-50 text-warning px-3 py-2 rounded-lg">
                  <Icon name="AlertTriangle" size={16} className="animate-pulse" />
                  <span className="text-sm font-medium">
                    {t('onlyLeftInStock', { count: formatPersianNumber(item.stock) })}
                  </span>
                </div>
              )}

              {!item.isAvailable && (
                <div className="flex items-center gap-2 bg-error-50 text-error px-3 py-2 rounded-lg">
                  <Icon name="AlertCircle" size={16} />
                  <span className="text-sm font-medium">{t('unavailable')}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Loading Overlay */}
      {isUpdating && (
        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm rounded-xl flex items-center justify-center">
          <div className="relative">
            <div className="w-12 h-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
            <Icon
              name="Loader2"
              size={24}
              className="absolute inset-0 m-auto text-primary-600 animate-pulse"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CartItem;