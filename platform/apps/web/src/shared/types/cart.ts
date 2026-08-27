
// ============================================================
//  PixelStack Enterprise — Cart & Checkout Type Definitions
//  Matches the new unified local cart backend (EnrichedCartItem).
// ============================================================

export interface CartData {
  id: string;
  lines: CartLine[];
  isGuest: boolean;
  userId?: string;

  subtotalPrice: {
    gross: {
      amount: number;
    };
  };

  shippingPrice: {
    gross: {
      amount: number;
    };
  };

  discount?: {
    amount: number;
  };

  voucherCode?: string;
  isFreeShipping?: boolean;
  isPostPaid?: boolean;
  tax?: number;
  currency?: string | null;
  displayGrossPrices?: boolean;
  subtotalNet?: number;
  grossSubtotal?: number;

  totalPrice: {
    gross: {
      amount: number;
    };
  };

  email?: string;

  shippingAddress?: AddressData;

  deliveryMethod?: {
    id: string;
    name: string;
    price?: {
      amount: number;
    };
    isPostPaid?: boolean;
  };

  availableShippingMethods?: {
    id: string;
    name: string;
    price: {
      amount: number;
    };
  }[];
}

export interface CartLine {
  variantId: string;
  quantity: number;
  addedAt?: string;

  product?: {
    id: string;
    globalId?: string;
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
    /** Saleor tax config resolved for this line */
    tax?: {
      rate?: number | null;
      taxClass?: string | null;
      chargeTaxes?: boolean;
      displayGrossPrices?: boolean;
      pricesEnteredWithTax?: boolean;
    };
  } | null;
}

// Enterprise‑grade normalized address interface (used by CheckoutClient.tsx)
export interface AddressData {
  firstName: string;
  lastName: string;
  streetAddress1: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
}
