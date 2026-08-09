import type { ProductAttribute } from './product';

export interface Variant {
  id: string;
  name: string;
  sku?: string;
  quantityAvailable: number;
  pricing?: {
    price?: { gross?: { amount: number } };
    priceUndiscounted?: { gross?: { amount: number } };
  };
  media?: { url: string }[];
  /** Variant-level attributes (size, color, pack quantity, ...) — generic */
  attributes?: ProductAttribute[];
}