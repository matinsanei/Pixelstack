import { walletRepository } from './wallet.repository.js';
import { db } from '../../config/drizzle.js';
import { wallets, walletTransactions } from '../../db/schema.js';
import { eq, sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import type { CreditWalletDto, DebitWalletDto, LockBalanceDto } from './dto/wallet-transaction.dto.js';
import type { WalletQueryDto } from './dto/wallet-query.dto.js';

export class WalletService {
  // =============================================
  // Get or Create Wallet (NEVER returns null)
  // =============================================
  async getOrCreateWallet(userId: string) {
    let wallet = await walletRepository.findByUserId(userId);

    if (!wallet) {
      const created = await walletRepository.create(userId);

      if (!created) {
        throw new Error(`Failed to create wallet for user ${userId}`);
      }

      logger.info(`[Wallet] Created wallet for user ${userId}`);
      wallet = created;
    }

    return wallet; // Always non-null
  }

  // =============================================
  async getTransactions(userId: string, query: WalletQueryDto) {
    const wallet = await this.getOrCreateWallet(userId);
    return walletRepository.findTransactionsByWalletId(wallet.id, query);
  }

  // =============================================
  async getTransaction(id: string, userId: string): Promise<any> {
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

  // =============================================
  // CREDIT — WITH FOR UPDATE
  // =============================================
  async credit(userId: string, dto: CreditWalletDto) {
    return db.transaction(async (tx) => {
      // Get wallet inside transaction with FOR UPDATE
      let [current] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);

      if (!current) {
        // Create wallet inside transaction
        const [created] = await tx.insert(wallets).values({ userId, balance: '0', lockedBalance: '0' }).returning();
        if (!created) throw new Error(`Failed to create wallet for user ${userId}`);
        current = created;
        logger.info(`[Wallet] Created wallet for user ${userId}`);
      }

      // Lock the row for atomic read-modify-write
      const lockResult = await tx.execute(sql`SELECT * FROM wallets WHERE id = ${current.id} FOR UPDATE`);
      const walletRow = (lockResult.rows[0] as any) || current;

      const balanceBefore = parseFloat(walletRow.balance ?? '0');
      const newBalance = Math.round((balanceBefore + dto.amount) * 100) / 100;

      const [txRecord] = await tx
        .insert(walletTransactions)
        .values({
          walletId: walletRow.id,
          type: 'credit',
          category: dto.category ?? 'deposit',
          amount: dto.amount.toString(),
          balanceBefore: balanceBefore.toString(),
          balanceAfter: newBalance.toString(),
          status: 'completed',
          description: dto.description ?? null,
          referenceId: dto.referenceId ?? null,
          completedAt: new Date(),
        })
        .returning();

      if (!txRecord) throw new Error('Failed to record credit transaction');

      await tx
        .update(wallets)
        .set({
          balance: newBalance.toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id));

      logger.info(`[Wallet] Credited ${dto.amount} to user ${userId}`);

      return txRecord;
    });
  }

  // =============================================
  // DEBIT — WITH FOR UPDATE + balance check inside lock
  // =============================================
  async debit(userId: string, dto: DebitWalletDto) {
    return db.transaction(async (tx) => {
      let [current] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);

      if (!current) {
        const err: any = new Error('Wallet not found');
        err.statusCode = 404;
        throw err;
      }

      // Lock the row
      const lockRes = await tx.execute(sql`SELECT * FROM wallets WHERE id = ${current.id} FOR UPDATE`);
      const walletRow = (lockRes.rows[0] as any) || current;

      const balanceBefore = parseFloat(walletRow.balance ?? '0');

      if (balanceBefore < dto.amount) {
        const err: any = new Error('Insufficient balance');
        err.statusCode = 400;
        throw err;
      }

      const newBalance = balanceBefore - dto.amount;

      const [txRecord] = await tx
        .insert(walletTransactions)
        .values({
          walletId: walletRow.id,
          type: 'debit',
          category: dto.category ?? 'purchase',
          amount: dto.amount.toString(),
          balanceBefore: balanceBefore.toString(),
          balanceAfter: newBalance.toString(),
          status: 'completed',
          description: dto.description ?? null,
          referenceId: dto.referenceId ?? null,
          completedAt: new Date(),
        })
        .returning();

      if (!txRecord) throw new Error('Failed to record debit transaction');

      await tx
        .update(wallets)
        .set({
          balance: newBalance.toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id));

      logger.info(`[Wallet] Debited ${dto.amount} from user ${userId}`);

      return txRecord;
    });
  }

  // =============================================
  // LOCK BALANCE — WITH FOR UPDATE
  // =============================================
  async lockBalance(userId: string, dto: LockBalanceDto) {
    return db.transaction(async (tx) => {
      let [current] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);

      if (!current) {
        const err: any = new Error('Wallet not found');
        err.statusCode = 404;
        throw err;
      }

      // Lock the row
      const lockRes = await tx.execute(sql`SELECT * FROM wallets WHERE id = ${current.id} FOR UPDATE`);
      const walletRow = (lockRes.rows[0] as any) || current;

      const balance = parseFloat(walletRow.balance ?? '0');
      const lockedBalance = parseFloat(walletRow.lockedBalance ?? '0');
      const available = balance - lockedBalance;

      if (available < dto.amount) {
        const err: any = new Error('Insufficient available balance');
        err.statusCode = 400;
        throw err;
      }

      const [updated] = await tx
        .update(wallets)
        .set({
          lockedBalance: (lockedBalance + dto.amount).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id))
        .returning();

      if (!updated) throw new Error('Failed to lock balance');

      return updated;
    });
  }

  // =============================================
  // UNLOCK BALANCE — WITH FOR UPDATE
  // =============================================
  async unlockBalance(userId: string, dto: LockBalanceDto) {
    return db.transaction(async (tx) => {
      let [current] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);

      if (!current) {
        const err: any = new Error('Wallet not found');
        err.statusCode = 404;
        throw err;
      }

      // Lock the row
      const lockRes = await tx.execute(sql`SELECT * FROM wallets WHERE id = ${current.id} FOR UPDATE`);
      const walletRow = (lockRes.rows[0] as any) || current;

      const lockedBalance = parseFloat(walletRow.lockedBalance ?? '0');
      const toUnlock = Math.min(lockedBalance, dto.amount);

      const [updated] = await tx
        .update(wallets)
        .set({
          lockedBalance: (lockedBalance - toUnlock).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id))
        .returning();

      if (!updated) throw new Error('Failed to unlock balance');

      return updated;
    });
  }

  // =============================================
  // STATEMENT
  // =============================================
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
