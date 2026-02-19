import { walletRepository } from './wallet.repository.js';
import { db } from '../../config/drizzle.js';
import { wallets, walletTransactions } from '../../db/schema.js';
import { eq } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import type { CreditWalletDto, DebitWalletDto, LockBalanceDto } from './dto/wallet-transaction.dto.js';
import type { WalletQueryDto } from './dto/wallet-query.dto.js';

export class WalletService {
  async getOrCreateWallet(userId: string) {
    let wallet = await walletRepository.findByUserId(userId);
    if (!wallet) {
      wallet = await walletRepository.create(userId);
      logger.info(`[Wallet] Created wallet for user ${userId}`);
    }
    return wallet;
  }

  async getTransactions(userId: string, query: WalletQueryDto) {
    const wallet = await this.getOrCreateWallet(userId);
    return walletRepository.findTransactionsByWalletId(wallet.id, query);
  }

  async getTransaction(id: string, userId: string) {
    const wallet = await walletRepository.findByUserId(userId);
    if (!wallet) {
      const err: any = new Error('Wallet not found');
      err.statusCode = 404;
      throw err;
    }
    const tx = await walletRepository.findTransactionById(id);
    if (!tx || tx.walletId !== wallet.id) {
      const err: any = new Error('Transaction not found');
      err.statusCode = 404;
      throw err;
    }
    return tx;
  }

  async credit(userId: string, dto: CreditWalletDto) {
    const wallet = await this.getOrCreateWallet(userId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(wallets).where(eq(wallets.id, wallet.id)).limit(1);
      const balanceBefore = parseFloat(current.balance ?? '0');
      const newBalance = balanceBefore + dto.amount;

      const [txRecord] = await tx.insert(walletTransactions).values({
        walletId: wallet.id,
        type: 'credit',
        category: dto.category ?? 'deposit',
        amount: dto.amount.toString(),
        balanceBefore: balanceBefore.toString(),
        balanceAfter: newBalance.toString(),
        status: 'completed',
        description: dto.description ?? null,
        referenceId: dto.referenceId ?? null,
        completedAt: new Date(),
      }).returning();

      await tx.update(wallets).set({ balance: newBalance.toString(), updatedAt: new Date() }).where(eq(wallets.id, wallet.id));
      logger.info(`[Wallet] Credited ${dto.amount} to user ${userId}`);
      return txRecord;
    });
  }

  async debit(userId: string, dto: DebitWalletDto) {
    const wallet = await this.getOrCreateWallet(userId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(wallets).where(eq(wallets.id, wallet.id)).limit(1);
      const balanceBefore = parseFloat(current.balance ?? '0');

      if (balanceBefore < dto.amount) {
        const err: any = new Error('Insufficient balance');
        err.statusCode = 400;
        throw err;
      }

      const newBalance = balanceBefore - dto.amount;

      const [txRecord] = await tx.insert(walletTransactions).values({
        walletId: wallet.id,
        type: 'debit',
        category: dto.category ?? 'purchase',
        amount: dto.amount.toString(),
        balanceBefore: balanceBefore.toString(),
        balanceAfter: newBalance.toString(),
        status: 'completed',
        description: dto.description ?? null,
        referenceId: dto.referenceId ?? null,
        completedAt: new Date(),
      }).returning();

      await tx.update(wallets).set({ balance: newBalance.toString(), updatedAt: new Date() }).where(eq(wallets.id, wallet.id));
      logger.info(`[Wallet] Debited ${dto.amount} from user ${userId}`);
      return txRecord;
    });
  }

  async lockBalance(userId: string, dto: LockBalanceDto) {
    const wallet = await this.getOrCreateWallet(userId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(wallets).where(eq(wallets.id, wallet.id)).limit(1);
      const balance = parseFloat(current.balance ?? '0');
      const locked = parseFloat(current.lockedBalance ?? '0');
      const available = balance - locked;

      if (available < dto.amount) {
        const err: any = new Error('Insufficient available balance');
        err.statusCode = 400;
        throw err;
      }

      const [updated] = await tx.update(wallets)
        .set({ lockedBalance: (locked + dto.amount).toString(), updatedAt: new Date() })
        .where(eq(wallets.id, wallet.id))
        .returning();
      return updated;
    });
  }

  async unlockBalance(userId: string, dto: LockBalanceDto) {
    const wallet = await this.getOrCreateWallet(userId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(wallets).where(eq(wallets.id, wallet.id)).limit(1);
      const locked = parseFloat(current.lockedBalance ?? '0');
      const toUnlock = Math.min(locked, dto.amount);
      const [updated] = await tx.update(wallets)
        .set({ lockedBalance: (locked - toUnlock).toString(), updatedAt: new Date() })
        .where(eq(wallets.id, wallet.id))
        .returning();
      return updated;
    });
  }

  async getStatement(userId: string, query: WalletQueryDto) {
    const wallet = await this.getOrCreateWallet(userId);
    const { data, total } = await walletRepository.findTransactionsByWalletId(wallet.id, query);
    return {
      wallet,
      transactions: data,
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }
}

export const walletService = new WalletService();
