import {
  MOCK_PRODUCTS,
  MOCK_CATEGORIES,
  MOCK_BRANDS,
  MOCK_USER,
  MOCK_ORDERS,
  MOCK_ADDRESSES,
  type Product,
  type Category,
  type Brand,
  type UserProfile,
  type Order,
  type Address,
} from '@/mocks/shop-data';
import { MOCK_HOME_LAYOUT, type CmsBlock } from '@/mocks/layout-mock';

const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || 'http://localhost:3000'
  : (import.meta.env.PUBLIC_API_URL || 'http://localhost:3000');

const TIMEOUT_MS = 2000;

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resilient API Service with automatic offline fallback to Mock Data.
 * Guarantees zero runtime crashes even when backend is offline.
 */
export const apiClient = {
  /**
   * Fetch SDUI Layout by page slug (e.g., 'home')
   */
  async getLayout(slug: string = 'home'): Promise<{ layout: CmsBlock[]; isMocked: boolean }> {
    try {
      const res = await fetchWithTimeout(`${API_BASE_URL}/api/layout/${slug}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return { layout: data, isMocked: false };
        }
      }
    } catch {
      // Gracefully fall through to mock data
    }
    return { layout: MOCK_HOME_LAYOUT, isMocked: true };
  },

  /**
   * Fetch products with optional filtering, search, and sorting
   */
  async getProducts(params?: {
    category?: string;
    search?: string;
    sort?: 'cheapest' | 'expensive' | 'rating' | 'newest';
  }): Promise<{ products: Product[]; total: number; isMocked: boolean }> {
    try {
      const query = new URLSearchParams();
      if (params?.category) query.set('category', params.category);
      if (params?.search) query.set('search', params.search);
      if (params?.sort) query.set('sort', params.sort);

      const res = await fetchWithTimeout(`${API_BASE_URL}/api/products?${query.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.items)) {
          return { products: data.items, total: data.total || data.items.length, isMocked: false };
        }
      }
    } catch {
      // Fallback
    }

    // Process mock products
    let list = [...MOCK_PRODUCTS];

    if (params?.category) {
      list = list.filter((p) => p.categorySlug === params.category);
    }
    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.titleEn.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
      );
    }
    if (params?.sort === 'cheapest') {
      list.sort((a, b) => a.price - b.price);
    } else if (params?.sort === 'expensive') {
      list.sort((a, b) => b.price - a.price);
    } else if (params?.sort === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    }

    return { products: list, total: list.length, isMocked: true };
  },

  /**
   * Fetch product details by slug
   */
  async getProductBySlug(slug: string): Promise<{ product: Product | null; isMocked: boolean }> {
    try {
      const res = await fetchWithTimeout(`${API_BASE_URL}/api/products/${slug}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.id) {
          return { product: data, isMocked: false };
        }
      }
    } catch {
      // Fallback
    }

    const found = MOCK_PRODUCTS.find((p) => p.slug === slug) || null;
    return { product: found, isMocked: true };
  },

  /**
   * Fetch all categories
   */
  async getCategories(): Promise<{ categories: Category[]; isMocked: boolean }> {
    try {
      const res = await fetchWithTimeout(`${API_BASE_URL}/api/categories`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return { categories: data, isMocked: false };
        }
      }
    } catch {
      // Fallback
    }
    return { categories: MOCK_CATEGORIES, isMocked: true };
  },

  /**
   * Fetch user profile
   */
  async getProfile(): Promise<UserProfile> {
    return MOCK_USER;
  },

  /**
   * Fetch user orders
   */
  async getOrders(): Promise<Order[]> {
    return MOCK_ORDERS;
  },

  /**
   * Fetch user addresses
   */
  async getAddresses(): Promise<Address[]> {
    return MOCK_ADDRESSES;
  },
};
