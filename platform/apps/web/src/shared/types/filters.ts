// Path: src/types/filters.ts

/**
 * ============================================================
 *  Product Filtering & Sorting Type Definitions
 *  Maintained by PixelStack Engineering
 *
 *  Purpose:
 *  Provides strongly‑typed structures for product filtering,
 *  sorting, and product data representation used across the
 *  storefront and API integration layers.
 *
 *  Notes:
 *  - API responses return IDs as strings.
 *  - Many fields are optional to remain compatible with
 *    partial responses from GraphQL queries.
 * ============================================================
 */

/**
 * Generic filter item used for category, brand, material, etc.
 */
export interface FilterItem {
  /** Unique identifier (string to match API response format) */
  id: string;

  /** Display name shown in the UI */
  name: string;

  /** Optional slug used for SEO-friendly URLs */
  slug?: string;

  /** Optional item count returned by aggregation queries */
  count?: number;

  /** Numeric category id — used to build the nested category tree */
  categoryId?: string;

  /** Parent category id (null = root) — used to build the nested category tree */
  parentId?: string | null;

  /** Depth in the tree (0 = root) */
  level?: number;
}

/**
 * Facet value inside a dynamic attribute filter group.
 */
export interface FilterAttributeValue {
  value: string;
  count: number;
}

/**
 * Dynamic attribute facet group (key = attribute slug, label = display name).
 */
export interface FilterAttributeGroup {
  key: string;
  label: string;
  values: FilterAttributeValue[];
}

/**
 * Filter metadata returned from the API.
 * Used to populate filter panels and available options.
 */
export interface FilterData {
  categories: FilterItem[];
  brands: FilterItem[];
  materials: FilterItem[];
  /** Fully dynamic attribute facet groups (brand, material, features, ...) */
  attributes: FilterAttributeGroup[];

  /** Global price range derived from catalog data */
  priceRange: {
    min: number;
    max: number;
  };
}

/**
 * Currently active filters selected by the user.
 */
export interface ActiveFilters {
  /** Selected price boundaries */
  priceRange?: {
    min: number | null;
    max: number | null;
  };

  categories?: FilterItem[];
  brands?: FilterItem[];
  materials?: FilterItem[];
  features?: FilterItem[];
  /** Dynamic attribute selections keyed by attribute slug */
  attributes?: Record<string, FilterItem[]>;
}

/**
 * Keys representing array-based filters.
 * Excludes the priceRange filter which has a different structure.
 */
export type ArrayFilterType = keyof Omit<ActiveFilters, "priceRange">;

/**
 * Supported sorting values used in UI and API queries.
 */
export type SortValue =
  | "relevance"
  | "most-viewed"
  | "newest"
  | "best-selling"
  | "cheapest"
  | "most-expensive"
  | "fastest-delivery"
  | "buyers-choice"
  | "featured";

export const sortMap: Record<
  SortValue,
  { field: string; direction: "ASC" | "DESC" }
> = {
  relevance: { field: "RELEVANCE", direction: "DESC" },
  "most-viewed": { field: "VIEW_COUNT", direction: "DESC" },
  newest: { field: "CREATED_AT", direction: "DESC" },
  "best-selling": { field: "SOLD_COUNT", direction: "DESC" },
  cheapest: { field: "MINIMAL_PRICE", direction: "ASC" },
  "most-expensive": { field: "MINIMAL_PRICE", direction: "DESC" },
  "fastest-delivery": { field: "DELIVERY_TIME", direction: "ASC" },
  "buyers-choice": { field: "BUYER_RATING", direction: "DESC" },
  featured: { field: "FEATURED", direction: "DESC" },
};

/**
 * List of all available sort values.
 * Useful for validation and dropdown generation.
 */
export const ALL_SORT_VALUES: SortValue[] =
  Object.keys(sortMap) as SortValue[];

/**
 * Product variant definition.
 */
export interface Variant {
  /** Variant identifier */
  id: string;

  /** Variant display name (e.g., size or color) */
  name: string;

  /** Available stock quantity */
  quantityAvailable?: number;

  /** Variant price if returned by the API */
  price?: number;
}

/**
 * Product entity used throughout the storefront.
 * Designed to be compatible with partial GraphQL responses.
 */
export interface Product {
  /** Unique product identifier */
  id: string;

  /** Stable Saleor GraphQL Global ID (base64 "Product:<id>") — routing anchor for product URLs */
  globalId?: string;

  /** Product name */
  name: string;

  /** SEO-friendly product slug */
  slug: string;

  /** Primary price displayed in listings */
  price: number;

  /** Net price of the cheapest-selling variant (Saleor-tax-derived) */
  netPrice?: number;

  /** Gross (tax-included) price — the one shown when displayGrossPrices is ON */
  grossPrice?: number;

  /** Saleor "Show gross prices in storefront" toggle (channel tax config) */
  displayGrossPrices?: boolean;

  /** Saleor tax config for this product */
  tax?: {
    rate?: number | null;
    taxClass?: string | null;
    chargeTaxes?: boolean;
    displayGrossPrices?: boolean;
    pricesEnteredWithTax?: boolean;
  };

  /** Original price before discount */
  originalPrice?: number;

  /** Compare-at base in gross terms (matching the toggle display mode) */
  originalPriceGross?: number;

  /** Currency from the Saleor channel (propagated through the API) */
  currency?: string | null;

  /** Primary product image URL */
  image?: string;

  /** Average product rating */
  rating?: number | null;

  /** Availability flag */
  isAvailable: boolean;

  /** Total stock count */
  stock?: number;

  /** Pagination cursor (used in cursor-based pagination) */
  cursor?: string;

  /** Indicates newly released products */
  isNew?: boolean;

  /** Full product description */
  description?: string;

  /** SEO-optimized description */
  seoDescription?: string;

  /** Total number of reviews */
  reviewCount?: number;

  /** External system reference ID */
  externalReference?: string;

  /** Product category information */
  category?: {
    name: string;
    slug: string;
  };

  /**
   * Pricing structure returned by GraphQL API.
   * Represents min/max variant prices.
   */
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

  /** Media assets associated with the product */
  media?: {
    url: string;
  }[];

  /** Product variants */
  variants?: Variant[];

  /** Animated badge from Strapi (optional, shown on product card) */
  animatedBadge?: {
    titleh1: string;
    titleh2: string;
    titleh3: string;
    lottie_file?: {
      url: string;
    };
  } | null;
}
