import { db } from '../../config/drizzle.js';
import { wallets, walletTransactions } from '../../db/schema.js';
import { eq, and, desc, sql } from 'drizzle-orm';
import type { WalletQueryDto } from './dto/wallet-query.dto.js';

export class WalletRepository {
  async findByUserId(userId: string) {
    // Type assertion to assure TypeScript that the result is not undefined if found
    const result = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
    return result[0] ?? null;
  }

  async findById(id: string) {
    // Type assertion to assure TypeScript that the result is not undefined if found
    const result = await db.select().from(wallets).where(eq(wallets.id, id)).limit(1);
    return result[0] ?? null;
  }

  async create(userId: string) {
    const result = await db.insert(wallets).values({ userId }).returning();
    return result[0];
  }

  /**
   * Race-safe wallet creation: INSERT ... ON CONFLICT (user_id) DO NOTHING.
   * Concurrent requests (e.g. GET /api/wallet + GET /api/wallet/transactions)
   * can both observe "no wallet yet" and both INSERT — the loser would hit the
   * unique constraint and 500. With ON CONFLICT the loser gets an empty result
   * and we fall back to SELECTing the row the winner inserted.
   */
  async createIfNotExists(userId: string) {
    const result = await db
      .insert(wallets)
      .values({ userId })
      .onConflictDoNothing({ target: wallets.userId })
      .returning();

    if (result[0]) return result[0];
    return this.findByUserId(userId);
  }

  async update(id: string, data: Partial<typeof wallets.$inferInsert>) {
    const result = await db.update(wallets).set({ ...data, updatedAt: new Date() }).where(eq(wallets.id, id)).returning();
    return result[0] ?? null;
  }

  async findTransactionById(id: string) {
    // Type assertion to assure TypeScript that the result is not undefined if found
    const result = await db.select().from(walletTransactions).where(eq(walletTransactions.id, id)).limit(1);
    return result[0] ?? null;
  }

  async findTransactionsByWalletId(walletId: string, query: WalletQueryDto) {
    const conditions = [eq(walletTransactions.walletId, walletId)];
    if (query.status) conditions.push(eq(walletTransactions.status, query.status));
    if (query.type) conditions.push(eq(walletTransactions.type, query.type));
    if (query.category) conditions.push(eq(walletTransactions.category, query.category));

    const data = await db.select()
      .from(walletTransactions)
      .where(and(...conditions))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(query.limit)
      .offset(query.offset);

    // Explicitly type the result of the count query and assert its existence
    // Drizzle guarantees at least one row with the 'value' property for count queries
    const countResult = await db.select({ value: sql<number>`count(*)::int` }).from(walletTransactions).where(and(...conditions));
    
    // TypeScript might still complain about 'undefined' if it can't infer the guarantee from sql<number>.
    // Asserting the existence and type of the first element and its 'value' property.
    const total = countResult[0]?.value ?? 0; // Use optional chaining and nullish coalescing for extra safety, though Drizzle usually guarantees it.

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
