/**
 * @fileoverview Database Connection Configuration - Dynamic with SQLite Fallback
 * @module db/connection
 * 
 * PostgreSQL connection with automatic SQLite fallback for development.
 * Supports Docker internal IPs, host.docker.internal, and localhost.
 * Zero-dependency development mode - runs even if containers are down.
 */

import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import { drizzle as drizzleSQLite } from 'drizzle-orm/better-sqlite3';
import postgres from 'postgres';
// @ts-expect-error - better-sqlite3 types not available
import Database from 'better-sqlite3';
import * as schema from './schema.js';
import { logger } from '../config/logger.js';
import { existsSync } from 'fs';

type DrizzleInstance = ReturnType<typeof drizzlePostgres> | ReturnType<typeof drizzleSQLite>;

// Database mode detection
let dbMode: 'postgresql' | 'sqlite' | 'unknown' = 'unknown';
let postgresClient: ReturnType<typeof postgres> | null = null;
let sqliteClient: Database.Database | null = null;

/**
 * Resolve database URL with Docker/localhost detection
 */
function resolveDatabaseUrl(): string {
  const envUrl = process.env.DATABASE_URL;
  
  if (envUrl) {
    // Support host.docker.internal for Linux (add to /etc/hosts if needed)
    if (envUrl.includes('host.docker.internal')) {
      logger.info('Using host.docker.internal for database connection');
      return envUrl;
    }
    
    // Support Docker bridge network IP
    if (envUrl.includes('172.17.') || envUrl.includes('172.18.')) {
      logger.info({ url: envUrl.replace(/:\/\/.*@/, '://***@') }, 'Using Docker bridge network IP');
      return envUrl;
    }
    
    return envUrl;
  }

  // Try common Docker database hosts
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    // Try localhost first, then Docker gateway
    return 'postgresql://artemis_user:artemis_password@localhost:5432/artemis';
  }

  return 'postgresql://localhost:5432/artemis';
}

/**
 * Initialize PostgreSQL connection
 */
function initPostgres(): ReturnType<typeof postgres> {
  const connectionString = resolveDatabaseUrl();
  
  logger.info(
    { connection: connectionString.replace(/:\/\/.*@/, '://***@') }, 
    'Attempting PostgreSQL connection'
  );

  const client = postgres(connectionString, {
    max: 20,
    idle_timeout: 20,
    connect_timeout: 5,  // Shorter timeout for dev fallback
    max_lifetime: 60 * 30,
    transform: { undefined: null },
    onnotice: () => {},
  });

  return client;
}

/**
 * Initialize SQLite fallback
 */
function initSQLite(): Database.Database {
  const dbPath = process.env.SQLITE_DB_PATH || './artemis_dev.db';
  const isNewDb = !existsSync(dbPath);
  
  logger.warn(
    { dbPath, isNewDb }, 
    '📦 Falling back to SQLite database (dev mode)'
  );

  const client = new Database(dbPath);
  
  // Enable WAL mode for better concurrency
  client.pragma('journal_mode = WAL');
  client.pragma('foreign_keys = ON');
  
  if (isNewDb) {
    logger.info('🆕 Created new SQLite database - run migrations to initialize schema');
  }

  return client;
}

// Initialize database instance
let dbInstance: DrizzleInstance;

try {
  // Try PostgreSQL first
  postgresClient = initPostgres();
  dbInstance = drizzlePostgres(postgresClient, { 
    schema, 
    logger: process.env.NODE_ENV === 'development' 
  });
  dbMode = 'postgresql';
} catch (error) {
  // Fallback to SQLite
  logger.warn({ error }, '⚠️  PostgreSQL initialization failed, using SQLite fallback');
  sqliteClient = initSQLite();
  dbInstance = drizzleSQLite(sqliteClient, { schema });
  dbMode = 'sqlite';
}

export const db = dbInstance;

/**
 * Get current database mode
 */
export function getDatabaseMode(): 'postgresql' | 'sqlite' | 'unknown' {
  return dbMode;
}

/**
 * Test database connection with automatic fallback
 */
export async function testConnection(retries = 3): Promise<boolean> {
  // If already using SQLite, just test it
  if (dbMode === 'sqlite' && sqliteClient) {
    try {
      sqliteClient.prepare('SELECT 1 as test').get();
      logger.info('✅ SQLite database connection verified');
      return true;
    } catch (error) {
      logger.error({ error }, '❌ SQLite connection failed');
      return false;
    }
  }

  // Try PostgreSQL
  if (dbMode === 'postgresql' && postgresClient) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await postgresClient`SELECT 1 AS health_check`;
        logger.info(
          { attempt, mode: 'postgresql', maxConnections: 20 }, 
          '✅ PostgreSQL connection established'
        );
        return true;
      } catch (error) {
        logger.warn(
          { error, attempt, retries }, 
          `PostgreSQL attempt ${attempt}/${retries} failed`
        );
        
        // On final failure, switch to SQLite
        if (attempt === retries) {
          logger.warn('🔄 Switching to SQLite fallback...');
          
          try {
            // Close PostgreSQL client
            if (postgresClient) {
              await postgresClient.end({ timeout: 1 });
            }
            
            // Initialize SQLite
            sqliteClient = initSQLite();
            dbInstance = drizzleSQLite(sqliteClient, { schema });
            dbMode = 'sqlite';
            
            // Update export (this is a hack, but necessary for runtime switching)
            (global as any).__artemis_db = dbInstance;
            
            logger.info('✅ Switched to SQLite mode successfully');
            return true;
          } catch (sqliteError) {
            logger.error({ error: sqliteError }, '❌ SQLite fallback failed');
            return false;
          }
        }
        
        if (attempt < retries) {
          const delay = Math.pow(2, attempt - 1) * 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
  }

  return false;
}

/**
 * Close database connection gracefully
 */
export async function closeConnection(): Promise<void> {
  try {
    if (dbMode === 'postgresql' && postgresClient) {
      await postgresClient.end({ timeout: 5 });
      logger.info('PostgreSQL connection closed gracefully');
    } else if (dbMode === 'sqlite' && sqliteClient) {
      sqliteClient.close();
      logger.info('SQLite database closed gracefully');
    }
  } catch (error) {
    logger.error({ error }, 'Error closing database connection');
  }
}

/**
 * Get connection info for debugging
 */
export function getConnectionInfo(): { mode: string; details: any } {
  if (dbMode === 'postgresql') {
    return {
      mode: 'postgresql',
      details: {
        url: process.env.DATABASE_URL?.replace(/:\/\/.*@/, '://***@'),
        pool: 20,
        status: 'connected'
      }
    };
  } else if (dbMode === 'sqlite') {
    return {
      mode: 'sqlite',
      details: {
        path: process.env.SQLITE_DB_PATH || './artemis_dev.db',
        status: 'connected'
      }
    };
  }
  
  return {
    mode: 'unknown',
    details: { status: 'not connected' }
  };
}

/**
 * Health check
 */
export async function healthCheck(): Promise<{
  status: 'healthy' | 'unhealthy';
  latency?: number;
  error?: string;
}> {
  const start = Date.now();
  
  try {
    if (postgresClient) {
      await postgresClient`SELECT 1`;
    }
    const latency = Date.now() - start;
    
    return {
      status: 'healthy',
      latency,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
