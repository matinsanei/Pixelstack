import { z } from 'zod';

const PositiveCurrencyAmount = z
  .number()
  .finite()
  .min(0.01, 'Amount must be at least 0.01')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) <= 1e-9, {
    message: 'Amount cannot have more than 2 decimal places',
  });

export const CreditWalletSchema = z.object({
  amount: PositiveCurrencyAmount,
  description: z.string().optional(),
  referenceId: z.string().optional(),
  idempotencyKey: z.string().min(1).max(255).optional(),
  category: z.enum(['refund', 'reward', 'deposit']).optional().default('deposit'),
});

export const DebitWalletSchema = z.object({
  amount: PositiveCurrencyAmount,
  description: z.string().optional(),
  referenceId: z.string().optional(),
  idempotencyKey: z.string().min(1).max(255).optional(),
  category: z.enum(['purchase', 'withdrawal']).optional().default('purchase'),
});

export const LockBalanceSchema = z.object({
  amount: PositiveCurrencyAmount,
  referenceId: z.string(),
});

export type CreditWalletDto = z.infer<typeof CreditWalletSchema>;
export type DebitWalletDto = z.infer<typeof DebitWalletSchema>;
export type LockBalanceDto = z.infer<typeof LockBalanceSchema>;
