/**
 * Product Validation Schemas
 */

import { z } from 'zod';

// Product filter schema
export const productFilterSchema = z.object({
  categories: z.array(z.string()).optional(),
  brands: z.array(z.string()).optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  inStock: z.boolean().optional(),
  
  // Sorting
  sortBy: z.enum(['price', 'name', 'createdAt', 'popularity', 'rating']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  
  // Pagination
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(100).optional().default(20),
  
  // Search
  search: z.string().max(200).optional(),
});

// Product ID schema
export const productIdSchema = z.object({
  id: z.string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid product ID format'),
});

// Create product schema
export const createProductSchema = z.object({
  name: z.string()
    .min(3, 'Product name must be at least 3 characters')
    .max(200, 'Product name must not exceed 200 characters'),
  
  description: z.string()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description must not exceed 5000 characters'),
  
  price: z.number()
    .min(0, 'Price must be positive'),
  
  category: z.string()
    .min(1, 'Category is required'),
  
  brand: z.string()
    .min(1, 'Brand is required')
    .optional(),
  
  stock: z.number()
    .int('Stock must be an integer')
    .min(0, 'Stock cannot be negative')
    .optional()
    .default(0),
  
  images: z.array(z.string().url('Invalid image URL'))
    .min(1, 'At least one image is required')
    .max(10, 'Maximum 10 images allowed'),
  
  attributes: z.record(z.string(), z.any()).optional(),
  
  tags: z.array(z.string()).optional(),
  
  sku: z.string().optional(),
});

// Update product schema (all fields optional)
export const updateProductSchema = createProductSchema.partial();

// Product review schema
export const productReviewSchema = z.object({
  productId: z.string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid product ID'),
  
  rating: z.number()
    .int('Rating must be an integer')
    .min(1, 'Rating must be at least 1')
    .max(5, 'Rating must not exceed 5'),
  
  comment: z.string()
    .min(10, 'Review must be at least 10 characters')
    .max(1000, 'Review must not exceed 1000 characters')
    .optional(),
  
  title: z.string()
    .min(3, 'Title must be at least 3 characters')
    .max(100, 'Title must not exceed 100 characters')
    .optional(),
});
