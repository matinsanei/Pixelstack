// src/types/cart.ts

// ============================================================
//  PixelStack Enterprise — Cart & Checkout Type Definitions
//  Clean, strict, and production‑grade TypeScript interfaces.
// ============================================================

export interface CartData {
  id: string;
  lines: CartLine[];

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

  totalPrice: {
    gross: {
      amount: number;
    };
  };

  email?: string;

  deliveryMethod?: {
    id: string;
    name: string;
    price: {
      amount: number;
    };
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
  id: string;
  quantity: number;

  variant: {
    quantityAvailable: number;

    attributes: {
      attribute: {
        name: string;
      };
      values: {
        name: string;
      }[];
    }[];

    product: {
      name: string;
      thumbnail?: {
        url: string;
      };
    };

    pricing: {
      price: {
        gross: {
          amount: number;
        };
      };
      priceUndiscounted: {
        gross: {
          amount: number;
        };
      };
    };
  };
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