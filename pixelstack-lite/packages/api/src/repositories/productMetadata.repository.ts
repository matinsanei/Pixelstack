/**
 * Product Metadata Repository
 * Replaces MongoDB ProductMetadata model with Drizzle ORM
 * Uses read/write splitting for horizontal scaling and query caching for performance.
 */

// Assuming these imports are correct based on your project structure
import { executeRead, executeWrite } from '../config/database-pool.js';
import { productMetadata } from '../db/schema.js';
import { eq, InferSelectModel, InferInsertModel } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { queryCache } from '../services/query-cache.service.js'; // Import the queryCache service

// Define types for clarity, assuming schema.ts defines these
type ProductMetadata = InferSelectModel<typeof productMetadata>;
type ProductMetadataInsert = InferInsertModel<typeof productMetadata>;

// Constants for cache namespaces and tags
const PRODUCT_METADATA_NAMESPACE = 'product-metadata';
const PRODUCT_METADATA_TAG = 'product-metadata';

export class ProductMetadataRepository {
  /**
   * Create or update product metadata.
   * Invalidates cache entries related to this saleorId after a successful write.
   */
   async upsert(saleorId: string, attributes: Record<string, any>): Promise<ProductMetadata | null> {
    try {
      // Assume executeWrite is typed to return ProductMetadata | null or throws error
      const result = await executeWrite(async (db): Promise<ProductMetadata | null> => { // Explicitly type the return of the async function inside executeWrite
        const now = new Date();
        const dataToSet: Partial<ProductMetadataInsert> = {
          attributes,
          updatedAt: now,
        };

        // Attempt to update first
        const updated = await db
          .update(productMetadata)
          .set(dataToSet)
          .where(eq(productMetadata.saleorId, saleorId))
          .returning(); // returning() typically returns an array

        if (updated.length > 0) {
          logger.debug(`[ProductMetadataRepository] Updated metadata for saleorId: ${saleorId}`);
          // Ensure the returned item matches ProductMetadata type
          return updated[0] as ProductMetadata; 
        } else {
          // If update didn't affect any rows, insert a new record
          const inserted = await db
            .insert(productMetadata)
            .values({
              saleorId,
              attributes,
              createdAt: now,
              updatedAt: now,
            })
            .returning(); // returning() typically returns an array
          
          if (inserted.length > 0) {
            logger.debug(`[ProductMetadataRepository] Inserted new metadata for saleorId: ${saleorId}`);
            // Ensure the returned item matches ProductMetadata type
            return inserted[0] as ProductMetadata;
          } else {
            // This case is unlikely but handles the possibility of insert returning empty array
            logger.warn(`[ProductMetadataRepository] Insert operation returned no rows for saleorId: ${saleorId}`);
            return null; // Explicitly return null if insert failed to return data
          }
        }
      });

      // Invalidate cache after successful write operation
      if (result) { // Only invalidate if an operation was successful (result is not null)
          await queryCache.invalidate(PRODUCT_METADATA_NAMESPACE, { saleorId });
          // Optionally, invalidate all if an insert happened and you want to ensure consistency
          // await queryCache.invalidate(PRODUCT_METADATA_NAMESPACE); // Use with caution, can be heavy
      } else {
          logger.warn(`[ProductMetadataRepository] Upsert operation resulted in null, cache not invalidated for saleorId: ${saleorId}`);
      }

      return result; // result is now guaranteed to be ProductMetadata | null

    } catch (error) {
      logger.error(`[ProductMetadataRepository] Failed to upsert product metadata for ${saleorId}:`, error);
      // Re-throw the error to be handled by the caller
      throw error;
    }
  }


  /**
   * Fetch metadata by saleorId. Reads from replica and uses query cache.
   * Cache TTL: 15 minutes (900 seconds)
   */
  async findBySaleorId(saleorId: string): Promise<ProductMetadata | null> {
    const cacheKeyParams = { saleorId };
    const cacheOptions = {
      ttl: 900, // 15 minutes
      tags: [PRODUCT_METADATA_TAG],
    };

    try {
      const cachedData = await queryCache.get<ProductMetadata | null>(
        `${PRODUCT_METADATA_NAMESPACE}:findBySaleorId`,
        cacheKeyParams
      );

      if (cachedData !== null) {
        logger.debug(`[QueryCache] HIT: ${PRODUCT_METADATA_NAMESPACE}:findBySaleorId with params ${JSON.stringify(cacheKeyParams)}`);
        return cachedData;
      }

      logger.debug(`[QueryCache] MISS: ${PRODUCT_METADATA_NAMESPACE}:findBySaleorId with params ${JSON.stringify(cacheKeyParams)}`);
      
      const result = await executeRead(async (db) => {
        const rows = await db
          .select()
          .from(productMetadata)
          .where(eq(productMetadata.saleorId, saleorId))
          .limit(1);
        return rows[0] || null;
      });

      // Cache the result if found
      if (result) {
        await queryCache.set(
          `${PRODUCT_METADATA_NAMESPACE}:findBySaleorId`,
          cacheKeyParams,
          result,
          cacheOptions
        );
      }

      return result;

    } catch (error) {
      logger.error(`[ProductMetadataRepository] Failed to fetch product metadata for ${saleorId}:`, error);
      throw error;
    }
  }

  /**
   * Fetch all metadata. Reads from replica and uses query cache.
   * Cache TTL: 5 minutes (300 seconds)
   */
  async findAll(): Promise<ProductMetadata[]> {
    const cacheKeyParams = {}; // No specific params for findAll, so use an empty object
    const cacheOptions = {
      ttl: 300, // 5 minutes
      tags: [PRODUCT_METADATA_TAG],
    };

    try {
      const cachedData = await queryCache.get<ProductMetadata[]>(
        `${PRODUCT_METADATA_NAMESPACE}:findAll`,
        cacheKeyParams
      );

      if (cachedData !== null) {
        logger.debug(`[QueryCache] HIT: ${PRODUCT_METADATA_NAMESPACE}:findAll`);
        return cachedData;
      }

      logger.debug(`[QueryCache] MISS: ${PRODUCT_METADATA_NAMESPACE}:findAll`);

      const results = await executeRead(async (db) => {
        return db.select().from(productMetadata);
      });

      // Cache the result
      await queryCache.set(
        `${PRODUCT_METADATA_NAMESPACE}:findAll`,
        cacheKeyParams,
        results,
        cacheOptions
      );

      return results;

    } catch (error) {
      logger.error('[ProductMetadataRepository] Failed to fetch all product metadata:', error);
      throw error;
    }
  }

  /**
   * Delete metadata by saleorId. Writes to primary and invalidates related cache entries.
   */
  async delete(saleorId: string): Promise<ProductMetadata | null> {
    try {
      const deletedResult = await executeWrite(async (db) => {
        const deleted = await db
          .delete(productMetadata)
          .where(eq(productMetadata.saleorId, saleorId))
          .returning();
        
        return deleted[0] || null;
      });

      // Invalidate cache after successful deletion
      if (deletedResult) {
        logger.debug(`[ProductMetadataRepository] Deleted metadata for saleorId: ${saleorId}`);
        await queryCache.invalidate(PRODUCT_METADATA_NAMESPACE, { saleorId });
        // Optionally, invalidate all if deletion could affect 'findAll' significantly
        // await queryCache.invalidate(PRODUCT_METADATA_NAMESPACE);
      }

      return deletedResult;

    } catch (error) {
      logger.error(`[ProductMetadataRepository] Failed to delete product metadata for ${saleorId}:`, error);
      throw error;
    }
  }

  /**
   * Bulk upsert for optimization.
   * This method currently iterates and calls `upsert` for each item, which may not be the most performant for very large lists.
   * Consider using Drizzle's bulk operations or transactions if performance becomes an issue.
   * Invalidates cache entries for each upserted item.
   */
async bulkUpsert(
  items: Array<{ saleorId: string; attributes: Record<string, any> }>
): Promise<Array<ProductMetadata | null>> {
  const results: Array<ProductMetadata | null> = [];

  try {
    const promises = items.map(async (item) => {
      const result = await this.upsert(item.saleorId, item.attributes);
      return result ?? null; // Ensure no undefined
    });

    const settledResults = await Promise.allSettled(promises);

    settledResults.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        results.push(result.value ?? null); // prevent undefined insertion
      } else {
        const failedItem = items[index];
        const sid = failedItem?.saleorId ?? 'UNKNOWN';

        logger.error(
          `[ProductMetadataRepository] Failed to bulk upsert item ${index} (saleorId: ${sid}):`,
          result.reason
        );

        results.push(null);
      }
    });

    return results;

  } catch (error) {
    logger.error('[ProductMetadataRepository] Error during bulk upsert process:', error);
    throw error;
  }
}

}

export const productMetadataRepository = new ProductMetadataRepository();
