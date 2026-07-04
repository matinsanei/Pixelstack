import { z } from 'zod';

export const WalletQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
  status: z.enum(['pending', 'completed', 'failed', 'reversed']).optional(),
  type: z.enum(['credit', 'debit']).optional(),
  category: z.enum(['purchase', 'refund', 'reward', 'withdrawal', 'deposit']).optional(),
});

export type WalletQueryDto = z.infer<typeof WalletQuerySchema>;
