import { z } from 'zod';

export const CreateAddressSchema = z.object({
  type: z.enum(['billing', 'shipping', 'both']).optional().default('shipping'),
  isDefault: z.boolean().optional().default(false),
  label: z.string().max(100).optional(),
  fullName: z.string().max(200).optional(),
  phone: z.string().max(20).optional(),
  country: z.string().max(100).optional(),
  province: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  district: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  notes: z.string().optional(),
});

export type CreateAddressDto = z.infer<typeof CreateAddressSchema>;
