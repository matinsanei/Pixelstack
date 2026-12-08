/**
 * @fileoverview Database Connection - Simplified
 * @module db/connection
 * 
 * PostgreSQL connection with graceful degradation in development.
 */

import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema.js';
import { logger } from '../config/logger.js';

type DrizzleInstance = ReturnType<typeof drizzle>;

let postgresClient: postgres.Sql | null = null;
let dbInstance: DrizzleInstance | null = null;
let isConnected = false;

const isDev = process.env.NODE_ENV === 'development' || process.env.DEV_MODE === 'true';

/**
 * Initialize PostgreSQL connection
 */
function initPostgres(): postgres.Sql {
  const connectionString = process.env.DATABASE_URL || 'postgresql://artemis_user:artemis_password@localhost:5432/artemis';
  
  return postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: isDev ? 2 : 10, // Fast fail in dev
    onnotice: () => {}, // Suppress notices
  });
}

/**
 * Test database connection
 */
export async function testConnection(): Promise<boolean> {
  if (isConnected && dbInstance) {
    return true;
  }

  try {
    if (!postgresClient) {
      postgresClient = initPostgres();
    }

    // Quick health check
    await postgresClient`SELECT 1 as test`;
    
    if (!dbInstance) {
      dbInstance = drizzle(postgresClient, { schema });
    }

    isConnected = true;
    logger.info('✅ PostgreSQL connected');
    return true;
  } catch (error) {
    isConnected = false;
    
    if (isDev) {
      logger.warn('⚠️  PostgreSQL unavailable (dev mode - continuing without database)');
    } else {
      logger.error({ error }, '❌ PostgreSQL connection failed');
    }
    
    return false;
  }
}

/**
 * Get database instance (may be null in dev mode)
 */
export const db = new Proxy({} as DrizzleInstance, {
  get(_target, prop) {
    if (!dbInstance) {
      if (isDev) {
        logger.debug(`Database not available - operation skipped: ${String(prop)}`);
        // Return chainable mock functions for dev mode
        const mockChain: any = () => mockChain;
        mockChain.values = () => mockChain;
        mockChain.execute = () => Promise.resolve({ rows: [] });
        mockChain.then = (resolve: any) => Promise.resolve({ rows: [] }).then(resolve);
        mockChain.catch = () => mockChain;
        return mockChain;
      }
      throw new Error('Database not connected');
    }
    return (dbInstance as any)[prop];
  }
});

/**
 * Get connection status
 */
export function getConnectionInfo() {
  return {
    connected: isConnected,
    mode: isConnected ? 'postgresql' : 'unavailable',
    devMode: isDev,
  };
}

/**
 * Get database mode
 */
export function getDatabaseMode(): 'postgresql' | 'unavailable' {
  return isConnected ? 'postgresql' : 'unavailable';
}

/** True when real PostgreSQL is connected (multitenancy guards use this). */
export function isDbReady(): boolean {
  return isConnected === true;
}

/**
 * Close database connection
 */
export async function closeConnection(): Promise<void> {
  if (postgresClient) {
    try {
      await postgresClient.end();
      logger.info('PostgreSQL connection closed gracefully');
    } catch (error) {
      logger.warn({ error }, 'Error closing PostgreSQL connection');
    } finally {
      postgresClient = null;
      dbInstance = null;
      isConnected = false;
    }
  }
}
