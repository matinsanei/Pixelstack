import { z } from 'zod';

export const UpdateOrderSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).optional(),
  paymentStatus: z.enum(['unpaid', 'paid', 'partially_paid', 'refunded']).optional(),
  trackingNumber: z.string().optional(),
  estimatedDelivery: z.string().datetime().optional(),
  notes: z.string().optional(),
  cancelReason: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const UpdateStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
  comment: z.string().optional(),
});

export type UpdateOrderDto = z.infer<typeof UpdateOrderSchema>;
export type UpdateStatusDto = z.infer<typeof UpdateStatusSchema>;
