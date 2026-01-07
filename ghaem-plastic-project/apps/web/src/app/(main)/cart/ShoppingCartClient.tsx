// app/shopping-cart/ShoppingCartClient.tsx
"use client";

import React, { useMemo, Suspense, useState, useEffect } from 'react';
import { logger } from '@/lib/logger';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';
import { CartData } from '@/types';

// کامپوننت‌ها (با lazy load برای بهینه‌سازی)
const CartHeader = React.lazy(() => import('./components/CartHeader'));
const CartItem = React.lazy(() => import('./components/CartItem'));
const OrderSummary = React.lazy(() => import('./components/OrderSummary'));
const EmptyCart = React.lazy(() => import('./components/EmptyCart'));
const CrossSellRecommendations = React.lazy(() => import('./components/CrossSellRecommendations'));
const SavedForLater = React.lazy(() => import('./components/SavedForLater'));

// کامپوننت‌های پایه
import Icon from '@/components/AppIcon';

interface ShoppingCartClientProps {
  initialCart: CartData | null;
  initialError: string | null;
}

const ShoppingCartClient: React.FC<ShoppingCartClientProps> = () => {
  const router = useRouter();
  const { cart, isLoading, error, removeFromCart, updateQuantity, clearCart } = useCart();
  const [mounted, setMounted] = useState(false);

  // ست مجدد کوکی checkoutId با path=/ هنگام لود شدن سبد خرید
  useEffect(() => {
    if (cart?.id) {
      // فقط اگر checkoutId وجود دارد
      import('@/utils/cookie').then(({ setCookie }) => {
        setCookie('checkoutId', cart.id);
      });
    }
  }, [cart?.id]);

  // استخراج آیتم‌های سبد خرید با مقدار پیش‌فرض
  const cartItems = useMemo(() => {
    return cart?.lines || [];
  }, [cart]);

  // Fix hydration issue
  useEffect(() => {
    setMounted(true);
  }, []);

  const handleUpdateQuantity = async (lineId: string, quantity: number) => {
    try {
      await updateQuantity(lineId, quantity);
    } catch (error) {
      console.error('Error updating quantity:', error);
    }
  };

  const handleRemoveItem = async (lineId: string) => {
    try {
      await removeFromCart(lineId);
    } catch (error) {
      console.error('Error removing item:', error);
    }
  };

  const handleClearCart = async () => {
    try {
      await clearCart();
    } catch (error) {
      console.error('Error clearing cart:', error);
    }
  };

  const handleAddToCart = async (productId: string, quantity: number) => {
    try {
      // این تابع برای CrossSellRecommendations استفاده می‌شود
      // فعلاً یک پیام نمایش می‌دهیم
      logger.log('Adding to cart:', productId, quantity);
    } catch (error) {
      console.error('Error adding to cart:', error);
    }
  };

  const handleMoveToCart = (id: string) => {
    // این تابع برای SavedForLater استفاده می‌شود
    logger.log('Moving to cart:', id);
  };

  const handleRemoveFromSaved = (id: string) => {
    // این تابع برای SavedForLater استفاده می‌شود
    logger.log('Removing from saved:', id);
  };

  const handleApplyPromoCode = async (code?: string) => {
    try {
      // Use the code parameter so linters won't complain about an unused variable
      logger.log('Applying promo code:', code);
      return Promise.resolve({
        success: false,
        message: 'قابلیت اعمال کد تخفیف هنوز پیاده‌سازی نشده است.',
      });
    } catch (error) {
      console.error('Error applying promo code:', error);
      return { success: false, message: 'خطای داخلی هنگام اعمال کد تخفیف.' } as const;
    }
  };

  const handleProceedToCheckout = () => {
    // پاک کردن کوکی قبلی و ست کردن مقدار جدید قبل از ریدایرکت
    document.cookie = 'checkoutId=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    if (cart?.id) {
      import('@/utils/cookie').then(({ setCookie }) => {
        setCookie('checkoutId', cart.id);
        router.push('/checkout/payment');
      });
    } else {
      router.push('/checkout/payment');
    }
  }

  const isProcessing = isLoading;

  // Don't render anything until mounted to avoid hydration issues
  if (!mounted) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-120px)]">
        <Icon name="Loader2" size={48} className="animate-spin text-primary-600" />
      </div>
    );
  }

  // اگر سبد خرید در حال بارگذاری است، loading نمایش دهید
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-120px)]">
        <Icon name="Loader2" size={48} className="animate-spin text-primary-600" />
      </div>
    );
  }

  // اگر خطایی وجود دارد، آن را نمایش دهید
  if (error) {
    return (
      <main className="pt-4 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-red-100 border border-red-300 text-red-800 rounded-lg p-4 text-center">
            {error}
          </div>
        </div>
      </main>
    );
  }

  // اگر سبد خرید خالی است، EmptyCart نمایش دهید
  if (!cart || cartItems.length === 0) {
    return (
      <>
        <Suspense fallback={<div className="py-20 text-center">...</div>}>
          <CartHeader 
            itemCount={0}
            onClearCart={handleClearCart}
          />
        </Suspense>
        <main className="pt-4 pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <EmptyCart />
            <div className="mt-8">
              <CrossSellRecommendations onAddToCart={handleAddToCart} />
            </div>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Suspense fallback={<div className="py-20 text-center">...</div>}>
        <CartHeader 
          itemCount={cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0)}
          onClearCart={handleClearCart}
        />
      </Suspense>

      <main className="pt-4 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:grid lg:grid-cols-3 lg:gap-8">
            <div className="lg:col-span-2">
              <div className="space-y-4 mb-8">
                {cartItems.map((line) => {
                  const itemProps = {
                    id: line.id,
                    name: line.variant?.product?.name || 'محصول نامشخص',
                    image: line.variant?.product?.thumbnail?.url || '/placeholder.png',
                    price: line.variant?.pricing?.price?.gross?.amount || 0,
                    originalPrice: line.variant?.pricing?.priceUndiscounted?.gross?.amount || 0,
                    quantity: line.quantity || 0,
                    maxQuantity: line.variant?.quantityAvailable || 0,
                    stock: line.variant?.quantityAvailable || 0,
                    isAvailable: (line.variant?.quantityAvailable || 0) > 0,
                    attributes: line.variant?.attributes?.reduce(
                      (acc: Record<string, string>, attr: { attribute: { name: string }; values: { name: string }[] }) => {
                        if (attr.attribute?.name && attr.values) {
                          acc[attr.attribute.name] = attr.values.map((v) => v.name).join(', ');
                        }
                        return acc;
                      },
                      {}
                    ) || {},
                  };
                  return (
                    <CartItem
                      key={line.id}
                      item={itemProps}
                      onUpdateQuantity={handleUpdateQuantity}
                      onRemoveItem={handleRemoveItem}
                      onSaveForLater={() => {}}
                    />
                  );
                })}
              </div>

              <div className="space-y-4">
                <CrossSellRecommendations onAddToCart={handleAddToCart} />
                <SavedForLater 
                  savedItems={[]} 
                  onMoveToCart={handleMoveToCart} 
                  onRemoveFromSaved={handleRemoveFromSaved} 
                />
              </div>
            </div>

            <div className="lg:col-span-1">
              <OrderSummary 
                subtotal={cart.subtotalPrice?.gross?.amount || 0}
                shipping={cart.shippingPrice?.gross?.amount || 0}
                tax={0}
                discount={cart.discount?.amount || 0}
                total={cart.totalPrice?.gross?.amount || 0}
                onApplyPromoCode={handleApplyPromoCode}
                onProceedToCheckout={handleProceedToCheckout}
                isLoading={isProcessing}
              />
            </div>
          </div>
        </div>
      </main>
    </>
  );
};

export default ShoppingCartClient;