"use client";

import { useState, useEffect } from 'react';
import { Product } from '@/types/product';

type RecommendationType = 'related' | 'suggestions';

export const useProductRecommendations = (type: RecommendationType, productId: string | null = null) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        let url = '/api/recommendations/suggestions';
        if (type === 'related' && productId) {
          url = `/api/recommendations/related/${productId}`;
        }
        
        // Call the web API routes directly (not through the API service)
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch ${type} products: ${response.status}`);
        }

        const data = await response.json();
        setProducts(data.data || []);
      } catch (error) {
        console.error(`Failed to fetch ${type} products:`, error);
        setProducts([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [type, productId]);

  return { products, isLoading };
};