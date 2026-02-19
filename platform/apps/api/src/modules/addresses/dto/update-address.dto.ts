import { z } from 'zod';
import { CreateAddressSchema } from './create-address.dto.js';

export const UpdateAddressSchema = CreateAddressSchema.partial();
export type UpdateAddressDto = z.infer<typeof UpdateAddressSchema>;
