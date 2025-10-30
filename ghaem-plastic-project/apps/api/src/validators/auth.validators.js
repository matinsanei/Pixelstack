/**
 * Authentication Validation Schemas
 */

import { z } from 'zod';

// Register schema
export const registerSchema = z.object({
  email: z.string()
    .email('Invalid email format')
    .min(5, 'Email must be at least 5 characters')
    .max(100, 'Email must not exceed 100 characters'),
  
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must not exceed 100 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

// Login schema
export const loginSchema = z.object({
  email: z.string()
    .email('Invalid email format'),
  
  password: z.string()
    .min(1, 'Password is required'),
  
  deviceId: z.string()
    .uuid('Invalid device ID format')
    .optional()
    .default(() => crypto.randomUUID()),
});

// Refresh token schema
export const refreshTokenSchema = z.object({
  refreshToken: z.string()
    .min(1, 'Refresh token is required'),
});

// Email verification schema
export const emailVerificationSchema = z.object({
  token: z.string()
    .min(1, 'Verification token is required'),
});

// Password reset request schema
export const passwordResetRequestSchema = z.object({
  email: z.string()
    .email('Invalid email format'),
});

// Password reset schema
export const passwordResetSchema = z.object({
  token: z.string()
    .min(1, 'Reset token is required'),
  
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must not exceed 100 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

// Phone login schema
export const phoneLoginSchema = z.object({
  phone: z.string()
    .regex(/^09[0-9]{9}$/, 'Invalid Iranian phone number format'),
  
  deviceId: z.string()
    .uuid('Invalid device ID format')
    .optional()
    .default(() => crypto.randomUUID()),
});

// OTP verification schema
export const otpVerificationSchema = z.object({
  phone: z.string()
    .regex(/^09[0-9]{9}$/, 'Invalid Iranian phone number format'),
  
  code: z.string()
    .regex(/^[0-9]{6}$/, 'OTP must be 6 digits'),
  
  deviceId: z.string()
    .uuid('Invalid device ID format')
    .optional(),
});
