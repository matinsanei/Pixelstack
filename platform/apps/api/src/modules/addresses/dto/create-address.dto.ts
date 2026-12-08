import { z } from 'zod';

/**
 * Address creation input.
 *
 * The storefront (dashboard + checkout) uses the Iranian address shape:
 *   firstName, lastName, city, phone, exactAddress, postalCode  (country = IR)
 *
 * `exactAddress` maps to the `addressLine1` column; `firstName` + `lastName`
 * map to the `first_name`/`last_name` columns (and a combined `full_name`).
 * The legacy fields (fullName, province, district, addressLine1, ...) are kept
 * for backward compatibility with existing clients — they are not used by the
 * new UI.
 */
export const CreateAddressSchema = z.object({
  type: z.enum(['billing', 'shipping', 'both']).optional().default('shipping'),
  isDefault: z.boolean().optional().default(false),
  label: z.string().max(100).optional(),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  country: z.string().max(100).optional().default('IR'),
  city: z.string().max(100).optional(),
  exactAddress: z.string().optional(),
  postalCode: z.string().max(20).optional(),
  // ── Backward-compatible legacy fields ────────────────────────────────────
  fullName: z.string().max(200).optional(),
  province: z.string().max(100).optional(),
  district: z.string().max(100).optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  notes: z.string().optional(),
});

export type CreateAddressDto = z.infer<typeof CreateAddressSchema>;
