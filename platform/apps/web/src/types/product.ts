// src/types/product.ts

import type { Variant } from "./variant"; // Import Variant type from the canonical source

/**
 * Represents a selectable item used within product filtering
 * (e.g., categories, brands, materials, or features).
 */
export interface FilterItem {
  id: string;
  name: string;
}

/**
 * Represents the currently applied filters in the product listing UI.
 */
export interface ActiveFilters {
  priceRange?: { min: number | null; max: number | null };
  categories?: FilterItem[];
  brands?: FilterItem[];
  materials?: FilterItem[];
  features?: FilterItem[];
}

/**
 * Supported product sorting options.
 */
export type SortValue =
  | "newest"
  | "price_low"
  | "price_high"
  | "rating";

/**
 * Filter keys that accept array-based values.
 */
export type ArrayFilterType =
  | "categories"
  | "brands"
  | "materials"
  | "features";

/**
 * Base product structure shared across product representations.
 */
export interface BaseProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  image?: string;
}

/**
 * Full product representation used across product detail pages,
 * search results, and product listings.
 */
export interface Product extends BaseProduct {
  rating?: number | null;
  stock?: number;
  isAvailable: boolean;
  cursor?: string;
  description?: string;
  seoDescription?: string;
  reviewCount?: number;
  externalReference?: string;

  category?: {
    name: string;
    slug: string;
  };

  pricing?: {
    priceRange?: {
      start?: {
        gross?: {
          amount: number;
        };
      };
      stop?: {
        gross?: {
          amount: number;
        };
      };
    };
  };

  media?: {
    url: string;
  }[];

  thumbnail?: {
    url: string;
    alt?: string;
  };

  variants?: Variant[];
}