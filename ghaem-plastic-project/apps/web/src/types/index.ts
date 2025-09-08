// مسیر: src/types/index.ts
import { z } from 'zod';
import type { ReactNode } from 'react';

// تعریف تایپ‌های ثابت برای نقش‌ها و وضعیت‌ها به عنوان enum در Zod
export const UserRole = z.enum(['user', 'admin']);
export const UserStatus = z.enum(['active', 'inactive', 'locked']);

// --- Zod Schemas ---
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
  username: z.string().optional(),
  avatarUrl: z.string().url(),
  settings: z.object({
    theme: z.enum(['light', 'dark']),
    language: z.enum(['fa', 'en']),
  }),
  authMethods: z.object({
    google: z.object({ googleId: z.string(), email: z.string(), verified: z.boolean() }).optional(),
    email: z.object({ email: z.string(), verified: z.boolean() }).optional(),
    phone: z.object({ number: z.string(), verified: z.boolean() }).optional(),
    password: z.object({ hash: z.string().optional() }).optional(),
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

// --- Inferred TypeScript Types ---
export type User = z.infer<typeof userSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type UserRole = z.infer<typeof UserRole>;
export type UserStatus = z.infer<typeof UserStatus>;

export interface ServerSession {
  user: User;
  accessToken: string;
  isCurrent: boolean;
  authMethod: string;
}

export interface Profile {
  _id: string;
  email: string;
  phone?: string;
  username?: string;
  roles: UserRole[];
  status: UserStatus;
  avatarUrl: string;
  createdAt: string;
  theme: 'light' | 'dark';
  language: 'fa' | 'en';
  updatedAt?: string;
}

export interface DashboardData {
  profile: Profile | null;
  sessions: Session[] | null;
}

export interface ErrorBoundaryProps {
  title: string;
  message: string;
  children?: ReactNode;
}

export interface CartData {
  id: string;
  lines: CartLine[];
  subtotalPrice: { gross: { amount: number } };
  shippingPrice: { gross: { amount: number } };
  discount?: { amount: number };
  totalPrice: { gross: { amount: number } };
  email?: string;
  deliveryMethod?: {
    id: string;
    name?: string;
  };
  availableShippingMethods?: Array<{
    id: string;
    name: string;
    price: { amount: number };
  }>;
}

export interface CartLine {
  id: string;
  quantity: number;
  variant: {
    quantityAvailable: number;
    attributes: { attribute: { name: string }; values: { name: string }[] }[];
    product: {
      name: string;
      thumbnail?: { url: string };
    };
    pricing: {
      price: { gross: { amount: number } };
      priceUndiscounted: { gross: { amount: number } };
    };
  };
}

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

export interface ApiError {
  message: string;
  response?: {
    status?: number;
    data?: {
      message?: string;
    };
  };
}