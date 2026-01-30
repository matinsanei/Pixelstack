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

import { cacheService } from '../services/cache.service';
import { db } from '../config/drizzle';
import { products, categories, layoutConfigs } from '../db/schema';
import { eq } from 'drizzle-orm';
import { strapiClient, saleorClient } from '../services/http-client.service';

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
  // Priority 1: Critical Pages
  // ==========================================
  {
    name: 'Homepage Layout',
    priority: 1,
    ttl: 600, // 10 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Homepage Layout');
        
        const layout = await db
          .select()
          .from(layoutConfigs)
          .where(eq(layoutConfigs.pageSlug, 'homepage'))
          .limit(1);
        
        if (layout.length > 0) {
          await cacheService.set('layout:final:homepage', layout[0], 600);
          console.log('✅ Warmed: Homepage Layout');
        }
      } catch (error) {
        console.error('❌ Failed to warm Homepage Layout:', error);
      }
    },
  },

  // ==========================================
  // Priority 2: Popular Products
  // ==========================================
  {
    name: 'Top 50 Products',
    priority: 2,
    ttl: 300, // 5 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Top 50 Products');
        
        const topProducts = await db
          .select()
          .from(products)
          .where(eq(products.isPublished, true))
          .limit(50);
        
        for (const product of topProducts) {
          const cacheKey = `product:${product.id}`;
          await cacheService.set(cacheKey, product, 300);
        }
        
        console.log(`✅ Warmed: ${topProducts.length} products`);
      } catch (error) {
        console.error('❌ Failed to warm Top Products:', error);
      }
    },
  },

  // ==========================================
  // Priority 2: Categories
  // ==========================================
  {
    name: 'All Categories',
    priority: 2,
    ttl: 600, // 10 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Categories');
        
        const allCategories = await db.select().from(categories);
        
        // Cache all categories
        await cacheService.set('categories:all', allCategories, 600);
        
        // Cache individual categories
        for (const category of allCategories) {
          await cacheService.set(`category:${category.id}`, category, 600);
        }
        
        console.log(`✅ Warmed: ${allCategories.length} categories`);
      } catch (error) {
        console.error('❌ Failed to warm Categories:', error);
      }
    },
  },

  // ==========================================
  // Priority 3: Strapi Content
  // ==========================================
  {
    name: 'Strapi Featured Content',
    priority: 3,
    ttl: 600,
    fn: async () => {
      try {
        console.log('🔥 Warming: Strapi Featured Content');
        
        const featured = await strapiClient.get('/api/featured-content?populate=*');
        await cacheService.set('strapi:featured', featured, 600);
        
        console.log('✅ Warmed: Strapi Featured Content');
      } catch (error) {
        console.error('❌ Failed to warm Strapi Content:', error);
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
        
        const response = await saleorClient.post('', { query });
        await cacheService.set('saleor:collections', response, 600);
        
        console.log('✅ Warmed: Saleor Collections');
      } catch (error) {
        console.error('❌ Failed to warm Saleor Collections:', error);
      }
    },
  },

  // ==========================================
  // Priority 4: Aggregated Data
  // ==========================================
  {
    name: 'Product Count by Category',
    priority: 4,
    ttl: 900, // 15 minutes
    fn: async () => {
      try {
        console.log('🔥 Warming: Product Counts');
        
        const allCategories = await db.select().from(categories);
        
        for (const category of allCategories) {
          const count = await db
            .select()
            .from(products)
            .where(eq(products.categoryId, category.id));
          
          await cacheService.set(
            `stats:category:${category.id}:products`,
            { count: count.length },
            900
          );
        }
        
        console.log(`✅ Warmed: Product counts for ${allCategories.length} categories`);
      } catch (error) {
        console.error('❌ Failed to warm Product Counts:', error);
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
