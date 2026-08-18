import type { ProductAttribute } from './product';

export interface Variant {
  id: string;
  name: string;
  sku?: string;
  quantityAvailable: number;
  pricing?: {
    price?: {
      gross?: { amount: number };
      net?: { amount: number };
    };
    priceUndiscounted?: {
      gross?: { amount: number };
      net?: { amount: number };
    };
  };
  media?: { url: string }[];
  /** Variant-level attributes (size, color, pack quantity, ...) — generic */
  attributes?: ProductAttribute[];
  /** Saleor "Limit quantity per checkout" for this variant (null = unlimited) */
  quantityLimitPerCustomer?: number | null;
}