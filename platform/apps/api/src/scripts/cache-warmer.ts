#!/usr/bin/env node

/**
 * ===============================================
 * Cache Warmer - Proactive Cache Population
 * ===============================================
 * Purpose: Pre-populate cache with frequently accessed data
 * to avoid cache misses during peak traffic
 * 
 * Run: node dist/scripts/cache-warmer.js
 * Schedule: Every 30 minutes via PM2 cron
 * ===============================================
 */

import { cacheService } from '../services/cache.service.js';
import { db } from '../config/drizzle.js';
import { 
  productMetadata, 
  reviews,
  users,
  orders,

} from '../db/schema.js';
import { eq, sql } from 'drizzle-orm';
import { saleorClient } from '../services/http-client.service.js';

// ===============================================
// Cache Warming Strategy
// ===============================================

interface WarmingTask {
  name: string;
  priority: number; // 1 = highest
  ttl: number; // Cache TTL in seconds
  fn: () => Promise<void>;
}

const warmingTasks: WarmingTask[] = [
  // ==========================================
  // Priority 1: Critical Product Metadata
  // ==========================================
  {
    name: 'Popular Products Metadata',
    priority: 1,
    ttl: 600, // 10 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Popular Products Metadata');
        
        const topProducts = await db
          .select()
          .from(productMetadata)
          .limit(50);
        
        for (const product of topProducts) {
          const cacheKey = `product_metadata:${product.saleorId}`;
          await cacheService.set(cacheKey, product, 600);
        }
        
        console.log(`✅ Warmed: ${topProducts.length} product metadata records`);
      } catch (error) {
        console.error('❌ Failed to warm Product Metadata:', error);
      }
    },
  },

  // ==========================================
  // Priority 1: Top Rated Products
  // ==========================================
  {
    name: 'Top Rated Products',
    priority: 1,
    ttl: 900, // 15 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Top Rated Products');
        
        const topRated = await db
          .select({
            productId: reviews.productId,
            averageRating: sql<number>`AVG(${reviews.rating})`,
            reviewCount: sql<number>`COUNT(*)`
          })
          .from(reviews)
          .where(eq(reviews.status, 'approved'))
          .groupBy(reviews.productId)
          .orderBy(sql`AVG(${reviews.rating}) DESC`)
          .limit(20);
        
        await cacheService.set('products:top_rated', topRated, 900);
        console.log(`✅ Warmed: ${topRated.length} top rated products`);
      } catch (error) {
        console.error('❌ Failed to warm Top Rated Products:', error);
      }
    },
  },

  // ==========================================
  // Priority 2: Active Users Stats
  // ==========================================
  {
    name: 'Active Users Statistics',
    priority: 2,
    ttl: 600, // 10 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Active Users Stats');
        
        const activeUsers = await db
          .select({
            total: sql<number>`COUNT(*)`,
            verified: sql<number>`SUM(CASE WHEN ${users.isVerified} THEN 1 ELSE 0 END)`,
            active: sql<number>`SUM(CASE WHEN ${users.isActive} THEN 1 ELSE 0 END)`
          })
          .from(users);
        
        await cacheService.set('stats:users', activeUsers[0], 600);
        console.log('✅ Warmed: Active Users Statistics');
      } catch (error) {
        console.error('❌ Failed to warm Users Stats:', error);
      }
    },
  },

  // ==========================================
  // Priority 2: Recent Orders Summary
  // ==========================================
  {
    name: 'Recent Orders Summary',
    priority: 2,
    ttl: 300, // 5 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Recent Orders Summary');
        
        const recentOrders = await db
          .select({
            id: orders.id,
            orderNumber: orders.orderNumber,
            status: orders.status,
            totalAmount: orders.totalAmount,
            createdAt: orders.createdAt
          })
          .from(orders)
          .orderBy(sql`${orders.createdAt} DESC`)
          .limit(20);
        
        await cacheService.set('orders:recent', recentOrders, 300);
        console.log(`✅ Warmed: ${recentOrders.length} recent orders`);
      } catch (error) {
        console.error('❌ Failed to warm Recent Orders:', error);
      }
    },
  },

  // ==========================================
  // Priority 3: CMS homepages (tenant home layout per shop)
  // ==========================================
  {
    name: 'Payload Shop Homepages',
    priority: 3,
    ttl: 600,
    fn: async () => {
      try {
        console.log('🔥 Warming: Payload shop homepages');
        const { listShops } = await import('../config/shops.js');
        const { fetchPageLayout } = await import('../services/layout.service.js');
        const { RequestContextStore } = await import('../core/request-context.js');
        for (const shop of listShops().slice(0, 20)) {
          await RequestContextStore.run(
            { shopId: shop.id, channelSlug: shop.channelSlug, locale: 'en' },
            () => fetchPageLayout('home'),
          ).catch(() => {});
        }
        console.log('✅ Warmed: Payload shop homepages');
      } catch (error) {
        console.error('❌ Failed to warm CMS homepages:', error);
      }
    },
  },

  // ==========================================
  // Priority 3: Saleor Collections
  // ==========================================
  {
    name: 'Saleor Collections',
    priority: 3,
    ttl: 600,
    fn: async () => {
      try {
        console.log('🔥 Warming: Saleor Collections');
        
        const query = `
          query {
            collections(first: 10) {
              edges {
                node {
                  id
                  name
                  slug
                }
              }
            }
          }
        `;
        
        const response = await saleorClient.post('', { query }) as any;
        await cacheService.set('saleor:collections', response.data, 600);
        
        console.log('✅ Warmed: Saleor Collections');
      } catch (error) {
        console.error('❌ Failed to warm Saleor Collections:', error);
      }
    },
  },

  // ==========================================
  // Priority 3: Product Reviews Summary
  // ==========================================
  {
    name: 'Product Reviews Summary',
    priority: 3,
    ttl: 900,
    fn: async () => {
      try {
        console.log('🔥 Warming: Product Reviews Summary');
        
        // Get all unique product IDs from reviews
        const productIds = await db
          .select({ productId: reviews.productId })
          .from(reviews)
          .groupBy(reviews.productId);
        
        for (const { productId } of productIds.slice(0, 30)) { // Limit to 30 products
          const summary = await db
            .select({
              averageRating: sql<number>`AVG(${reviews.rating})`,
              totalReviews: sql<number>`COUNT(*)`,
              fiveStar: sql<number>`SUM(CASE WHEN ${reviews.rating} = 5 THEN 1 ELSE 0 END)`,
              fourStar: sql<number>`SUM(CASE WHEN ${reviews.rating} = 4 THEN 1 ELSE 0 END)`,
              threeStar: sql<number>`SUM(CASE WHEN ${reviews.rating} = 3 THEN 1 ELSE 0 END)`,
              twoStar: sql<number>`SUM(CASE WHEN ${reviews.rating} = 2 THEN 1 ELSE 0 END)`,
              oneStar: sql<number>`SUM(CASE WHEN ${reviews.rating} = 1 THEN 1 ELSE 0 END)`
            })
            .from(reviews)
            .where(eq(reviews.productId, productId));
          
          await cacheService.set(`product:${productId}:reviews_summary`, summary[0], 900);
        }
        
        console.log(`✅ Warmed: Reviews summary for ${Math.min(30, productIds.length)} products`);
      } catch (error) {
        console.error('❌ Failed to warm Reviews Summary:', error);
      }
    },
  },

  // ==========================================
  // Priority 4: Order Status Distribution
  // ==========================================
  {
    name: 'Order Status Distribution',
    priority: 4,
    ttl: 1800, // 30 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Order Status Distribution');
        
        const statusDistribution = await db
          .select({
            status: orders.status,
            count: sql<number>`COUNT(*)`
          })
          .from(orders)
          .groupBy(orders.status);
        
        await cacheService.set('stats:orders:by_status', statusDistribution, 1800);
        console.log(`✅ Warmed: Order status distribution for ${statusDistribution.length} statuses`);
      } catch (error) {
        console.error('❌ Failed to warm Order Status Distribution:', error);
      }
    },
  },

  // ==========================================
  // Priority 4: Open Tickets Count
  // ==========================================
  {
    name: 'Open Tickets Statistics',
    priority: 4,
    ttl: 600,
    fn: async () => {
      try {
        console.log('🔥 Warming: Open Tickets Stats');
        
        // Note: You need to import tickets table if needed
        // This task is commented because tickets table exists but we need to import it
        
        console.log('⚠️ Tickets table available but not imported in this version');
        
        // Example of how it would work:
        // const openTickets = await db
        //   .select({ count: sql<number>`COUNT(*)` })
        //   .from(tickets)
        //   .where(eq(tickets.status, 'open'));
        // await cacheService.set('stats:tickets:open', openTickets[0], 600);
        
      } catch (error) {
        console.error('❌ Failed to warm Tickets Stats:', error);
      }
    },
  },
];

// ===============================================
// Warming Execution
// ===============================================

async function warmCache() {
  console.log('\n🚀 ========================================');
  console.log('🔥 Cache Warming Started');
  console.log(`📅 ${new Date().toISOString()}`);
  console.log('========================================\n');

  const startTime = Date.now();
  let successCount = 0;
  let errorCount = 0;

  // Sort by priority
  const sortedTasks = warmingTasks.sort((a, b) => a.priority - b.priority);

  // Execute tasks sequentially (to avoid overwhelming DB)
  for (const task of sortedTasks) {
    try {
      console.log(`\n[Priority ${task.priority}] Starting: ${task.name}`);
      await task.fn();
      successCount++;
    } catch (error) {
      console.error(`❌ Task failed: ${task.name}`, error);
      errorCount++;
    }
  }

  const duration = Date.now() - startTime;

  console.log('\n========================================');
  console.log('✅ Cache Warming Completed');
  console.log(`📊 Success: ${successCount}/${sortedTasks.length}`);
  console.log(`❌ Errors: ${errorCount}`);
  console.log(`⏱️  Duration: ${duration}ms`);
  console.log('========================================\n');

  // Get cache stats
  const stats = cacheService.getStats();
  console.log('📈 Cache Stats:', JSON.stringify(stats, null, 2));
}

// ===============================================
// Smart Cache Warming (based on time)
// ===============================================

async function smartWarmCache() {
  const hour = new Date().getHours();

  // Peak hours: 9 AM - 6 PM (warm more aggressively)
  if (hour >= 9 && hour <= 18) {
    console.log('⏰ Peak hours detected - aggressive warming');
    await warmCache();
  } 
  // Off-peak hours: warm only critical data
  else if (hour >= 1 && hour <= 5) {
    console.log('🌙 Off-peak hours - minimal warming');
    
    // Only warm priority 1 tasks
    const criticalTasks = warmingTasks.filter(t => t.priority === 1);
    for (const task of criticalTasks) {
      try {
        await task.fn();
      } catch (error) {
        console.error(`Failed: ${task.name}`, error);
      }
    }
  }
  // Normal hours: standard warming
  else {
    console.log('⏰ Normal hours - standard warming');
    await warmCache();
  }
}

// ===============================================
// Main Execution
// ===============================================

(async () => {
  try {
    await smartWarmCache();
    process.exit(0);
  } catch (error) {
    console.error('💥 Cache warming failed:', error);
    process.exit(1);
  }
})();