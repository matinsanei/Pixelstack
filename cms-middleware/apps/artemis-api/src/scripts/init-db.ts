/**
 * @fileoverview Database Schema Initialization
 * @module scripts/init-db
 * 
 * Auto-provisions components_vault tables on startup
 * Ensures database schema is ready for component persistence
 */

import { logger } from '../config/logger.js';
import { db } from '../db/connection.js';
import { 
  COMPONENTS_VAULT_MIGRATION, 
  COMPONENTS_VAULT_HISTORY_MIGRATION 
} from '../db/schema/components-vault.schema.js';

export interface InitResult {
  success: boolean;
  tablesCreated: string[];
  errors: string[];
}

/**
 * Check if a table exists in the database
 */
async function tableExists(tableName: string): Promise<boolean> {
  try {
    const query = `
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = $1
      );
    `;
    
    const result = await (db as any).$client.unsafe(query, [tableName]);
    return result?.rows?.[0]?.exists || false;
  } catch (error) {
    logger.debug({ error, tableName }, 'Table existence check failed');
    return false;
  }
}

/**
 * Initialize database schema
 * Creates tables if they don't exist
 */
export async function initializeDatabase(): Promise<InitResult> {
  const result: InitResult = {
    success: false,
    tablesCreated: [],
    errors: []
  };

  try {
    logger.info('Checking database schema...');

    // Check if components_vault exists
    const vaultExists = await tableExists('components_vault');
    const historyExists = await tableExists('components_vault_history');

    if (vaultExists && historyExists) {
      logger.info('✅ Database schema already initialized');
      result.success = true;
      return result;
    }

    // Create components_vault table
    if (!vaultExists) {
      logger.info('Creating components_vault table...');
      try {
        await (db as any).$client.unsafe(COMPONENTS_VAULT_MIGRATION);
        result.tablesCreated.push('components_vault');
        logger.info('✅ components_vault table created');
      } catch (error: any) {
        const errorMsg = `Failed to create components_vault: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    // Create components_vault_history table
    if (!historyExists) {
      logger.info('Creating components_vault_history table...');
      try {
        await (db as any).$client.unsafe(COMPONENTS_VAULT_HISTORY_MIGRATION);
        result.tablesCreated.push('components_vault_history');
        logger.info('✅ components_vault_history table created');
      } catch (error: any) {
        const errorMsg = `Failed to create components_vault_history: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    result.success = result.errors.length === 0;

    if (result.success) {
      logger.info({
        tablesCreated: result.tablesCreated
      }, '✅ Database schema initialized successfully');
    } else {
      logger.error({
        errors: result.errors
      }, '❌ Database schema initialization failed');
    }

    return result;
  } catch (error: any) {
    logger.error({ error }, 'Fatal error during database initialization');
    result.errors.push(error.message);
    return result;
  }
}

/**
 * Graceful initialization with retry logic
 */
export async function initializeDatabaseWithRetry(
  maxRetries: number = 3,
  retryDelay: number = 2000
): Promise<InitResult> {
  let lastError: InitResult | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      logger.info({ attempt, maxRetries }, 'Attempting database initialization...');
      
      const result = await initializeDatabase();
      
      if (result.success) {
        return result;
      }

      lastError = result;

      if (attempt < maxRetries) {
        logger.warn({ 
          attempt, 
          retryDelay,
          errors: result.errors 
        }, 'Retrying database initialization...');
        
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    } catch (error: any) {
      logger.error({ error, attempt }, 'Database initialization attempt failed');
      lastError = {
        success: false,
        tablesCreated: [],
        errors: [error.message]
      };
    }
  }

  logger.error({ 
    maxRetries,
    errors: lastError?.errors 
  }, 'Database initialization failed after all retries');

  return lastError || {
    success: false,
    tablesCreated: [],
    errors: ['Unknown error']
  };
}

/**
 * Verify database health
 */
export async function verifyDatabaseHealth(): Promise<boolean> {
  try {
    // Simple ping query
    await (db as any).$client.unsafe('SELECT 1');
    
    // Check if tables exist
    const vaultExists = await tableExists('components_vault');
    const historyExists = await tableExists('components_vault_history');

    const isHealthy = vaultExists && historyExists;

    if (isHealthy) {
      logger.info('✅ Database health check passed');
    } else {
      logger.warn('⚠️  Database connected but schema incomplete');
    }

    return isHealthy;
  } catch (error) {
    logger.error({ error }, '❌ Database health check failed');
    return false;
  }
}
