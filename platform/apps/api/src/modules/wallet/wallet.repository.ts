import { db } from '../../config/drizzle.js';
import { wallets, walletTransactions } from '../../db/schema.js';
import { eq, and, desc, sql } from 'drizzle-orm';
import type { WalletQueryDto } from './dto/wallet-query.dto.js';

export class WalletRepository {
  async findByUserId(userId: string) {
    const result = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
    return result[0] ?? null;
  }

  async findById(id: string) {
    const result = await db.select().from(wallets).where(eq(wallets.id, id)).limit(1);
    return result[0] ?? null;
  }

  async create(userId: string) {
    const result = await db.insert(wallets).values({ userId }).returning();
    return result[0];
  }

  async update(id: string, data: Partial<typeof wallets.$inferInsert>) {
    const result = await db.update(wallets).set({ ...data, updatedAt: new Date() }).where(eq(wallets.id, id)).returning();
    return result[0] ?? null;
  }

  async findTransactionById(id: string) {
    const result = await db.select().from(walletTransactions).where(eq(walletTransactions.id, id)).limit(1);
    return result[0] ?? null;
  }

  async findTransactionsByWalletId(walletId: string, query: WalletQueryDto) {
    const conditions = [eq(walletTransactions.walletId, walletId)];
    if (query.status) conditions.push(eq(walletTransactions.status, query.status));
    if (query.type) conditions.push(eq(walletTransactions.type, query.type));
    if (query.category) conditions.push(eq(walletTransactions.category, query.category));

    const data = await db.select().from(walletTransactions)
      .where(and(...conditions))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(query.limit)
      .offset(query.offset);

    const [{ value: total }] = await db.select({ value: sql<number>`count(*)::int` }).from(walletTransactions).where(and(...conditions));

    return { data, total };
  }

  async createTransaction(data: typeof walletTransactions.$inferInsert) {
    const result = await db.insert(walletTransactions).values(data).returning();
    return result[0];
  }

  async updateTransaction(id: string, data: Partial<typeof walletTransactions.$inferInsert>) {
    const result = await db.update(walletTransactions).set(data).where(eq(walletTransactions.id, id)).returning();
    return result[0] ?? null;
  }
}

export const walletRepository = new WalletRepository();
