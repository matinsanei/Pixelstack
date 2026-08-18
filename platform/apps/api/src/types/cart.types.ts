// src/types/cart.types.ts

export type CartOwner =
  | { type: 'user'; id: string }
  | { type: 'guest'; id: string };

export interface BaseCartItem {
  variantId: string;
  quantity: number;
  addedAt?: string;
  lineId?: string;
}

export interface EnrichedCartItem extends BaseCartItem {
  product?: {
    id: string;
    name: string;
    slug: string;
    variantName?: string | null;
    image?: string;
    price: number;
    /** Net price of the line (Saleor-tax-derived) — matches `price` */
    netPrice?: number;
    /** Gross (tax-included) price of the line — shown when the toggle is ON */
    grossPrice?: number;
    /** VAT amount (gross − net) for this line */
    taxAmount?: number;
    /** Compare-at (undiscounted base) price — 0 when not discounted */
    originalPrice?: number;
    /** Compare-at base in gross terms (matching tax mode) */
    originalPriceGross?: number;
    currency: string;
    /** Saleor "Limit quantity per checkout" for this variant (null = unlimited) */
    maxQuantityPerCheckout?: number | null;
    /** Saleor tax config resolved for this line (rate %, flags) — never hardcoded */
    tax?: {
      rate: number | null;
      taxClass: string | null;
      chargeTaxes: boolean;
      displayGrossPrices: boolean;
      pricesEnteredWithTax: boolean;
    };
  } | null;
}

export interface SaleorCartLine {
  variant?: {
    id: string;
    product: {
      id: string;
      name: string;
      slug: string;
      thumbnail?: { url: string };
    };
    pricing?: {
      price?: {
        gross?: {
          amount: string;
          currency: string;
        };
      };
    };
  };
  quantity: number;
  id: string;
}

export interface SaleorCart {
  lines?: SaleorCartLine[];
  checkoutId?: string;
}

export interface CheckoutResult {
  checkoutId: string;
  cart: any;
}