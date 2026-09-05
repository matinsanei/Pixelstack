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
  /** Net (excl. tax) price of the cheapest-selling variant — from the API */
  netPrice?: number;
  /** Gross (incl. tax) price — shown when displayGrossPrices is ON */
  grossPrice?: number;
  /** Saleor "Show gross prices in storefront" toggle */
  displayGrossPrices?: boolean;
  /** Compare-at base in gross terms (matches the display tax mode) */
  originalPriceGross?: number;
  /** Compare-at base in net terms — API-computed, never scaled on the client */
  originalPriceNet?: number;
  image?: string;
}

/**
 * Generic attribute value (dropdown option, multiselect item, swatch, scalar).
 * Fully dynamic — never keyed by attribute slug/name in the UI.
 */
export interface AttributeValue {
  id: string;
  slug: string;
  name: string;
  /** Swatch hex color / file url when input_type is SWATCH or FILE */
  value?: string | null;
  numeric?: number | null;
  boolean?: boolean | null;
  rich?: string | null;
  /** Absolute URL to the uploaded file (FILE type values, SWATCH images) */
  fileUrl?: string | null;
  /** ISO date / datetime (DATE and DATE-TIME type values) */
  dateTime?: string | null;
}

/**
 * Generic attribute group rendered anywhere attributes are shown.
 * `type` is the raw Saleor input_type (dropdown, multiselect, boolean,
 * numeric, swatch, rich-text, plain-text, file, references, ...).
 */
export interface ProductAttribute {
  id: string;
  slug: string;
  name: string;
  type: string;
  unit?: string | null;
  visible: boolean;
  sortOrder?: number | null;
  /** Present only on variant-level attributes */
  variantSelection?: boolean;
  values: AttributeValue[];
}

/**
 * Full product representation used across product detail pages,
 * search results, and product listings.
 */
export interface Product extends BaseProduct {
  /** Stable Saleor GraphQL Global ID (base64 "Product:<id>") — routing anchor for product URLs */
  globalId?: string;
  rating?: number | null;
  stock?: number;
  isAvailable: boolean;
  /** True when now() >= Saleor's available_for_purchase_at (purchase is allowed) */
  isAvailableForPurchase?: boolean;
  /** ISO timestamp — when the product became/is scheduled to become published */
  publishedAt?: string | null;
  /** ISO timestamp — when the product becomes available for purchase (null = always) */
  availableForPurchaseAt?: string | null;
  /** Saleor "Show in listings" toggle — false = hidden from listings/search, direct URL still works */
  visibleInListings?: boolean;
  /** Saleor "Limit quantity per checkout" — max units of this product per order (null = unlimited) */
  quantityLimitPerCustomer?: number | null;
  cursor?: string;
  description?: string;
  /** Raw EditorJS rich-text JSON from Saleor (preferred over flattened `description`) */
  descriptionRich?: string | object | null;
  seoTitle?: string;
  seoDescription?: string;
  reviewCount?: number;
  externalReference?: string;
  /** Currency from the Saleor channel (propagated through the API) */
  currency?: string | null;

  category?: {
    id?: string;
    name: string;
    slug: string;
    parent?: { id?: string; name: string; slug: string } | null;
    root?: { id?: string; name: string; slug: string } | null;
    path?: { id?: string; name: string; slug: string; level?: number }[];
  };

  pricing?: {
    currency?: string;
    /** Whether the storefront should display gross (tax-incl.) prices */
    displayGrossPrices?: boolean;
    /** Net (excl. tax) price — computed by the API from Saleor tax config */
    net?: { amount: number };
    /** Gross (incl. tax) price — computed by the API from Saleor tax config */
    gross?: { amount: number };
    priceRange?: {
      start?: {
        net?: { amount: number };
        gross?: { amount: number };
      };
      stop?: {
        net?: { amount: number };
        gross?: { amount: number };
      };
    };
  };

  /** Tax info resolved from Saleor's own configuration (never hardcoded) */
  tax?: {
    rate?: number | null;
    taxClass?: string | null;
    country?: string | null;
    chargeTaxes?: boolean;
    displayGrossPrices?: boolean;
    pricesEnteredWithTax?: boolean;
    calculationStrategy?: string | null;
  };

  media?: {
    url: string;
  }[];

  thumbnail?: {
    url: string;
    alt?: string;
  };

  variants?: Variant[];

  /** Product-level attributes (generic — see ProductAttribute) */
  attributes?: ProductAttribute[];
}