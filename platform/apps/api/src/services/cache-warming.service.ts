/**
 * Cache Warming Service
 * Purpose: Pre-loading داده‌های پرکاربرد در cache برای بهبود performance
 */

import { multiTierSet } from './multi-tier-cache.service.js';
import { db } from '../config/drizzle.js';
import { getDb } from '../config/database-pool.js';
import { logger } from '../utils/logger.js';
import { sql } from 'drizzle-orm';

/**
 * Cache Warming Strategy
 */
export interface CacheWarmingConfig {
  enabled: boolean;
  schedule: string;      // Cron expression
  batchSize: number;     // تعداد items در هر batch
  priority: 'high' | 'medium' | 'low';
}

/**
 * Warm up user data
 * Pre-load active users data
 */
export async function warmUserCache(limit: number = 1000): Promise<number> {
  logger.info(`🔥 Warming user cache (limit: ${limit})...`);
  
  try {
    const dbRead = getDb('read');
    
    // Get most active users (مثلاً users که اخیراً login کرده‌اند)
    const activeUsers = await dbRead.execute(sql.raw(`
      SELECT id, email, first_name, last_name, role, is_active, metadata
      FROM users
      WHERE is_active = true
        AND last_login > NOW() - INTERVAL '30 days'
      ORDER BY last_login DESC
      LIMIT ${limit}
    `));

    let warmed = 0;
    for (const user of activeUsers.rows) {
      const cacheKey = `user:${user.id}`;
      await multiTierSet(cacheKey, user, {
        l1TTL: 600,   // 10 minutes in L1
        l2TTL: 1800,  // 30 minutes in L2
      });
      warmed++;
    }

    logger.info(`✅ Warmed ${warmed} user caches`);
    return warmed;
  } catch (error) {
    logger.error('❌ Error warming user cache:', error);
    return 0;
  }
}

/**
 * Warm up product data
 * Pre-load popular or featured products
 */
export async function warmProductCache(limit: number = 500): Promise<number> {
  logger.info(`🔥 Warming product cache (limit: ${limit})...`);
  
  try {
    const dbRead = getDb('read');
    
    // این query باید با schema واقعی تطبیق داده شود
    // فرض: جدول products وجود دارد
    /*
    const products = await dbRead.execute(`
      SELECT *
      FROM products
      WHERE is_published = true
      ORDER BY view_count DESC, created_at DESC
      LIMIT $1
    `, [limit]);

    let warmed = 0;
    for (const product of products.rows) {
      const cacheKey = `product:${product.id}`;
      await multiTierSet(cacheKey, product, {
        l1TTL: 300,   // 5 minutes in L1
        l2TTL: 900,   // 15 minutes in L2
      });
      warmed++;
    }

    logger.info(`✅ Warmed ${warmed} product caches`);
    return warmed;
    */
    
    logger.info('⚠️  Product cache warming not implemented yet');
    return 0;
  } catch (error) {
    logger.error('❌ Error warming product cache:', error);
    return 0;
  }
}

/**
 * Warm up category data
 * Pre-load all categories (معمولاً تعداد کمی هستند)
 */
export async function warmCategoryCache(): Promise<number> {
  logger.info('🔥 Warming category cache...');
  
  try {
    const dbRead = getDb('read');
    
    // این query باید با schema واقعی تطبیق داده شود
    /*
    const categories = await dbRead.execute(`
      SELECT *
      FROM categories
      WHERE is_active = true
      ORDER BY sort_order, name
    `);

    let warmed = 0;
    for (const category of categories.rows) {
      const cacheKey = `category:${category.id}`;
      await multiTierSet(cacheKey, category, {
        l1TTL: 1800,   // 30 minutes in L1
        l2TTL: 3600,   // 1 hour in L2
      });
      warmed++;
    }

    // همچنین تمام categories را به صورت یک لیست cache کنید
    await multiTierSet('categories:all', categories.rows, {
      l1TTL: 1800,
      l2TTL: 3600,
    });

    logger.info(`✅ Warmed ${warmed} category caches`);
    return warmed;
    */
    
    logger.info('⚠️  Category cache warming not implemented yet');
    return 0;
  } catch (error) {
    logger.error('❌ Error warming category cache:', error);
    return 0;
  }
}

/**
 * Warm up configuration data
 * Pre-load app configurations, settings, etc.
 */
export async function warmConfigCache(): Promise<number> {
  logger.info('🔥 Warming config cache...');
  
  try {
    // مثال: cache کردن تنظیمات اپلیکیشن
    const configs = {
      appName: 'Ghaem Plastic',
      features: {
        enableCheckout: true,
        enableReviews: true,
        enableWishlist: true,
      },
      limits: {
        maxCartItems: 100,
        maxWishlistItems: 50,
      },
    };

    await multiTierSet('config:app', configs, {
      l1TTL: 3600,   // 1 hour
      l2TTL: 7200,   // 2 hours
    });

    logger.info('✅ Warmed config cache');
    return 1;
  } catch (error) {
    logger.error('❌ Error warming config cache:', error);
    return 0;
  }
}

/**
 * Warm up all caches
 * Run این function در startup یا به صورت scheduled
 */
export async function warmAllCaches(options: {
  users?: boolean;
  products?: boolean;
  categories?: boolean;
  config?: boolean;
} = {}): Promise<void> {
  const {
    users = true,
    products = true,
    categories = true,
    config = true,
  } = options;

  logger.info('🔥🔥🔥 Starting cache warming process...');
  
  const startTime = Date.now();
  let totalWarmed = 0;

  try {
    if (config) {
      totalWarmed += await warmConfigCache();
    }

    if (categories) {
      totalWarmed += await warmCategoryCache();
    }

    if (users) {
      totalWarmed += await warmUserCache(1000);
    }

    if (products) {
      totalWarmed += await warmProductCache(500);
    }

    const duration = Date.now() - startTime;
    logger.info(`✅ Cache warming completed! Warmed ${totalWarmed} items in ${duration}ms`);
  } catch (error) {
    logger.error('❌ Cache warming failed:', error);
    throw error;
  }
}

/**
 * Scheduled cache warming
 * این function را می‌توانید با node-cron یا scheduler اجرا کنید
 */
export async function scheduledCacheWarming(): Promise<void> {
  logger.info('⏰ Scheduled cache warming started');
  
  try {
    await warmAllCaches({
      users: true,
      products: true,
      categories: true,
      config: true,
    });
  } catch (error) {
    logger.error('❌ Scheduled cache warming failed:', error);
  }
}

/**
 * Intelligent cache warming
 * Warm cache based on usage patterns
 */
export async function intelligentCacheWarming(
  analytics: {
    topUsers: string[];
    topProducts: string[];
    topCategories: string[];
  }
): Promise<void> {
  logger.info('🧠 Intelligent cache warming started');
  
  try {
    const dbRead = getDb('read');
    
    // Warm top users
    for (const userId of analytics.topUsers) {
      const user = await dbRead.execute(
        sql.raw(`SELECT * FROM users WHERE id = '${userId}'`)
      );
      
      if (user.rows.length > 0) {
        await multiTierSet(`user:${userId}`, user.rows[0], {
          l1TTL: 900,   // 15 minutes (longer for popular users)
          l2TTL: 3600,  // 1 hour
        });
      }
    }

    // Similar logic برای products و categories...

    logger.info('✅ Intelligent cache warming completed');
  } catch (error) {
    logger.error('❌ Intelligent cache warming failed:', error);
  }
}

export default {
  warmUserCache,
  warmProductCache,
  warmCategoryCache,
  warmConfigCache,
  warmAllCaches,
  scheduledCacheWarming,
  intelligentCacheWarming,
};
