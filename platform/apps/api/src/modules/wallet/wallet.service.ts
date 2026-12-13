import { walletRepository } from './wallet.repository.js';
import { db } from '../../config/drizzle.js';
import { wallets, walletTransactions } from '../../db/schema.js';
import { and, eq, sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import type { CreditWalletDto, DebitWalletDto, LockBalanceDto } from './dto/wallet-transaction.dto.js';
import type { WalletQueryDto } from './dto/wallet-query.dto.js';

export class WalletService {
  // =============================================
  // Get or Create Wallet (NEVER returns null)
  // =============================================
  async getOrCreateWallet(userId: string) {
    // createIfNotExists is atomic (ON CONFLICT DO NOTHING) so parallel
    // first-touch requests can't race into a unique-violation 500.
    const wallet = await walletRepository.createIfNotExists(userId);

    if (!wallet) {
      throw new Error(`Failed to create wallet for user ${userId}`);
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

  private assertPositiveAmount(amount: number): void {
    if (
      !Number.isFinite(amount) ||
      amount < 0.01 ||
      Math.abs(amount - Math.round(amount * 100) / 100) > 1e-9
    ) {
      const err: any = new Error('Amount must be at least 0.01 with at most 2 decimal places');
      err.statusCode = 400;
      throw err;
    }
  }

  private readLockedBalance(walletRow: any): number {
    return parseFloat(walletRow?.locked_balance ?? walletRow?.lockedBalance ?? '0');
  }

  // =============================================
  // CREDIT — WITH FOR UPDATE + IDEMPOTENCY
  // =============================================
  async credit(userId: string, dto: CreditWalletDto) {
    this.assertPositiveAmount(dto.amount);

    return db.transaction(async (tx) => {
      // Ensure wallet exists atomically even under concurrent first-credits
      await tx
        .insert(wallets)
        .values({ userId, balance: '0', lockedBalance: '0' })
        .onConflictDoNothing({ target: wallets.userId });

      // Lock the row for atomic read-modify-write
      const lockResult = await tx.execute(
        sql`SELECT * FROM wallets WHERE user_id = ${userId}::uuid FOR UPDATE`,
      );
      const walletRow = lockResult.rows[0] as any;
      if (!walletRow) {
        throw new Error(`Failed to lock wallet for user ${userId}`);
      }

      if (dto.idempotencyKey) {
        const [existingTx] = await tx
          .select()
          .from(walletTransactions)
          .where(
            and(
              eq(walletTransactions.walletId, walletRow.id),
              eq(walletTransactions.idempotencyKey, dto.idempotencyKey),
            ),
          )
          .limit(1);
        if (existingTx) {
          return existingTx;
        }
      }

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
          idempotencyKey: dto.idempotencyKey ?? null,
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
  // DEBIT — WITH FOR UPDATE + AVAILABLE BALANCE CHECK + IDEMPOTENCY
  // =============================================
  async debit(userId: string, dto: DebitWalletDto) {
    this.assertPositiveAmount(dto.amount);

    return db.transaction(async (tx) => {
      // Lock the row directly so concurrent debits serialize
      const lockRes = await tx.execute(
        sql`SELECT * FROM wallets WHERE user_id = ${userId}::uuid FOR UPDATE`,
      );
      const walletRow = lockRes.rows[0] as any;

      if (!walletRow) {
        const err: any = new Error('Wallet not found');
        err.statusCode = 404;
        throw err;
      }

      if (dto.idempotencyKey) {
        const [existingTx] = await tx
          .select()
          .from(walletTransactions)
          .where(
            and(
              eq(walletTransactions.walletId, walletRow.id),
              eq(walletTransactions.idempotencyKey, dto.idempotencyKey),
            ),
          )
          .limit(1);
        if (existingTx) {
          return existingTx;
        }
      }

      const balanceBefore = parseFloat(walletRow.balance ?? '0');
      const lockedBalance = this.readLockedBalance(walletRow);
      const available = Math.round((balanceBefore - lockedBalance) * 100) / 100;

      if (available < dto.amount) {
        const err: any = new Error('Insufficient balance');
        err.statusCode = 400;
        throw err;
      }

      const newBalance = Math.round((balanceBefore - dto.amount) * 100) / 100;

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
          idempotencyKey: dto.idempotencyKey ?? null,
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
    this.assertPositiveAmount(dto.amount);

    return db.transaction(async (tx) => {
      const lockRes = await tx.execute(
        sql`SELECT * FROM wallets WHERE user_id = ${userId}::uuid FOR UPDATE`,
      );
      const walletRow = lockRes.rows[0] as any;

      if (!walletRow) {
        const err: any = new Error('Wallet not found');
        err.statusCode = 404;
        throw err;
      }

      const balance = parseFloat(walletRow.balance ?? '0');
      const lockedBalance = this.readLockedBalance(walletRow);
      const available = Math.round((balance - lockedBalance) * 100) / 100;

      if (available < dto.amount) {
        const err: any = new Error('Insufficient available balance');
        err.statusCode = 400;
        throw err;
      }

      const newLocked = Math.round((lockedBalance + dto.amount) * 100) / 100;

      const [updated] = await tx
        .update(wallets)
        .set({
          lockedBalance: newLocked.toString(),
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
    this.assertPositiveAmount(dto.amount);

    return db.transaction(async (tx) => {
      const lockRes = await tx.execute(
        sql`SELECT * FROM wallets WHERE user_id = ${userId}::uuid FOR UPDATE`,
      );
      const walletRow = lockRes.rows[0] as any;

      if (!walletRow) {
        const err: any = new Error('Wallet not found');
        err.statusCode = 404;
        throw err;
      }

      const lockedBalance = this.readLockedBalance(walletRow);
      const toUnlock = Math.min(lockedBalance, dto.amount);
      const newLocked = Math.round((lockedBalance - toUnlock) * 100) / 100;

      const [updated] = await tx
        .update(wallets)
        .set({
          lockedBalance: newLocked.toString(),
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
