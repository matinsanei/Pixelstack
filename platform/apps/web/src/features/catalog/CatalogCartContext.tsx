'use client';

/**
 * Catalog cart (catalog-mode shops): client-side only, localStorage-backed.
 * No accounts, no Saleor — items are {slug, name, price, image, qty} snapshots.
 * Checkout posts to custom-api `/api/catalog/checkout` which re-prices
 * server-side (client totals are display-only, never trusted).
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export interface CatalogCartLine {
  slug: string;
  name: string;
  price: number | null;
  image: string | null;
  quantity: number;
}

interface CatalogCartContextType {
  lines: CatalogCartLine[];
  count: number;
  subtotal: number;
  add: (line: Omit<CatalogCartLine, 'quantity'>, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
}

const CatalogCartContext = createContext<CatalogCartContextType>({
  lines: [],
  count: 0,
  subtotal: 0,
  add: () => {},
  setQty: () => {},
  remove: () => {},
  clear: () => {},
});

const KEY = 'catalog-cart-v1';

function load(): CatalogCartLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((l) => l && l.slug && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function CatalogCartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CatalogCartLine[]>([]);

  useEffect(() => {
    setLines(load());
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* private mode — cart just won't persist */
    }
  }, [lines]);

  const add = useCallback((line: Omit<CatalogCartLine, 'quantity'>, qty = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.slug === line.slug);
      if (found) {
        return prev.map((l) =>
          l.slug === line.slug ? { ...l, quantity: Math.min(99, l.quantity + qty) } : l,
        );
      }
      return [...prev, { ...line, quantity: Math.min(99, Math.max(1, qty)) }];
    });
  }, []);

  const setQty = useCallback((slug: string, qty: number) => {
    setLines((prev) =>
      qty <= 0 ? prev.filter((l) => l.slug !== slug) : prev.map((l) => (l.slug === slug ? { ...l, quantity: Math.min(99, qty) } : l)),
    );
  }, []);

  const remove = useCallback((slug: string) => {
    setLines((prev) => prev.filter((l) => l.slug !== slug));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const { count, subtotal } = useMemo(() => {
    return {
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: lines.reduce((s, l) => s + (Number(l.price) || 0) * l.quantity, 0),
    };
  }, [lines]);

  const value = useMemo(
    () => ({ lines, count, subtotal, add, setQty, remove, clear }),
    [lines, count, subtotal, add, setQty, remove, clear],
  );

  return <CatalogCartContext.Provider value={value}>{children}</CatalogCartContext.Provider>;
}

export function useCatalogCart(): CatalogCartContextType {
  return useContext(CatalogCartContext);
}
