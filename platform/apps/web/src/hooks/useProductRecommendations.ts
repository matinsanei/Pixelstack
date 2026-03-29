"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { Product } from '@/types/product'; // Assuming Product type is defined here

// Define a more specific error type for better handling
class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Define the structure of the API response
interface RecommendationsApiResponse {
  data: Product[];
  // Add other potential fields if your API returns them, e.g., message, count
}

type RecommendationType = 'related' | 'suggestions';

// Custom hook for fetching product recommendations with enhanced features
export const useProductRecommendations = (type: RecommendationType, productId: string | null = null) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<ApiError | null>(null);

  // useRef to keep track of the latest request ID to prevent race conditions
  const latestRequestId = useRef<number>(0);
  // useRef to store the AbortController instance for the current active request
  const abortControllerRef = useRef<AbortController | null>(null);

  // useCallback to memoize the fetch logic
  const fetchRecommendations = useCallback(async () => {
    // Increment request ID and store it
    latestRequestId.current += 1;
    const currentRequestId = latestRequestId.current;

    setIsLoading(true);
    setError(null); // Reset error on new fetch

    let url: string;
    if (type === 'related' && productId) {
      url = `/api/recommendations/related/${productId}`;
    } else {
      url = '/api/recommendations/suggestions';
    }

    // Create a new AbortController for this request
    const controller = new AbortController();
    abortControllerRef.current = controller; // Store the controller instance
    const signal = controller.signal;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          // Add any other necessary headers, like authentication tokens
        },
        signal, // Pass the signal to fetch
      });

      // If the request was aborted before completion, do nothing further
      if (signal.aborted) {
        return;
      }

      if (!response.ok) {
        const errorText = await response.text();
        const status = response.status;
        console.error(`API Error ${status} for ${url}: ${errorText}`);
        throw new ApiError(`Failed to fetch ${type} products. Status: ${status}`, status);
      }

      const data: RecommendationsApiResponse = await response.json();

      // Ensure the data conforms to our expected structure before setting state
      if (data && Array.isArray(data.data)) {
        // Only update products if this is still the latest request
        if (currentRequestId === latestRequestId.current) {
          setProducts(data.data);
        }
      } else {
        console.warn(`Received unexpected data format from ${url}:`, data);
        if (currentRequestId === latestRequestId.current) {
          setProducts([]); // Default to empty array if data format is wrong
        }
      }

    } catch (err: any) {
      // Ignore AbortError, as it's intentional
      if (err.name === 'AbortError') {
        console.log(`Fetch aborted for ${url}`);
        return;
      }

      console.error(`Error fetching ${type} products from ${url}:`, err);
      // Only update error state if this is the latest request
      if (currentRequestId === latestRequestId.current) {
        setError(err instanceof ApiError ? err : new ApiError('An unknown error occurred.', 500));
        setProducts([]); // Clear products on error
      }

    } finally {
      // Only set loading to false if this is indeed the latest request
      if (currentRequestId === latestRequestId.current) {
        setIsLoading(false);
        // Clean up the ref once the request is fully settled
        abortControllerRef.current = null;
      }
    }
  }, [type, productId]); // Dependencies for useCallback

  useEffect(() => {
    fetchRecommendations();

    // Cleanup function to abort the ongoing request
    return () => {
      // Check if there's an active AbortController stored
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        // console.log('Aborted previous request on cleanup.'); // Optional: for debugging
      }
    };
  }, [fetchRecommendations]); // Depend on the memoized fetchRecommendations

  return { products, isLoading, error };
};
