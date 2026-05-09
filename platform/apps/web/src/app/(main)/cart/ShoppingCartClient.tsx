"use client";

import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/shared/ui/AppIcon';
import { useCart } from '@/core/providers/CartContext';
import { toast } from 'sonner';
import CartRecommendations from './components/CartRecommendations';
import CartBenefits from './components/CartBenefits';
import CartExpandableSection from './components/CartExpandableSection';

// ===============================================================================
// TYPES & INTERFACES
// ===============================================================================

interface CartItem {
  id: string;
  quantity: number;
  variant: {
    quantityAvailable: number;
    attributes?: {
      attribute: { name: string };
      values: { name: string }[];
    }[];
    product: {
      name: string;
      slug?: string;
      thumbnail?: { url: string };
    };
    pricing: {
      price: { gross: { amount: number } };
      priceUndiscounted?: { gross: { amount: number } };
    };
  };
}

// ===============================================================================
// MAIN COMPONENT: ShoppingCartClient
// ===============================================================================

export default function ShoppingCartClient() {
  const router = useRouter();
  const { cart, updateQuantity, clearCart } = useCart();
  const [processingItems, setProcessingItems] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const handleQuantityChange = useCallback(async (lineId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    setProcessingItems(prev => new Set(prev).add(lineId));
    try {
      await updateQuantity(lineId, newQuantity);
    } catch {
      toast.error('Failed to update quantity');
    } finally {
      setProcessingItems(prev => {
        const next = new Set(prev);
        next.delete(lineId);
        return next;
      });
    }
  }, [updateQuantity]);

  const handleRemoveItem = useCallback(async (lineId: string) => {
    setProcessingItems(prev => new Set(prev).add(lineId));
    setLoading(true);
    try {
      await updateQuantity(lineId, 0);
      toast.success('Item removed from cart');
    } catch {
      toast.error('Failed to remove item');
    } finally {
      setLoading(false);
      setProcessingItems(prev => {
        const next = new Set(prev);
        next.delete(lineId);
        return next;
      });
    }
  }, [updateQuantity]);

  const handleClearCart = useCallback(async () => {
    if (!confirm('Are you sure you want to clear your cart?')) return;
    try {
      await clearCart();
      toast.success('Cart cleared');
    } catch {
      toast.error('Failed to clear cart');
    }
  }, [clearCart]);

  const handleCheckout = useCallback(() => {
    if (!cart || cart.lines.length === 0) return;
    router.push('/checkout/payment');
  }, [cart, router]);

  const formatPrice = useCallback((amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(amount);
  }, []);

  const calculateSavings = useCallback(() => {
    if (!cart) return 0;
    return cart.lines.reduce((total, line) => {
      const original = line.variant.pricing.priceUndiscounted?.gross.amount || 0;
      const current = line.variant.pricing.price.gross.amount;
      return total + ((original - current) * line.quantity);
    }, 0);
  }, [cart]);

  if (loading) return <CartPageSkeleton />;

  const isCartEmpty = !cart || cart.lines.length === 0;
  const savings = !isCartEmpty ? calculateSavings() : 0;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
      {/* HEADER */}
      <div className="bg-gray-50 dark:bg-[#101015] border-b border-gray-200 dark:border-white/10 pt-18 sm:pt-20 pb-4 sm:pb-3">
        <div className="container mx-auto px-4">
          {/* Mobile Layout */}
          <div className="sm:hidden">
            {/* کارت شیشه‌ای مینیمال برای عمق و انسجام */}
            <div className="relative bg-white/70 dark:bg-[#141419]/70 backdrop-blur-md rounded-2xl border border-gray-200/80 dark:border-white/5 p-4 shadow-sm">
              {/* ردیف اول: آیکون + تیتر */}
              <div className="flex items-center gap-3 ">
                <div className="p-2 bg-purple-100 dark:bg-purple-500/10 rounded-lg flex-shrink-0">
                  <Icon name="ShoppingCart" size={24} className="text-purple-600 dark:text-[#C084FC]" />
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-[#E6E6E6] leading-tight">
                  Shopping Cart
                </h1>
              </div>

              {!isCartEmpty && (
                <>
                  {/* نشان‌ها در یک سطر جمع‌وجور */}
                  <div className="flex items-center justify-start gap-2 flex-wrap mb-3">
                    <div className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-500/10 px-3 py-1.5 rounded-full border border-purple-200 dark:border-white/5">
                      <Icon name="Package" size={14} className="text-purple-600 dark:text-[#C084FC]" />
                      <span className="text-xs font-bold text-purple-700 dark:text-[#C084FC]">
                        {cart.lines.length} {cart.lines.length === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>
                    {savings > 0 && (
                      <div className="flex items-center gap-1.5 bg-green-50 dark:bg-green-500/10 px-3 py-1.5 rounded-full border border-green-200 dark:border-green-500/20">
                        <Icon name="Tag" size={14} className="text-green-600 dark:text-green-400" />
                        <span className="text-xs font-bold text-green-700 dark:text-green-400">
                          Save {formatPrice(savings)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* دکمه Clear Cart با عرض کم و جایگذاری مناسب */}
                  <button
                    onClick={handleClearCart}
                    className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-xl transition-all border border-red-200 dark:border-red-500/20"
                  >
                    <Icon name="Trash2" size={16} />
                    Clear Cart
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Desktop Layout */}
          <div className="hidden sm:flex sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-100 dark:bg-purple-500/10 rounded-xl">
                <Icon name="ShoppingCart" size={32} className="text-purple-600 dark:text-[#C084FC]" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-gray-900 dark:text-[#E6E6E6]">
                  Shopping Cart
                </h1>
                {!isCartEmpty && (
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-500/10 px-3 py-1 rounded-full border border-purple-200 dark:border-white/5">
                      <Icon name="Package" size={14} className="text-purple-600 dark:text-[#C084FC]" />
                      <span className="text-sm font-bold text-purple-700 dark:text-[#C084FC]">
                        {cart.lines.length} {cart.lines.length === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>
                    {savings > 0 && (
                      <div className="flex items-center gap-1.5 bg-green-50 dark:bg-transparent px-3 py-1 rounded-full border border-green-200 dark:border-green-500/20">
                        <Icon name="Tag" size={14} className="text-green-600 dark:text-green-400" />
                        <span className="text-sm font-bold text-green-700 dark:text-green-400">
                          Save {formatPrice(savings)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            {!isCartEmpty && (
              <button
                onClick={handleClearCart}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-xl transition-all border border-red-200 dark:border-red-500/20"
              >
                <Icon name="Trash2" size={16} />
                Clear Cart
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT LAYOUT */}
      <div className="container mx-auto px-4 py-10">
        {!isCartEmpty ? (
          // حالت: سبد خرید پر است → نمایش لیست و خلاصه
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Cart Items List */}
            <div className="lg:col-span-2 space-y-4">
              {cart.lines.map((line) => (
                <CartItemCard
                  key={line.id}
                  item={line}
                  isProcessing={processingItems.has(line.id)}
                  onQuantityChange={handleQuantityChange}
                  onRemove={handleRemoveItem}
                  formatPrice={formatPrice}
                />
              ))}
            </div>

            {/* Order Summary + Info Panels */}
            <div className="lg:col-span-1">
              {/* Order Summary Panel */}
              <div className="bg-white dark:bg-[#141419]/70 dark:backdrop-blur-xl rounded-2xl border border-gray-200 dark:border-white/10 p-6 sticky top-24 shadow-sm dark:shadow-black/20">
                <h2 className="text-lg font-bold text-gray-900 dark:text-[#E6E6E6] mb-6">
                  Order Summary
                </h2>

                <div className="space-y-4 mb-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-[#9CA3AF]">Subtotal</span>
                    <span className="font-medium text-gray-900 dark:text-[#E6E6E6]">
                      {formatPrice(cart.subtotalPrice.gross.amount)}
                    </span>
                  </div>
                  {savings > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-[#9CA3AF]">Savings</span>
                      <span className="font-medium text-green-600 dark:text-green-400">
                        -{formatPrice(savings)}
                      </span>
                    </div>
                  )}
                  {cart.shippingPrice && cart.shippingPrice.gross.amount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-[#9CA3AF]">Shipping</span>
                      <span className="font-medium text-gray-900 dark:text-[#E6E6E6]">
                        {formatPrice(cart.shippingPrice.gross.amount)}
                      </span>
                    </div>
                  )}
                  {cart.discount && cart.discount.amount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-[#9CA3AF]">Discount</span>
                      <span className="font-medium text-green-600 dark:text-green-400">
                        -{formatPrice(cart.discount.amount)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-200 dark:border-white/10 pt-4 mb-6">
                  <div className="flex justify-between">
                    <span className="text-base font-bold text-gray-900 dark:text-[#E6E6E6]">
                      Total
                    </span>
                    <span className="text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">
                      {formatPrice(cart.totalPrice.gross.amount)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  className="w-full bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white py-3.5 rounded-xl font-bold transition-all shadow-md shadow-purple-600/20 dark:shadow-purple-500/30 flex items-center justify-center gap-2"
                >
                  Proceed to Checkout
                  <Icon name="ArrowRight" size={20} />
                </button>

                <Link
                  href="/products"
                  className="block text-center text-sm font-medium text-purple-600 dark:text-[#C084FC] hover:text-purple-700 dark:hover:text-[#D8B4FE] mt-4 transition-colors"
                >
                  Continue Shopping
                </Link>
              </div>

              {/* Extra Info Panels */}
              <div className="mt-6 space-y-4 text-sm">
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-white/5 p-3 rounded-xl transition-all">
                  <Icon name="Truck" size={18} className="text-purple-500 dark:text-purple-400" />
                  <span className="text-gray-600 dark:text-[#9CA3AF]">Free shipping on orders over $50</span>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-white/5 p-3 rounded-xl transition-all">
                  <Icon name="Shield" size={18} className="text-purple-500 dark:text-purple-400" />
                  <span className="text-gray-600 dark:text-[#9CA3AF]">Secure checkout & money-back guarantee</span>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-white/5 p-3 rounded-xl transition-all">
                  <Icon name="Headphones" size={18} className="text-purple-500 dark:text-purple-400" />
                  <span className="text-gray-600 dark:text-[#9CA3AF]">24/7 customer support – chat or email</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // حالت: سبد خرید خالی است → نمایش صفحه خالی
          <EmptyCartContent />
        )}
      </div>

      {/* بخش‌های پایینی که همیشه نمایش داده می‌شوند */}
      <CartBenefits />
      <CartRecommendations />
      <CartExpandableSection />
    </div>
  );
}

// ===============================================================================
// CART ITEM CARD
// ===============================================================================

interface CartItemCardProps {
  item: CartItem;
  isProcessing: boolean;
  onQuantityChange: (lineId: string, quantity: number) => void;
  onRemove: (lineId: string) => void;
  formatPrice: (amount: number) => string;
}

function CartItemCard({ item, isProcessing, onQuantityChange, onRemove, formatPrice }: CartItemCardProps) {
  const hasDiscount = item.variant.pricing.priceUndiscounted && 
    item.variant.pricing.priceUndiscounted.gross.amount > item.variant.pricing.price.gross.amount;

  const discountPercent = hasDiscount
    ? Math.round(
        ((item.variant.pricing.priceUndiscounted!.gross.amount - item.variant.pricing.price.gross.amount) /
          item.variant.pricing.priceUndiscounted!.gross.amount) * 100
      )
    : 0;

  return (
    <div className={`
      group relative bg-white dark:bg-[#141419] rounded-2xl border border-gray-200 dark:border-white/10 
      hover:border-purple-300 dark:hover:border-purple-500/30 hover:shadow-lg dark:hover:shadow-purple-500/5
      transition-all duration-300 p-4 md:p-5
      ${isProcessing ? 'opacity-50 pointer-events-none' : ''}
    `}>
      <div className="flex gap-4 md:gap-5">
        <Link
          href={`/product/${item.variant.product.slug || 'unknown'}`}
          className="relative w-24 h-24 md:w-28 md:h-28 flex-shrink-0 bg-gray-100 dark:bg-[#0c0c0e] rounded-xl overflow-hidden group/image"
        >
          <Image
            src={item.variant.product.thumbnail?.url || '/no-image.png'}
            alt={item.variant.product.name}
            fill
            className="object-contain p-2 group-hover/image:scale-105 transition-transform duration-300"
            sizes="128px"
          />
          {hasDiscount && (
            <div className="absolute top-2 left-2 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs font-bold px-2 py-1 rounded-md shadow-lg">
              -{discountPercent}%
            </div>
          )}
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex justify-between gap-4 mb-1">
            <Link
              href={`/product/${item.variant.product.slug || 'unknown'}`}
              className="font-semibold text-gray-900 dark:text-[#E6E6E6] hover:text-purple-600 dark:hover:text-[#C084FC] transition-colors line-clamp-2 text-base md:text-lg"
            >
              {item.variant.product.name}
            </Link>
            <button
              onClick={() => onRemove(item.id)}
              className="text-gray-400 dark:text-[#9CA3AF] hover:text-red-500 dark:hover:text-red-400 transition-colors flex-shrink-0 p-1"
              aria-label="Remove item"
            >
              <Icon name="Trash2" size={18} />
            </button>
          </div>

          {item.variant.attributes && item.variant.attributes.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-1 mb-3">
              {item.variant.attributes.map((attr, idx) => (
                <span key={idx} className="text-xs text-gray-500 dark:text-[#9CA3AF] bg-gray-100 dark:bg-white/5 px-2 py-0.5 rounded-full">
                  {attr.attribute.name}: {attr.values.map(v => v.name).join(', ')}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">
                {formatPrice(item.variant.pricing.price.gross.amount)}
              </span>
              {hasDiscount && (
                <span className="text-sm text-gray-400 dark:text-[#6B7280] line-through">
                  {formatPrice(item.variant.pricing.priceUndiscounted!.gross.amount)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 bg-gray-100 light dark:bg-[#0c0c0e] rounded-full border border-gray-200 dark:border-white/10 p-1">
              <button
                onClick={() => onQuantityChange(item.id, item.quantity - 1)}
                disabled={item.quantity <= 1 || isProcessing}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-purple-100 dark:hover:bg-purple-500/20 text-gray-700 dark:text-[#E6E6E6] disabled:opacity-40 transition-colors"
                aria-label="Decrease quantity"
              >
                <Icon name="Minus" size={14} />
              </button>
              <span className="w-8 text-center font-mono text-sm font-medium text-gray-900 dark:text-[#E6E6E6]">
                {item.quantity}
              </span>
              <button
                onClick={() => onQuantityChange(item.id, item.quantity + 1)}
                disabled={item.quantity >= item.variant.quantityAvailable || isProcessing}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-purple-100 dark:hover:bg-purple-500/20 text-gray-700 dark:text-[#E6E6E6] disabled:opacity-40 transition-colors"
                aria-label="Increase quantity"
              >
                <Icon name="Plus" size={14} />
              </button>
            </div>

            <div className="text-right min-w-[80px]">
              <div className="text-xs text-gray-400 dark:text-[#9CA3AF] uppercase tracking-wide">Line total</div>
              <div className="text-lg font-bold text-gray-900 dark:text-[#E6E6E6]">
                {formatPrice(item.variant.pricing.price.gross.amount * item.quantity)}
              </div>
            </div>
          </div>

          {item.variant.quantityAvailable < 5 && (
            <div className="mt-3 flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 px-2 py-1 rounded-full w-fit">
              <Icon name="AlertCircle" size={12} />
              <span>Only {item.variant.quantityAvailable} left in stock</span>
            </div>
          )}
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    </div>
  );
}

// ===============================================================================
// EMPTY CART CONTENT (بدون بخش‌های تکراری)
// ===============================================================================

function EmptyCartContent() {
  return (
    <div className="max-w-md mx-auto text-center py-12">
      <div className="w-24 h-24 mx-auto mb-6 bg-gray-100 dark:bg-[#141419] rounded-full flex items-center justify-center border border-gray-200 dark:border-white/10">
        <Icon name="ShoppingCart" size={48} className="text-gray-400 dark:text-[#6B7280]" />
      </div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-[#E6E6E6] mb-2">
        Your cart is empty
      </h2>
      <p className="text-gray-500 dark:text-[#9CA3AF] mb-8">
        Looks like you haven&apos;t added anything to your cart yet.
      </p>
      <Link
        href="/products"
        className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white rounded-xl font-medium transition-all shadow-md shadow-purple-600/20 dark:shadow-purple-500/30"
      >
        Start Shopping
        <Icon name="ArrowRight" size={20} />
      </Link>
    </div>
  );
}

// ===============================================================================
// SKELETON LOADER
// ===============================================================================

function CartPageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 dark:bg-[#1e1e27] rounded w-48 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-100 dark:bg-[#141419] rounded-xl p-6 h-32 border border-gray-200 dark:border-white/5" />
            ))}
          </div>
          <div className="bg-gray-100 dark:bg-[#141419] rounded-xl p-6 h-64 border border-gray-200 dark:border-white/5" />
        </div>
      </div>
    </div>
  );
}