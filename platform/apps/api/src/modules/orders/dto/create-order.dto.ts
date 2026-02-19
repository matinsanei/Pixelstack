import { z } from 'zod';

export const OrderItemSchema = z.object({
  productId: z.string().optional(),
  variantId: z.string().optional(),
  productName: z.string().optional(),
  variantName: z.string().optional(),
  sku: z.string().optional(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  taxRate: z.number().nonnegative().optional().default(0),
  discountAmount: z.number().nonnegative().optional().default(0),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

export const CreateOrderSchema = z.object({
  shippingAddressId: z.string().uuid().optional(),
  billingAddressId: z.string().uuid().optional(),
  saleorOrderId: z.string().optional(),
  currency: z.string().length(3).optional().default('IRR'),
  notes: z.string().optional(),
  shippingCost: z.number().nonnegative().optional().default(0),
  discountAmount: z.number().nonnegative().optional().default(0),
  items: z.array(OrderItemSchema).min(1),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

export type CreateOrderDto = z.infer<typeof CreateOrderSchema>;
export type OrderItemDto = z.infer<typeof OrderItemSchema>;
