"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import api from '@/services/api';

// Define types for the data structures
interface Product {
  id: string | number;
  name: string;
  // Add other fields
}

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

interface Filters {
  categories: { id: string }[];
  materials: { id: string }[];
  brands: { id: string }[];
  features: { id: string }[];
  priceRange: { min: number | null; max: number | null };
}

interface UseProductsProps {
  filters: Filters;
  sortBy: string;
  searchQuery: string;
}

export const useProducts = ({ filters, sortBy, searchQuery }: UseProductsProps) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>({ hasNextPage: false, endCursor: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const endCursorRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const fetchProducts = useCallback(async (isLoadMore = false) => {
    if (!isLoadMore) {
      abortControllerRef.current?.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    setLoading(true);
    setError(null);
    try {
      const gqlFilterInput: Record<string, unknown> = {
        ...(searchQuery && { search: searchQuery }),
        ...(filters.categories.length > 0 && { categories: filters.categories.map(c => c.id) }),
        ...(filters.materials.length > 0 && { materials: filters.materials.map(m => m.id) }),
        ...(filters.brands.length > 0 && { brands: filters.brands.map(b => b.id) }),
        ...(filters.features.length > 0 && { features: filters.features.map(f => f.id) }),
      };
      
      if (filters.priceRange && (filters.priceRange.min !== null || filters.priceRange.max !== null)) {
        gqlFilterInput.price = {
            ...(filters.priceRange.min !== null && { gte: Number(filters.priceRange.min) }),
            ...(filters.priceRange.max !== null && { lte: Number(filters.priceRange.max) }),
        };
      }

      const response = await api.post(
        '/api/products',
        {
          first: 20,
          after: isLoadMore ? endCursorRef.current : null,
          sortBy: sortBy,
          filter: gqlFilterInput,
        },
        { signal: controller.signal }
      );

      if (seq !== requestSeqRef.current || controller.signal.aborted) {
        return;
      }

      if (response.data.success) {
        const { products: newProducts, pageInfo: newPageInfo } = response.data.data;
        endCursorRef.current = newPageInfo.endCursor;
        setProducts(prev => isLoadMore ? [...prev, ...newProducts] : newProducts);
        setPageInfo(newPageInfo);
      } else {
        throw new Error(response.data.message || 'Failed to fetch products');
      }
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        seq !== requestSeqRef.current ||
        (err instanceof Error && (err.name === 'AbortError' || err.name === 'CanceledError'))
      ) {
        return;
      }
      const error = err instanceof Error ? err : new Error('Unknown error occurred');
      setError(error);
      console.error("Error fetching products:", error);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [filters, sortBy, searchQuery]);

  useEffect(() => {
    fetchProducts(false);
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [filters, sortBy, searchQuery, fetchProducts]);

  const loadMore = useCallback(() => {
    if (pageInfo.hasNextPage && !loading) {
      fetchProducts(true);
    }
  }, [pageInfo.hasNextPage, loading, fetchProducts]);

  return { products, loading, error, hasMore: pageInfo.hasNextPage, loadMore };
};
