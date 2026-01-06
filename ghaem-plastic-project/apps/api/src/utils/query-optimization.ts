/**
 * Query Optimization Utilities
 * Purpose: کمک به نوشتن efficient queries و جلوگیری از N+1 problems
 */

import { db } from '../config/drizzle.js';
import { getDb } from '../config/database-pool.js';
import { eq, and, or, inArray, sql } from 'drizzle-orm';
import { users } from '../db/schema.js';
import { logger } from '../utils/logger.js';

/**
 * ❌ BAD: N+1 Query Problem
 * برای 100 محصول، 101 query اجرا می‌شود!
 */
export async function getProductsWithCategoriesBad() {
  // این مثال فرضی است - باید با schema واقعی شما تطبیق داده شود
  /*
  const products = await db.select().from(products);
  
  for (const product of products) {
    const category = await db
      .select()
      .from(categories)
      .where(eq(categories.id, product.categoryId));
    product.category = category;
  }
  
  return products;
  */
}

/**
 * ✅ GOOD: Single Query با JOIN
 * فقط 1 query اجرا می‌شود!
 */
export async function getProductsWithCategoriesGood() {
  // این مثال فرضی است - باید با schema واقعی شما تطبیق داده شود
  /*
  const result = await db
    .select({
      id: products.id,
      name: products.name,
      price: products.price,
      categoryId: products.categoryId,
      categoryName: categories.name,
      categorySlug: categories.slug,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.isPublished, true))
    .orderBy(desc(products.createdAt))
    .limit(100);
  
  return result;
  */
}

/**
 * ✅ Batch Operations
 * به جای loop insert، از bulk insert استفاده کنید
 */
export async function bulkInsertExample(newUsers: any[]) {
  // ❌ BAD: Loop insert
  // for (const user of newUsers) {
  //   await db.insert(users).values(user);
  // }
  
  // ✅ GOOD: Bulk insert
  const result = await db.insert(users).values(newUsers).returning();
  logger.info(`✅ Inserted ${result.length} users in one query`);
  return result;
}

/**
 * ✅ Batch Select با IN clause
 */
export async function getUsersByIds(userIds: string[]) {
  // ✅ استفاده از inArray به جای multiple queries
  return await db
    .select()
    .from(users)
    .where(inArray(users.id, userIds));
}

/**
 * ✅ Query با pagination
 */
export async function getPaginatedUsers(page: number = 1, pageSize: number = 20) {
  const offset = (page - 1) * pageSize;
  
  // استفاده از read replica برای select queries
  const dbRead = getDb('read');
  
  const [data, countResult] = await Promise.all([
    dbRead
      .select()
      .from(users)
      .where(eq(users.isActive, true))
      .orderBy(users.createdAt)
      .limit(pageSize)
      .offset(offset),
    
    dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.isActive, true)),
  ]);
  
  return {
    data,
    pagination: {
      page,
      pageSize,
      total: countResult[0].count,
      totalPages: Math.ceil(countResult[0].count / pageSize),
    },
  };
}

/**
 * ✅ Full-text search با index
 */
export async function searchUsers(searchTerm: string) {
  // استفاده از PostgreSQL full-text search
  const dbRead = getDb('read');
  
  return await dbRead
    .select()
    .from(users)
    .where(
      sql`to_tsvector('english', ${users.firstName} || ' ' || ${users.lastName} || ' ' || ${users.email}) @@ plainto_tsquery('english', ${searchTerm})`
    )
    .limit(50);
}

/**
 * ✅ Efficient count query
 */
export async function getActiveUsersCount() {
  const dbRead = getDb('read');
  
  // استفاده از COUNT(*) بهتر از length array است
  const result = await dbRead
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(eq(users.isActive, true));
  
  return result[0].count;
}

/**
 * ✅ Upsert (Insert or Update)
 */
export async function upsertUser(userData: any) {
  const dbWrite = getDb('write');
  
  return await dbWrite
    .insert(users)
    .values(userData)
    .onConflictDoUpdate({
      target: users.email,
      set: {
        ...userData,
        updatedAt: new Date(),
      },
    })
    .returning();
}

/**
 * ✅ Transaction Example
 */
export async function createUserWithProfile(userData: any, profileData: any) {
  const dbWrite = getDb('write');
  
  // استفاده از transaction برای atomic operations
  return await dbWrite.transaction(async (tx) => {
    // اگر یکی fail شود، همه rollback می‌شوند
    const [user] = await tx.insert(users).values(userData).returning();
    
    // Insert profile با userId
    // const [profile] = await tx.insert(profiles).values({
    //   ...profileData,
    //   userId: user.id,
    // }).returning();
    
    return { user };
  });
}

/**
 * ✅ Explain Query (برای تحلیل performance)
 */
export async function explainQuery() {
  const result = await db.execute(
    sql`EXPLAIN ANALYZE SELECT * FROM users WHERE is_active = true ORDER BY created_at DESC LIMIT 100`
  );
  
  logger.info('Query Plan:', result);
  return result;
}

/**
 * ✅ Monitoring: Slow Query Detection
 */
export async function getSlowQueries() {
  // نیاز به فعال بودن pg_stat_statements extension
  const result = await db.execute(sql`
    SELECT 
      query,
      calls,
      total_exec_time,
      mean_exec_time,
      max_exec_time
    FROM pg_stat_statements
    ORDER BY mean_exec_time DESC
    LIMIT 20
  `);
  
  return result.rows;
}

/**
 * ✅ Database Statistics
 */
export async function getDatabaseStats() {
  const dbRead = getDb('read');
  
  const stats = await dbRead.execute(sql`
    SELECT 
      schemaname,
      tablename,
      n_live_tup as row_count,
      n_tup_ins as inserts,
      n_tup_upd as updates,
      n_tup_del as deletes,
      last_vacuum,
      last_autovacuum,
      last_analyze,
      last_autoanalyze
    FROM pg_stat_user_tables
    ORDER BY n_live_tup DESC
  `);
  
  return stats.rows;
}

export default {
  getPaginatedUsers,
  searchUsers,
  getUsersByIds,
  bulkInsertExample,
  getActiveUsersCount,
  upsertUser,
  createUserWithProfile,
  explainQuery,
  getSlowQueries,
  getDatabaseStats,
};
