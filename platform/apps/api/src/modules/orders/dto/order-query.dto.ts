import { z } from 'zod';

export const OrderQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
  status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).optional(),
  paymentStatus: z.enum(['unpaid', 'paid', 'partially_paid', 'refunded']).optional(),
});

export type OrderQueryDto = z.infer<typeof OrderQuerySchema>;
