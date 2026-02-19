import { walletRepository } from './wallet.repository.js';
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
    const balanceBefore = parseFloat(wallet.balance ?? '0');
    const newBalance = balanceBefore + dto.amount;

    const tx = await walletRepository.createTransaction({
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
    });

    await walletRepository.update(wallet.id, { balance: newBalance.toString() });
    logger.info(`[Wallet] Credited ${dto.amount} to user ${userId}`);
    return tx;
  }

  async debit(userId: string, dto: DebitWalletDto) {
    const wallet = await this.getOrCreateWallet(userId);
    const balanceBefore = parseFloat(wallet.balance ?? '0');

    if (balanceBefore < dto.amount) {
      const err: any = new Error('Insufficient balance');
      err.statusCode = 400;
      throw err;
    }

    const newBalance = balanceBefore - dto.amount;

    const tx = await walletRepository.createTransaction({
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
    });

    await walletRepository.update(wallet.id, { balance: newBalance.toString() });
    logger.info(`[Wallet] Debited ${dto.amount} from user ${userId}`);
    return tx;
  }

  async lockBalance(userId: string, dto: LockBalanceDto) {
    const wallet = await this.getOrCreateWallet(userId);
    const balance = parseFloat(wallet.balance ?? '0');
    const locked = parseFloat(wallet.lockedBalance ?? '0');
    const available = balance - locked;

    if (available < dto.amount) {
      const err: any = new Error('Insufficient available balance');
      err.statusCode = 400;
      throw err;
    }

    return walletRepository.update(wallet.id, { lockedBalance: (locked + dto.amount).toString() });
  }

  async unlockBalance(userId: string, dto: LockBalanceDto) {
    const wallet = await this.getOrCreateWallet(userId);
    const locked = parseFloat(wallet.lockedBalance ?? '0');
    const toUnlock = Math.min(locked, dto.amount);
    return walletRepository.update(wallet.id, { lockedBalance: (locked - toUnlock).toString() });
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
