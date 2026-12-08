export interface IWallet {
  id: string;
  userId: string;
  balance: string;
  lockedBalance: string;
  currency: string;
  isActive: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface IWalletTransaction {
  id: string;
  walletId: string;
  type: 'credit' | 'debit';
  category: 'purchase' | 'refund' | 'reward' | 'withdrawal' | 'deposit';
  amount: string;
  balanceBefore: string;
  balanceAfter: string;
  status: 'pending' | 'completed' | 'failed' | 'reversed';
  description: string | null;
  referenceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date | null;
  completedAt: Date | null;
}
