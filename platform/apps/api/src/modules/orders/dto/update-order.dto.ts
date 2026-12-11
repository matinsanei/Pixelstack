import { z } from 'zod';

/**
 * Customer-accessible order update schema.
 * Restricted strictly to non-authoritative fields (`notes`, `metadata`).
 * Authoritative fields (`status`, `paymentStatus`, `trackingNumber`, totals)
 * cannot be mutated by customers.
 */
export const UpdateOrderSchema = z.object({
  notes: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
}).strict();

export const UpdateStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
  comment: z.string().optional(),
}).strict();

export type UpdateOrderDto = z.infer<typeof UpdateOrderSchema>;
export type UpdateStatusDto = z.infer<typeof UpdateStatusSchema>;
