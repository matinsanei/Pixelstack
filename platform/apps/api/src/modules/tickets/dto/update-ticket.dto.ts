import { z } from 'zod';

export const UpdateTicketSchema = z.object({
  subject: z.string().min(1).max(255).optional(),
  description: z.string().min(1).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  category: z.string().max(100).optional(),
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  assignedTo: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type UpdateTicketDto = z.infer<typeof UpdateTicketSchema>;
