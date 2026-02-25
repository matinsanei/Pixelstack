"use client";

import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/AppIcon';
import { useCart } from '@/contexts/CartContext';
import { toast } from 'sonner';
import CartRecommendations from './components/CartRecommendations';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface CartItem {
  id: string;
  quantity: number;
  variant: {
    quantityAvailable: number;
    attributes: {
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

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ShoppingCartClient() {
  const router = useRouter();
  const { cart, updateQuantity, clearCart } = useCart();
  const [processingItems, setProcessingItems] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // ═══════════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ═══════════════════════════════════════════════════════════════════════════════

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
      await updateQuantity(lineId, 0); // Remove by setting quantity to 0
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

  // ═══════════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════════════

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

  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════════

  if (loading) {
    return <CartPageSkeleton />;
  }

  if (!cart || cart.lines.length === 0) {
    return <EmptyCart />;
  }

  const savings = calculateSavings();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* ═══════════════════════════════════════════════════════════════════════════════
          HEADER - با فاصله مناسب از navbar
      ═══════════════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 pt-20 sm:pt-24 pb-6 sm:pb-8">
        <div className="container mx-auto px-4">
          {/* Mobile Layout */}
          <div className="sm:hidden">
            <div className="flex items-center justify-center mb-4">
              <div className="p-2.5 bg-primary-50 dark:bg-primary-900/30 rounded-xl">
                <Icon name="ShoppingCart" size={28} className="text-primary-600 dark:text-primary-400" />
              </div>
            </div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white text-center mb-3">
              Shopping Cart
            </h1>
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="flex items-center gap-1.5 bg-primary-100 dark:bg-primary-900/30 px-3 py-1.5 rounded-full">
                <Icon name="Package" size={14} className="text-primary-600 dark:text-primary-400" />
                <span className="text-sm font-bold text-primary-700 dark:text-primary-300">
                  {cart.lines.length} {cart.lines.length === 1 ? 'Item' : 'Items'}
                </span>
              </div>
              {savings > 0 && (
                <div className="flex items-center gap-1.5 bg-green-100 dark:bg-green-900/30 px-3 py-1.5 rounded-full">
                  <Icon name="Tag" size={14} className="text-green-600 dark:text-green-400" />
                  <span className="text-sm font-bold text-green-700 dark:text-green-300">
                    Save {formatPrice(savings)}
                  </span>
                </div>
              )}
            </div>
            {cart.lines.length > 0 && (
              <button
                onClick={handleClearCart}
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-xl transition-colors border border-red-200 dark:border-red-800"
              >
                <Icon name="Trash2" size={16} />
                Clear Cart
              </button>
            )}
          </div>

          {/* Desktop Layout */}
          <div className="hidden sm:flex sm:items-center sm:justify-between gap-4">
            {/* Left Side - Title & Item Count */}
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary-50 dark:bg-primary-900/30 rounded-xl">
                <Icon name="ShoppingCart" size={32} className="text-primary-600 dark:text-primary-400" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-gray-900 dark:text-white">
                  Shopping Cart
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex items-center gap-1.5 bg-primary-100 dark:bg-primary-900/30 px-3 py-1 rounded-full">
                    <Icon name="Package" size={14} className="text-primary-600 dark:text-primary-400" />
                    <span className="text-sm font-bold text-primary-700 dark:text-primary-300">
                      {cart.lines.length} {cart.lines.length === 1 ? 'Item' : 'Items'}
                    </span>
                  </div>
                  {savings > 0 && (
                    <div className="flex items-center gap-1.5 bg-green-100 dark:bg-green-900/30 px-3 py-1 rounded-full">
                      <Icon name="Tag" size={14} className="text-green-600 dark:text-green-400" />
                      <span className="text-sm font-bold text-green-700 dark:text-green-300">
                        Save {formatPrice(savings)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Side - Clear Cart Button */}
            {cart.lines.length > 0 && (
              <button
                onClick={handleClearCart}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-xl transition-colors border border-red-200 dark:border-red-800"
              >
                <Icon name="Trash2" size={16} />
                Clear Cart
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════════
          MAIN CONTENT
      ═══════════════════════════════════════════════════════════════════════════════ */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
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

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 sticky top-24">
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-50 mb-6">
              Order Summary
            </h2>

            <div className="space-y-4 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Subtotal</span>
                <span className="font-medium text-gray-900 dark:text-gray-50">
                  {formatPrice(cart.subtotalPrice.gross.amount)}
                </span>
              </div>

              {savings > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Savings</span>
                  <span className="font-medium text-green-600 dark:text-green-400">
                    -{formatPrice(savings)}
                  </span>
                </div>
              )}

              {cart.shippingPrice && cart.shippingPrice.gross.amount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Shipping</span>
                  <span className="font-medium text-gray-900 dark:text-gray-50">
                    {formatPrice(cart.shippingPrice.gross.amount)}
                  </span>
                </div>
              )}

              {cart.discount && cart.discount.amount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Discount</span>
                  <span className="font-medium text-green-600 dark:text-green-400">
                    -{formatPrice(cart.discount.amount)}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mb-6">
              <div className="flex justify-between">
                <span className="text-base font-bold text-gray-900 dark:text-gray-50">
                  Total
                </span>
                <span className="text-xl font-bold text-gray-900 dark:text-gray-50">
                  {formatPrice(cart.totalPrice.gross.amount)}
                </span>
              </div>
            </div>

            <button
              onClick={handleCheckout}
              className="w-full bg-gradient-to-r from-primary-600 to-primary-500 text-white py-3.5 rounded-xl font-bold hover:from-primary-700 hover:to-primary-600 transition-all shadow-lg shadow-primary-500/30 flex items-center justify-center gap-2"
            >
              Proceed to Checkout
              <Icon name="ArrowRight" size={20} />
            </button>

            <Link
              href="/products"
              className="block text-center text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 mt-4 transition-colors"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
        </div>
      </div>

      {/* Recommendations Section */}
      <CartRecommendations />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CART ITEM CARD
// ═══════════════════════════════════════════════════════════════════════════════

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
          item.variant.pricing.priceUndiscounted!.gross.amount) *
          100
      )
    : 0;

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 md:p-6 transition-opacity ${
      isProcessing ? 'opacity-50 pointer-events-none' : ''
    }`}>
      <div className="flex gap-4">
        {/* Product Image */}
        <Link
          href={`/product/${item.variant.product.slug || 'unknown'}`}
          className="relative w-24 h-24 md:w-32 md:h-32 flex-shrink-0 bg-gray-50 dark:bg-gray-700 rounded-lg overflow-hidden group"
        >
          <Image
            src={item.variant.product.thumbnail?.url || '/no-image.png'}
            alt={item.variant.product.name}
            fill
            className="object-contain p-2 group-hover:scale-105 transition-transform"
            sizes="128px"
          />
          {hasDiscount && (
            <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded">
              -{discountPercent}%
            </div>
          )}
        </Link>

        {/* Product Info */}
        <div className="flex-1 min-w-0">
          <div className="flex justify-between gap-4 mb-2">
            <Link
              href={`/product/${item.variant.product.slug || 'unknown'}`}
              className="font-semibold text-gray-900 dark:text-gray-50 hover:text-primary-600 dark:hover:text-primary-400 transition-colors line-clamp-2"
            >
              {item.variant.product.name}
            </Link>

            <button
              onClick={() => onRemove(item.id)}
              className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors flex-shrink-0"
              aria-label="Remove item"
            >
              <Icon name="Trash2" size={20} />
            </button>
          </div>

          {/* Price */}
          <div className="mb-4">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-gray-900 dark:text-gray-50">
                {formatPrice(item.variant.pricing.price.gross.amount)}
              </span>
              {hasDiscount && (
                <span className="text-sm text-gray-400 line-through">
                  {formatPrice(item.variant.pricing.priceUndiscounted!.gross.amount)}
                </span>
              )}
            </div>
          </div>

          {/* Quantity Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onQuantityChange(item.id, item.quantity - 1)}
                disabled={item.quantity <= 1 || isProcessing}
                className="w-8 h-8 rounded-lg border border-gray-300 dark:border-gray-600 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Icon name="Minus" size={16} />
              </button>

              <span className="w-12 text-center font-medium text-gray-900 dark:text-gray-50">
                {item.quantity}
              </span>

              <button
                onClick={() => onQuantityChange(item.id, item.quantity + 1)}
                disabled={item.quantity >= item.variant.quantityAvailable || isProcessing}
                className="w-8 h-8 rounded-lg border border-gray-300 dark:border-gray-600 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Icon name="Plus" size={16} />
              </button>
            </div>

            {/* Item Total */}
            <div className="text-right">
              <div className="text-sm text-gray-600 dark:text-gray-400">Total</div>
              <div className="text-lg font-bold text-gray-900 dark:text-gray-50">
                {formatPrice(item.variant.pricing.price.gross.amount * item.quantity)}
              </div>
            </div>
          </div>

          {/* Stock Warning */}
          {item.variant.quantityAvailable < 5 && (
            <div className="mt-2 text-xs text-orange-600 dark:text-orange-400">
              Only {item.variant.quantityAvailable} left in stock
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// EMPTY CART
// ═══════════════════════════════════════════════════════════════════════════════

function EmptyCart() {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="max-w-md mx-auto text-center">
        <div className="w-24 h-24 mx-auto mb-6 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
          <Icon name="ShoppingCart" size={48} className="text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-50 mb-2">
          Your cart is empty
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-8">
          Looks like you haven&apos;t added anything to your cart yet
        </p>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
        >
          Start Shopping
          <Icon name="ArrowRight" size={20} />
        </Link>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SKELETON LOADER
// ═══════════════════════════════════════════════════════════════════════════════

function CartPageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white dark:bg-gray-800 rounded-xl p-6 h-32" />
            ))}
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 h-64" />
        </div>
      </div>
    </div>
  );
}
