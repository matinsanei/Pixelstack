"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CartData } from '@/shared/types';

interface CartContextType {
  cart: CartData | null;
  isLoading: boolean;
  error: string | null;
  addToCart: (variantId: string, quantity: number, channel: string) => Promise<void>;
  removeFromCart: (variantId: string) => Promise<void>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
  initialCart?: CartData | null;
}

function transformCartResponse(data: { items: any[]; isGuest: boolean; userId?: string }): CartData {
  const lines = data.items || [];
  const subtotal = lines.reduce((sum: number, item: any) => {
    return sum + (item.product?.price || 0) * item.quantity;
  }, 0);

  return {
    id: 'local-cart',
    lines,
    isGuest: data.isGuest,
    userId: data.userId,
    subtotalPrice: { gross: { amount: subtotal } },
    shippingPrice: { gross: { amount: 0 } },
    totalPrice: { gross: { amount: subtotal } },
  };
}

export const CartProvider: React.FC<CartProviderProps> = ({ children, initialCart }) => {
  const [cart, setCart] = useState<CartData | null>(initialCart || null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCart = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/cart', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!response.ok) {
        if (response.status === 404) {
          setCart(null);
          return;
        }
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to fetch cart');
      }

      const result = await response.json();
      const cartData = result.data ? transformCartResponse(result.data) : result;
      setCart(cartData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch cart';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addToCart = useCallback(async (variantId: string, quantity: number, channel: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, quantity, channel }),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to add item to cart');
      }

      const result = await response.json();
      const items = result.data?.items || result.items || result;
      if (Array.isArray(items)) {
        setCart(prev => prev ? { ...prev, lines: items } : transformCartResponse({ items, isGuest: true }));
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add item to cart';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const removeFromCart = useCallback(async (variantId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to remove item from cart');
      }

      const result = await response.json();
      const items = result.data?.items || result.items || result;
      if (Array.isArray(items)) {
        setCart(prev => prev ? { ...prev, lines: items } : null);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to remove item from cart';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateQuantity = useCallback(async (variantId: string, quantity: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity }),
        credentials: 'include',
      });

      if (!response.ok) {
        let errorMessage = 'Failed to update quantity';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch {}
        throw new Error(errorMessage);
      }

      const result = await response.json();
      const items = result.data?.items || result.items || result;
      if (Array.isArray(items)) {
        setCart(prev => prev ? { ...prev, lines: items } : null);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update quantity';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearCart = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/cart/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!response.ok) {
        let errorMessage = 'Failed to clear cart';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch {}
        throw new Error(errorMessage);
      }

      setCart(null);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to clear cart';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCart) {
      setCart(initialCart);
    } else {
      if (typeof window !== 'undefined') {
        refreshCart();
      }
    }
  }, [initialCart, refreshCart]);

  useEffect(() => {
    const handleCartUpdate = () => {
      refreshCart();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('cart-updated', handleCartUpdate);
      return () => window.removeEventListener('cart-updated', handleCartUpdate);
    }
  }, [refreshCart]);

  const value: CartContextType = {
    cart,
    isLoading,
    error,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    refreshCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
