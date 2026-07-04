import { z } from 'zod';

export const CreateTicketSchema = z.object({
  subject: z.string().min(1).max(255),
  description: z.string().min(1),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  category: z.string().max(100).optional(),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

export type CreateTicketDto = z.infer<typeof CreateTicketSchema>;
