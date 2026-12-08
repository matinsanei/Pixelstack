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
import {
  ARTEMIS_PLUGINS_MIGRATION,
  ARTEMIS_PLUGIN_INSTANCES_MIGRATION,
  ARTEMIS_AI_SESSIONS_MIGRATION,
  ARTEMIS_PROVIDER_KEYS_MIGRATION,
  ARTEMIS_MCP_TOKENS_MIGRATION,
  ARTEMIS_MULTITENANT_MIGRATION,
  ARTEMIS_BASEURL_MIGRATION,
  ARTEMIS_OFFERED_MODELS_MIGRATION,
  ARTEMIS_USER_MODELS_MIGRATION,
} from '../db/schema/artemis-marketplace.schema.js';
import { FEED_CMS_MIGRATION } from '../db/schema/feed-cms.schema.js';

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
    const rows = Array.isArray(result) ? result : (result?.rows ?? []);
    return (rows as any[])?.[0]?.exists || false;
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
    const pluginsExists = await tableExists('artemis_plugins');
    const instancesExists = await tableExists('artemis_plugin_instances');
    const sessionsExists = await tableExists('artemis_ai_sessions');
    const providerKeysExists = await tableExists('artemis_provider_keys');
    const mcpTokensExists = await tableExists('artemis_mcp_tokens');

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

    // Create artemis_plugins table (marketplace registry — survives restarts)
    if (!pluginsExists) {
      logger.info('Creating artemis_plugins table...');
      try {
        await (db as any).$client.unsafe(ARTEMIS_PLUGINS_MIGRATION);
        result.tablesCreated.push('artemis_plugins');
        logger.info('✅ artemis_plugins table created');
      } catch (error: any) {
        const errorMsg = `Failed to create artemis_plugins: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    // Create artemis_plugin_instances table (installations — survives restarts)
    if (!instancesExists) {
      logger.info('Creating artemis_plugin_instances table...');
      try {
        await (db as any).$client.unsafe(ARTEMIS_PLUGIN_INSTANCES_MIGRATION);
        result.tablesCreated.push('artemis_plugin_instances');
        logger.info('✅ artemis_plugin_instances table created');
      } catch (error: any) {
        const errorMsg = `Failed to create artemis_plugin_instances: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    // Create artemis_ai_sessions table (session index — survives restarts)
    if (!sessionsExists) {
      logger.info('Creating artemis_ai_sessions table...');
      try {
        await (db as any).$client.unsafe(ARTEMIS_AI_SESSIONS_MIGRATION);
        result.tablesCreated.push('artemis_ai_sessions');
        logger.info('✅ artemis_ai_sessions table created');
      } catch (error: any) {
        const errorMsg = `Failed to create artemis_ai_sessions: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    // Create artemis_provider_keys table (encrypted BYOK vault)
    if (!providerKeysExists) {
      logger.info('Creating artemis_provider_keys table...');
      try {
        await (db as any).$client.unsafe(ARTEMIS_PROVIDER_KEYS_MIGRATION);
        result.tablesCreated.push('artemis_provider_keys');
        logger.info('✅ artemis_provider_keys table created');
      } catch (error: any) {
        const errorMsg = `Failed to create artemis_provider_keys: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    // Create artemis_mcp_tokens table (scoped MCP bearer tokens)
    if (!mcpTokensExists) {
      logger.info('Creating artemis_mcp_tokens table...');
      try {
        await (db as any).$client.unsafe(ARTEMIS_MCP_TOKENS_MIGRATION);
        result.tablesCreated.push('artemis_mcp_tokens');
        logger.info('✅ artemis_mcp_tokens table created');
      } catch (error: any) {
        const errorMsg = `Failed to create artemis_mcp_tokens: ${error.message}`;
        logger.error({ error }, errorMsg);
        result.errors.push(errorMsg);
      }
    }

    // Multitenancy v1 — ALWAYS applied (idempotent ADD COLUMN IF NOT EXISTS
    // + CREATE TABLE IF NOT EXISTS). Per-table guards above skip existing
    // tables, so ALTERs must live here, unconditionally.
    try {
      await (db as any).$client.unsafe(ARTEMIS_MULTITENANT_MIGRATION);
      await (db as any).$client.unsafe(ARTEMIS_BASEURL_MIGRATION);
      await (db as any).$client.unsafe(ARTEMIS_OFFERED_MODELS_MIGRATION);
      await (db as any).$client.unsafe(ARTEMIS_USER_MODELS_MIGRATION);
      logger.info('✅ artemis multitenant columns ensured (owner/grants/chats/base_url/models/user-models)');
    } catch (error: any) {
      const errorMsg = `Failed multitenant migration: ${error.message}`;
      logger.error({ error }, errorMsg);
      result.errors.push(errorMsg);
    }

    // Feed CMS — ALWAYS applied (all statements are IF NOT EXISTS).
    // Mini content layer for feed plugins: flat order, schemas for AI,
    // immutable versions, drafts, templates. Replaces payload-cms reads
    // for the storefront feed.
    try {
      await (db as any).$client.unsafe(FEED_CMS_MIGRATION);
      result.tablesCreated.push('feed_plugins');
      logger.info('✅ feed CMS tables ensured (plugins/versions/drafts/templates)');
    } catch (error: any) {
      const errorMsg = `Failed feed CMS migration: ${error.message}`;
      logger.error({ error }, errorMsg);
      result.errors.push(errorMsg);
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
    const pluginsExists = await tableExists('artemis_plugins');
    const instancesExists = await tableExists('artemis_plugin_instances');
    const sessionsExists = await tableExists('artemis_ai_sessions');
    const providerKeysExists = await tableExists('artemis_provider_keys');
    const mcpTokensExists = await tableExists('artemis_mcp_tokens');

    const isHealthy = vaultExists && historyExists && pluginsExists && instancesExists && sessionsExists && providerKeysExists && mcpTokensExists;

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
