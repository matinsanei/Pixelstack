/**
 * Query Optimization Utilities
 * Purpose: کمک به نوشتن efficient queries و جلوگیری از N+1 problems
 */
/*
import { drizzle } from 'drizzle-orm/node-postgres';
*/
import { db, } from '../config/drizzle.js'; // Assuming 'db' is your primary drizzle instance and has a type DrizzleDBSchema
import { 
  executeRead, // Import function for executing read queries with retry logic
  executeWrite, // Import function for executing write queries with retry logic
  executeTransaction // Import function for executing transactions
} from '../config/database-pool.js'; // Correct import path
import { eq, inArray, sql, } from 'drizzle-orm'; 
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
      .where(eq(categories.id, product.categoryId)); // Assuming categories.id links to product.categoryId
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
  // Use executeRead for select queries
  const result = await executeRead(async (tx) => // tx is correctly typed by executeRead/executeTransaction
    tx 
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
      .orderBy(desc(products.createdAt)) // Ensure desc is imported
      .limit(100)
  );
  
  return result;
  */
}

/**
 * ✅ Batch Operations
 * به جای loop insert، از bulk insert استفاده کنید
 */
export async function bulkInsertExample(newUsers: any[]) {
  // ✅ GOOD: Bulk insert using executeWrite
  const result = await executeWrite(async (tx) => 
    tx.insert(users).values(newUsers).returning()
  );
  logger.info(`✅ Inserted ${result.length} users in one query`);
  return result;
}

/**
 * ✅ Batch Select با IN clause
 */
export async function getUsersByIds(userIds: string[]) {
  // ✅ Use executeRead for selecting data
  return await executeRead(async (tx) => 
    tx
      .select()
      .from(users)
      .where(inArray(users.id, userIds))
  );
}

/**
 * ✅ Query با pagination
 */
export async function getPaginatedUsers(page: number = 1, pageSize: number = 20) {
  const offset = (page - 1) * pageSize;
  
  // Use executeRead for select queries, it handles replica selection
  const [data, countResult] = await Promise.all([
    executeRead(async (tx) => 
      tx
        .select()
        .from(users)
        .where(eq(users.isActive, true))
        .orderBy(users.createdAt) // Ensure users.createdAt is a valid column
        .limit(pageSize)
        .offset(offset)
    ),
    
    executeRead(async (tx) => 
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.isActive, true))
    ),
  ]);
  
  // This check is correct TypeScript-wise, ensuring count is accessed safely
          const totalCount = countResult[0]?.count ?? 0;

  return {
    data,
    pagination: {
      page,
      pageSize,
      total: totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
    },
  };
}

/**
 * ✅ Full-text search با index
 */
export async function searchUsers(searchTerm: string) {
  // Use executeRead for select queries
  return await executeRead(async (tx) => 
    tx
      .select()
      .from(users)
      .where(
        // Ensure the to_tsvector and plainto_tsquery functions are correctly used with parameters
        sql`to_tsvector('english', ${users.firstName} || ' ' || ${users.lastName} || ' ' || ${users.email}) @@ plainto_tsquery('english', ${searchTerm})`
      )
      .limit(50)
  );
}

/**
 * ✅ Efficient count query
 */
export async function getActiveUsersCount() {
  // Use executeRead for select queries
  const result = await executeRead(async (tx) => 
    tx
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.isActive, true))
  );
  
  // This check is correct TypeScript-wise, ensuring count is accessed safely
  return result[0]?.count ?? 0;
}

/**
 * ✅ Upsert (Insert or Update)
 */
export async function upsertUser(userData: any) {
  // Use executeWrite for write operations
  const result = await executeWrite(async (tx) => 
    tx
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.email, // Ensure users.email is a unique constraint or primary key
        set: {
          // Use spread operator carefully, ensure it doesn't overwrite critical fields like id if needed
          ...userData, 
          updatedAt: new Date(),
        },
      })
      .returning()
  );
  return result;
}

/**
 * ✅ Transaction Example
 */
export async function createUserWithProfile(userData: any, _profileData: any) {
  // Use executeTransaction to handle transactions
  // schema type is now correctly imported and available
  return await executeTransaction(async (tx) => { // Type inference should handle tx correctly now
    // If one fails, all are rolled back
    const [user] = await tx.insert(users).values(userData).returning();
    
    // Insert profile with userId
    // Make sure 'profiles' table and schema exist and 'userId' is a foreign key
    // const [profile] = await tx.insert(profiles).values({
    //   ...profileData,
    //   userId: user.id, 
    // }).returning();
    
    // Return the created user (and potentially profile)
    return { user }; // Add 'profile' if created
  });
}

/**
 * ✅ Explain Query (برای تحلیل performance)
 */
export async function explainQuery() {
  // Use db (primary instance) for EXPLAIN ANALYZE as it needs to execute the query
  // Note: EXPLAIN ANALYZE executes the query, use with caution on production.
  const result = await db.execute(
    sql`EXPLAIN ANALYZE SELECT * FROM users WHERE is_active = true ORDER BY created_at DESC LIMIT 100`
  );
  
  logger.info('Query Plan:', result); // result should be an array of objects or similar structure
  return result; // Adjust return type based on what db.execute returns for EXPLAIN ANALYZE
}

/**
 * ✅ Monitoring: Slow Query Detection
 */
export async function getSlowQueries() {
  // Use executeRead for selecting from pg_stat_statements
  // Requires pg_stat_statements extension to be enabled in PostgreSQL
  const result = await executeRead(async (tx) => tx.execute(sql`
    SELECT 
      query,
      calls,
      total_exec_time,
      mean_exec_time,
      max_exec_time
    FROM pg_stat_statements
    ORDER BY mean_exec_time DESC
    LIMIT 20
  `));
  
  // Assuming result.rows is the correct way to access rows from the result
  return result.rows; 
}

/**
 * ✅ Database Statistics
 */
export async function getDatabaseStats() {
  // Use executeRead for selecting from pg_stat_user_tables
  const stats = await executeRead(async (tx) => tx.execute(sql`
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
  `));
  
  // Assuming stats.rows is the correct way to access rows from the result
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
  // Ensure getProductsWithCategoriesGood is exported if needed elsewhere
  getProductsWithCategoriesGood, 
};
