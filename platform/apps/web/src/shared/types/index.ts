// File: src/types/index.ts

import { z } from "zod";
import type { ReactNode } from "react";

/**
 * ------------------------------------------------------------
 * PixelStack Platform — Core Type Definitions
 * ------------------------------------------------------------
 * Centralized Zod schemas and TypeScript types used across
 * the application. These schemas provide runtime validation
 * and compile-time type inference for user identity, sessions,
 * cart operations, and API responses.
 * ------------------------------------------------------------
 */

/* ============================================================
   User Role & Status Enumerations
   ============================================================ */

export const UserRole = z.enum(["user", "admin"]);
export const UserStatus = z.enum(["active", "inactive", "locked"]);

/* ============================================================
   Zod Schemas
   ============================================================ */

export const sessionSchema = z.object({
  _id: z.string(),
  deviceId: z.string().optional(),
  ipAddress: z.string(),
  userAgent: z.string(),
  lastUsedAt: z.string().datetime(),
  authMethod: z.string(),
  isCurrent: z.boolean().optional(),
});

export const userSchema = z.object({
  _id: z.string(),
  firstName: z.string().optional(),
  username: z.string().optional(),
  // Platform handle claim state (GET /api/auth/me). Explicit `false` means
  // the session user never chose an ID → UsernameGate routes to claim UI.
  hasUsername: z.boolean().optional(),
  avatarUrl: z.string().url(),

  settings: z.object({
    theme: z.enum(["light", "dark"]),
    language: z.enum(["fa", "en"]),
  }),

  authMethods: z.object({
    google: z
      .object({
        googleId: z.string(),
        email: z.string(),
        verified: z.boolean(),
      })
      .optional(),

    email: z
      .object({
        email: z.string(),
        verified: z.boolean(),
      })
      .optional(),

    phone: z
      .object({
        number: z.string(),
        verified: z.boolean(),
      })
      .optional(),

    password: z
      .object({
        hash: z.string().optional(),
      })
      .optional(),
  }),

  sessions: z.array(sessionSchema),
  roles: z.array(UserRole),
  status: UserStatus,

  external: z.object({
    saleorId: z.string(),
    saleorEmail: z.string().optional(),
  }),

  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/* ============================================================
   Inferred TypeScript Types
   ============================================================ */

export type User = z.infer<typeof userSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type UserRole = z.infer<typeof UserRole>;
export type UserStatus = z.infer<typeof UserStatus>;

/* ============================================================
   Authentication & Session Models
   ============================================================ */

export interface ServerSession {
  user: User;
  accessToken: string;
  isCurrent: boolean;
  authMethod: string;
}

/* ============================================================
   Profile & Dashboard Models
   ============================================================ */

export interface Profile {
  _id: string;
  email: string | null;
  phone?: string | null;
  /** True when the account has a set email (even if not verified). */
  hasEmail?: boolean;
  /** True when the account has a set phone number. */
  hasPhone?: boolean;
  /** True when the account has a password (false for OAuth/passwordless users). */
  hasPassword?: boolean;
  isVerified?: boolean;
  username?: string;
  firstName?: string;
  roles: UserRole[];
  status: UserStatus;
  avatarUrl: string;
  createdAt: string;
  theme: "light" | "dark";
  language: "fa" | "en";
  updatedAt?: string;
}

export interface DashboardData {
  profile: Profile | null;
  sessions: Session[] | null;
}

/* ============================================================
   UI Components
   ============================================================ */

export interface ErrorBoundaryProps {
  title: string;
  message: string;
  children?: ReactNode;
}

/* ============================================================
   Cart Models (Unified Local Cart)
   ============================================================ */

export interface CartData {
  id: string;
  lines: CartLine[];
  isGuest: boolean;
  userId?: string;

  subtotalPrice: {
    gross: { amount: number };
  };

  shippingPrice: {
    gross: { amount: number };
  };

  discount?: {
    amount: number;
  };

  /** Active Saleor voucher/promo code applied to this cart */
  voucherCode?: string;

  /** True when the active voucher grants free shipping (Saleor FREE_SHIPPING type) */
  isFreeShipping?: boolean;

  /** True when delivery is COD - shipping is not prepaid and must not be added to the total */
  isPostPaid?: boolean;

  /** Total tax amount (Saleor-config-driven, computed server-side) */
  tax?: number;

  /** Currency from the Saleor channel (propagated through the API) */
  currency?: string | null;

  /** Saleor "Show gross prices in storefront" toggle (channel tax config) */
  displayGrossPrices?: boolean;

  /** Net (tax-excluded) subtotal — mirrors the API `subtotal` field */
  subtotalNet?: number;

  /** Gross (tax-included) subtotal = subtotalNet + tax */
  grossSubtotal?: number;

  totalPrice: {
    gross: { amount: number };
  };

  email?: string;

  shippingAddress?: {
    firstName: string;
    lastName: string;
    streetAddress1: string;
    city: string;
    postalCode: string;
    country: string;
    phone: string;
  };

  deliveryMethod?: {
    id: string;
    name?: string;
    price?: { amount: number };
    isPostPaid?: boolean;
  };

  availableShippingMethods?: Array<{
    id: string;
    name: string;
    price: { amount: number };
  }>;
}

export interface CartItem {
  variantId: string;
  quantity: number;
  name: string;
  image?: string;
  price: number;
  compareAtPrice?: number;
  slug?: string;
  quantityAvailable?: number;
  attributes?: Array<{ name: string; value: string }>;
}

export interface CartLine {
  variantId: string;
  quantity: number;
  addedAt?: string;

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

/* ============================================================
   Checkout & Payment Models
   ============================================================ */

export interface AddressData {
  firstName: string;
  lastName: string;
  streetAddress1: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface TransactionResponse {
  transactionId: string;
  paymentUrl?: string;
}

/* ============================================================
   API Error Model
   ============================================================ */

export interface ApiError {
  message: string;
  response?: {
    status?: number;
    data?: {
      message?: string;
    };
  };
}
