import { z } from 'zod';

export const CreditWalletSchema = z.object({
  amount: z.number().finite().positive(),
  description: z.string().optional(),
  referenceId: z.string().optional(),
  idempotencyKey: z.string().min(1).max(255).optional(),
  category: z.enum(['refund', 'reward', 'deposit']).optional().default('deposit'),
});

export const DebitWalletSchema = z.object({
  amount: z.number().finite().positive(),
  description: z.string().optional(),
  referenceId: z.string().optional(),
  idempotencyKey: z.string().min(1).max(255).optional(),
  category: z.enum(['purchase', 'withdrawal']).optional().default('purchase'),
});

export const LockBalanceSchema = z.object({
  amount: z
    .number()
    .finite()
    .positive()
    .refine((val) => Number(val.toFixed(2)) === val, {
      message: 'Amount must have at most 2 decimal places',
    }),
  referenceId: z.string(),
});

export type CreditWalletDto = z.infer<typeof CreditWalletSchema>;
export type DebitWalletDto = z.infer<typeof DebitWalletSchema>;
export type LockBalanceDto = z.infer<typeof LockBalanceSchema>;
