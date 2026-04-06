"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CartData } from '@/shared/types';
import { getCookie, setCookie } from '@/shared/utils/cookie';
import { logger } from '@/lib/logger';

interface CartContextType {
  cart: CartData | null;
  isLoading: boolean;
  error: string | null;
  addToCart: (variantId: string, quantity: number, channel: string) => Promise<void>;
  removeFromCart: (lineId: string) => Promise<void>;
  updateQuantity: (lineId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
  initialCart?: CartData | null;
}

export const CartProvider: React.FC<CartProviderProps> = ({ children, initialCart }) => {
  const [cart, setCart] = useState<CartData | null>(initialCart || null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get checkoutId from cookie or localStorage
  const getCheckoutId = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const cookieCheckoutId = getCookie('checkoutId');
    const localCheckoutId = localStorage.getItem('checkoutId');
    return cookieCheckoutId || localCheckoutId;
  }, []);

  // Refresh cart data from server
  const refreshCart = useCallback(async () => {
    const checkoutId = getCheckoutId();
    if (!checkoutId) {
      setCart(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      logger.log('Refreshing cart with checkoutId:', checkoutId);
      
      const url = checkoutId ? `/api/cart?checkoutId=${checkoutId}` : '/api/cart';
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      logger.log('Refresh cart response status:', response.status);

      if (!response.ok) {
        if (response.status === 404) {
          logger.log('Cart not found, setting cart to null');
          setCart(null);
          return;
        }
        const errorData = await response.json();
        console.error('Refresh cart error response:', errorData);
        throw new Error(errorData.error || errorData.message || 'Failed to fetch cart');
      }

      const cartData = await response.json();
      logger.log('Refresh cart success result:', cartData);
      setCart(cartData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch cart';
      setError(message);
      console.error('Error refreshing cart:', err);
    } finally {
      setIsLoading(false);
    }
  }, [getCheckoutId]);

  // Add item to cart
  const addToCart = useCallback(async (variantId: string, quantity: number, channel: string) => {
    setIsLoading(true);
    setError(null);
    try {
      logger.log('Adding item to cart:', { variantId, quantity, channel });
      
      const response = await fetch('/api/cart/add-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, quantity, channel }),
        credentials: 'include',
      });

      logger.log('Add to cart response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Add to cart error response:', errorData);
        throw new Error(errorData.error || errorData.message || 'Failed to add item to cart');
      }

      const result = await response.json();
      logger.log('Add to cart success result:', result);
      
      // Update checkoutId if provided
      if (result.checkoutId) {
        setCookie('checkoutId', result.checkoutId);
        if (typeof window !== 'undefined') {
          localStorage.setItem('checkoutId', result.checkoutId);
        }
      }

      // Update cart state
      if (result.cart) {
        setCart(result.cart);
      }

      // Dispatch cart update event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add item to cart';
      setError(message);
      console.error('Error adding to cart:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Remove item from cart
  const removeFromCart = useCallback(async (lineId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      logger.log('Removing item from cart:', { lineId });
      
      const response = await fetch('/api/cart/remove-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lineId }),
        credentials: 'include',
      });

      logger.log('Remove item response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Remove item error response:', errorData);
        throw new Error(errorData.error || errorData.message || 'Failed to remove item from cart');
      }

      const result = await response.json();
      logger.log('Remove item success result:', result);
      
      if (result.cart) {
        setCart(result.cart);
      }

      // Dispatch cart update event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to remove item from cart';
      setError(message);
      console.error('Error removing from cart:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Update item quantity
  const updateQuantity = useCallback(async (lineId: string, quantity: number) => {
    setIsLoading(true);
    setError(null);
    try {
      logger.log('Updating quantity:', { lineId, quantity });
      
      const response = await fetch('/api/cart/update-quantity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lineId, quantity }),
        credentials: 'include',
      });

      logger.log('Update quantity response status:', response.status);

      if (!response.ok) {
        let errorMessage = 'Failed to update quantity';
        try {
          const errorData = await response.json();
          console.error('Update quantity error response:', errorData);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      logger.log('Update quantity success result:', result);
      
      if (result.cart) {
        setCart(result.cart);
      }

      // Dispatch cart update event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update quantity';
      setError(message);
      console.error('Error updating quantity:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Clear cart
  const clearCart = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      logger.log('Clearing cart');
      
      const response = await fetch('/api/cart/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      logger.log('Clear cart response status:', response.status);

      if (!response.ok) {
        let errorMessage = 'Failed to clear cart';
        try {
          const errorData = await response.json();
          console.error('Clear cart error response:', errorData);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      logger.log('Clear cart success result:', result);
      
      setCart(null);
      
      // Clear checkoutId
      setCookie('checkoutId', '');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('checkoutId');
      }

      // Dispatch cart update event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to clear cart';
      setError(message);
      console.error('Error clearing cart:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initialize cart on mount
  useEffect(() => {
    if (initialCart) {
      setCart(initialCart);
    } else {
      // Only refresh cart on client side to avoid hydration issues
      if (typeof window !== 'undefined') {
        refreshCart();
      }
    }
  }, [initialCart, refreshCart]);

  // Listen for cart updates from other components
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
