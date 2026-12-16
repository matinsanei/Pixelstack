"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { CartData } from '@/shared/types';
import { useAuth } from './AuthContext';
import { useShop } from './ShopContext';

interface CartContextType {
  cart: CartData | null;
  isLoading: boolean;
  isCartLoaded: boolean;
  error: string | null;
  addToCart: (variantId: string, quantity: number, channel: string) => Promise<void>;
  removeFromCart: (variantId: string) => Promise<void>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  applyVoucher: (promoCode: string) => Promise<{ discountAmount: number; voucherCode: string }>;
  removeVoucher: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
  initialCart?: CartData | null;
}

function transformCartResponse(data: { items: any[]; isGuest: boolean; userId?: string; subtotal?: number; tax?: number; shippingCost?: number; total?: number; currency?: string | null; displayGrossPrices?: boolean; email?: string; shippingAddress?: any; deliveryMethod?: any; availableShippingMethods?: any[]; discountAmount?: number; voucherCode?: string | null; isFreeShipping?: boolean; isPostPaid?: boolean }): CartData {
  const lines = data.items || [];

  const subtotal = data.subtotal ?? lines.reduce((sum: number, item: any) => {
    return sum + (item.product?.price || 0) * item.quantity;
  }, 0);

  const tax = data.tax ?? 0;
  const shipping = data.shippingCost ?? data.deliveryMethod?.price?.amount ?? 0;
  const discountAmount = data.discountAmount ?? 0;
  const isPostPaid = data.isPostPaid ?? (data.deliveryMethod as any)?.isPostPaid ?? false;
  const effectiveShipping = isPostPaid ? 0 : shipping;
  const total = data.total ?? Math.max(0, subtotal + tax + effectiveShipping - discountAmount);
  const displayGrossPrices = data.displayGrossPrices ?? true;
  const subtotalNet = subtotal;
  const grossSubtotal = subtotalNet + tax;

  return {
    id: 'local-cart',
    lines,
    isGuest: data.isGuest,
    userId: data.userId,
    email: data.email,
    shippingAddress: data.shippingAddress,
    deliveryMethod: data.deliveryMethod,
    availableShippingMethods: data.availableShippingMethods || [],
    subtotalPrice: { gross: { amount: subtotal } },
    shippingPrice: { gross: { amount: shipping } },
    discount: discountAmount > 0 ? { amount: discountAmount } : undefined,
    voucherCode: data.voucherCode ?? undefined,
    isFreeShipping: data.isFreeShipping ?? false,
    isPostPaid,
    tax,
    currency: data.currency ?? null,
    displayGrossPrices,
    subtotalNet,
    grossSubtotal,
    totalPrice: { gross: { amount: total } },
  } as any;
}

export const CartProvider: React.FC<CartProviderProps> = ({ children, initialCart }) => {
  const { accessToken } = useAuth();
  const [cart, setCart] = useState<CartData | null>(initialCart || null);
  const [pendingCount, setPendingCount] = useState(0);
  const isLoading = pendingCount > 0;
  const [isCartLoaded, setIsCartLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const appliedMutationSeqRef = useRef(0);
  const appliedRefreshSeqRef = useRef(0);
  const activeMutationsRef = useRef(0);
  const mutationSeqRef = useRef(0);
  const needsReconcileRef = useRef(false);
  const refreshCartRef = useRef<(() => Promise<void>) | null>(null);

  const beginRequest = useCallback(() => {
    setPendingCount((c) => c + 1);
    return ++requestSeqRef.current;
  }, []);
  const endRequest = useCallback(() => {
    setPendingCount((c) => Math.max(0, c - 1));
  }, []);
  const beginMutation = useCallback(() => {
    activeMutationsRef.current += 1;
    const seq = beginRequest();
    mutationSeqRef.current = seq;
    return seq;
  }, [beginRequest]);
  const endMutation = useCallback(() => {
    activeMutationsRef.current = Math.max(0, activeMutationsRef.current - 1);
    endRequest();
    if (activeMutationsRef.current === 0 && needsReconcileRef.current) {
      needsReconcileRef.current = false;
      void refreshCartRef.current?.();
    }
  }, [endRequest]);

  // Item mutations now return the full cart snapshot (totals + discount). Use it
  // when available so the voucher discount and total update immediately on
  // add/remove/quantity-change; otherwise fall back to just refreshing the lines.
  // Mutations only compare against appliedMutationSeqRef so a concurrent GET
  // sequence never discards a newer mutation's server snapshot.
  const applyCartMutationPayload = useCallback(
    (result: any, seq: number) => {
      if (seq >= appliedMutationSeqRef.current) {
        appliedMutationSeqRef.current = seq;
        const d = result?.data;
        if (d && Array.isArray(d.items) && typeof d.total === 'number') {
          setCart(transformCartResponse(d));
        } else if (d && Array.isArray(d.items)) {
          setCart((prev) =>
            prev
              ? { ...prev, lines: d.items as any[] }
              : transformCartResponse({ items: d.items, isGuest: false }),
          );
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    },
    [],
  );

  // Always-current ref so callbacks don't need accessToken in their dep array
  const tokenRef = useRef<string | null>(accessToken);
  tokenRef.current = accessToken;

  const authHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (tokenRef.current) headers['Authorization'] = `Bearer ${tokenRef.current}`;
    return headers;
  }, []);

  const refreshCart = useCallback(async () => {
    const seq = beginRequest();
    setError(null);
    try {
      const response = await fetch('/api/cart', {
        method: 'GET',
        headers: authHeaders(),
        credentials: 'include',
      });

      if (!response.ok) {
        if (response.status === 404) {
          if (activeMutationsRef.current === 0 && seq > mutationSeqRef.current && seq >= appliedRefreshSeqRef.current) {
            appliedRefreshSeqRef.current = seq;
            setCart(null);
          } else if (activeMutationsRef.current > 0 || seq <= mutationSeqRef.current) {
            if (activeMutationsRef.current === 0) {
              void refreshCartRef.current?.();
            } else {
              needsReconcileRef.current = true;
            }
          }
          return;
        }
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to fetch cart');
      }

      const result = await response.json();
      if (activeMutationsRef.current === 0 && seq > mutationSeqRef.current && seq >= appliedRefreshSeqRef.current) {
        appliedRefreshSeqRef.current = seq;
        const cartData = result.data ? transformCartResponse(result.data) : result;
        setCart(cartData);
      } else if (activeMutationsRef.current > 0 || seq <= mutationSeqRef.current) {
        if (activeMutationsRef.current === 0) {
          void refreshCartRef.current?.();
        } else {
          needsReconcileRef.current = true;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch cart';
      setError(message);
    } finally {
      endRequest();
    }
  }, [authHeaders, beginRequest, endRequest]);
  refreshCartRef.current = refreshCart;

  const addToCart = useCallback(async (variantId: string, quantity: number, channel: string) => {
    const seq = beginMutation();
    setError(null);
    try {
      const response = await fetch('/api/cart/items', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ variantId, quantity, channel }),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to add item to cart');
      }

      const result = await response.json();
      applyCartMutationPayload(result, seq);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add item to cart';
      setError(message);
      throw err;
    } finally {
      endMutation();
    }
  }, [authHeaders, applyCartMutationPayload, beginMutation, endMutation]);

  const removeFromCart = useCallback(async (variantId: string) => {
    const seq = beginMutation();
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to remove item from cart');
      }

      const result = await response.json();
      applyCartMutationPayload(result, seq);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to remove item from cart';
      setError(message);
      throw err;
    } finally {
      endMutation();
    }
  }, [authHeaders, applyCartMutationPayload, beginMutation, endMutation]);

  const updateQuantity = useCallback(async (variantId: string, quantity: number) => {
    const seq = beginMutation();
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'PATCH',
        headers: authHeaders(),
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
      applyCartMutationPayload(result, seq);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update quantity';
      setError(message);
      throw err;
    } finally {
      endMutation();
    }
  }, [authHeaders, applyCartMutationPayload, beginMutation, endMutation]);

  const clearCart = useCallback(async () => {
    const seq = beginMutation();
    setError(null);
    try {
      const response = await fetch('/api/cart/clear', {
        method: 'POST',
        headers: authHeaders(),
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

      if (seq >= appliedMutationSeqRef.current) {
        appliedMutationSeqRef.current = seq;
        setCart(null);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to clear cart';
      setError(message);
      throw err;
    } finally {
      endMutation();
    }
  }, [authHeaders, beginMutation, endMutation]);

  const applyVoucher = useCallback(async (promoCode: string): Promise<{ discountAmount: number; voucherCode: string }> => {
    const seq = beginMutation();
    setError(null);
    try {
      const response = await fetch('/api/cart/voucher', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ promoCode }),
        credentials: 'include',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || 'کد تخفیف معتبر نیست');
      }

      // Refresh full cart so totals update
      const cartData = result.data ? transformCartResponse(result.data) : null;
      if (cartData && seq >= appliedMutationSeqRef.current) {
        appliedMutationSeqRef.current = seq;
        setCart(cartData);
      }
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('cart-updated'));

      return { discountAmount: result.data?.discountAmount ?? 0, voucherCode: result.data?.voucherCode ?? promoCode };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در اعمال کد تخفیف';
      setError(message);
      throw err;
    } finally {
      endMutation();
    }
  }, [authHeaders, beginMutation, endMutation]);

  const removeVoucher = useCallback(async (): Promise<void> => {
    const seq = beginMutation();
    setError(null);
    try {
      const response = await fetch('/api/cart/voucher', {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'خطا در حذف کد تخفیف');
      }

      const result = await response.json();
      const cartData = result.data ? transformCartResponse(result.data) : null;
      if (cartData && seq >= appliedMutationSeqRef.current) {
        appliedMutationSeqRef.current = seq;
        setCart(cartData);
      }
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('cart-updated'));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در حذف کد تخفیف';
      setError(message);
      throw err;
    } finally {
      endMutation();
    }
  }, [authHeaders, beginMutation, endMutation]);

  // Initial cart load (skipped for catalog-mode shops — no commerce backend).
  const { mode: shopMode } = useShop();
  useEffect(() => {
    if (shopMode === 'catalog') {
      setIsCartLoaded(true);
      return;
    }
    if (initialCart) {
      setCart(initialCart);
      setIsCartLoaded(true);
    } else if (typeof window !== 'undefined') {
      refreshCart().finally(() => setIsCartLoaded(true));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopMode]);

  // On login: migrate guest cart into user cart, then refresh.
  // On logout: refresh to get clean guest state.
  const prevTokenRef = useRef<string | null>(null);
  useEffect(() => {
    const prevToken = prevTokenRef.current;
    prevTokenRef.current = accessToken;

    if (accessToken === prevToken) return;

    if (accessToken && !prevToken) {
      // Just logged in — try to merge any existing guest cart, then refresh
      fetch('/api/cart/migrate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        credentials: 'include',
      })
        .then((res) => {
          if (!res.ok) console.warn(`[Cart] Guest cart migration failed with status ${res.status}`);
        })
        .catch(() => { })
        .finally(() => refreshCart());
    } else if (!accessToken && prevToken) {
      // Just logged out — show fresh guest cart
      refreshCart();
    }
  }, [accessToken, refreshCart]);

  // Listen for cart-updated events from other parts of the app
  useEffect(() => {
    const handleCartUpdate = () => refreshCart();
    if (typeof window !== 'undefined') {
      window.addEventListener('cart-updated', handleCartUpdate);
      return () => window.removeEventListener('cart-updated', handleCartUpdate);
    }
  }, [refreshCart]);

  const value: CartContextType = {
    cart,
    isLoading,
    isCartLoaded,
    error,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    refreshCart,
    applyVoucher,
    removeVoucher,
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
