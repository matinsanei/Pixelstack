/**
 * Product Metadata Repository
 * جایگزین MongoDB ProductMetadata Model با Drizzle ORM
 * با Read/Write Splitting برای horizontal scaling
 */

import { executeRead, executeWrite } from '../config/database-pool.js';
import { productMetadata } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { queryCache } from '../services/query-cache.service.js';

export class ProductMetadataRepository {
  /**
   * ایجاد یا به‌روزرسانی metadata محصول
   */
  async upsert(saleorId: string, attributes: Record<string, any>) {
    try {
      return await executeWrite(async (db) => {
        // Check if exists
        const existing = await db
          .select()
          .from(productMetadata)
          .where(eq(productMetadata.saleorId, saleorId))
          .limit(1);

        if (existing.length > 0) {
          // Update
          const updated = await db
            .update(productMetadata)
            .set({
              attributes,
              updatedAt: new Date(),
            })
            .where(eq(productMetadata.saleorId, saleorId))
            .returning();

          return updated[0];
        } else {
          // Insert
          const inserted = await db
            .insert(productMetadata)
            .values({
              saleorId,
              attributes,
            })
            .returning();

          return inserted[0];
        }
      });
    } catch (error) {
      logger.error(`Failed to upsert product metadata for ${saleorId}:`, error);
      throw error;
    }
  }

  /**
   * دریافت metadata بر اساس saleorId (READ from replica)
   */
  async findBySaleorId(saleorId: string) {
    try {
      return await executeRead(async (db) => {
        const result = await db
          .select()
          .from(productMetadata)
          .where(eq(productMetadata.saleorId, saleorId))
          .limit(1);

        return result[0] || null;
      });
    } catch (error) {
      logger.error(`Failed to fetch product metadata for ${saleorId}:`, error);
      throw error;
    }
  }

  /**
   * دریافت همه metadata (READ from replica)
   */
  async findAll() {
    try {
      return await executeRead(async (db) => {
        return db.select().from(productMetadata);
      });
    } catch (error) {
      logger.error('Failed to fetch all product metadata:', error);
      throw error;
    }
  }

  /**
   * حذف metadata (WRITE to primary)
   */
  async delete(saleorId: string) {
    try {
      return await executeWrite(async (db) => {
        const deleted = await db
          .delete(productMetadata)
          .where(eq(productMetadata.saleorId, saleorId))
          .returning();

        return deleted[0] || null;
      });
    } catch (error) {
      logger.error(`Failed to delete product metadata for ${saleorId}:`, error);
      throw error;
    }
  }

  /**
   * Bulk upsert برای بهینه‌سازی
   */
  async bulkUpsert(items: Array<{ saleorId: string; attributes: Record<string, any> }>) {
    try {
      const results = [];
      
      // در آینده می‌توان از transaction استفاده کرد
      for (const item of items) {
        const result = await this.upsert(item.saleorId, item.attributes);
        results.push(result);
      }

      return results;
    } catch (error) {
      logger.error('Failed to bulk upsert product metadata:', error);
      throw error;
    }
  }
}

export const productMetadataRepository = new ProductMetadataRepository();
