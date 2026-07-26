#!/usr/bin/env tsx
/**
 * Run Performance Indexes Migration
 * Usage: tsx src/scripts/run-performance-indexes.ts
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function runMigration() {
  try {
    logger.info('🔄 Running performance indexes migration...');

    const migrationSQL = readFileSync(
      join(__dirname, '../migrations/20260126-add-performance-indexes.sql'),
      'utf-8'
    );

    // Split by semicolon and execute each statement
    const statements = migrationSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    for (const statement of statements) {
      if (statement.toLowerCase().includes('create index')) {
        logger.info(`Executing: ${statement.substring(0, 100)}...`);
        await db.execute(sql.raw(statement));
      }
    }

    logger.info('✅ Performance indexes migration completed successfully');

    // Show index stats
    const indexStats = await db.execute(sql`
      SELECT 
        schemaname, 
        tablename, 
        indexname, 
        idx_scan, 
        idx_tup_read, 
        idx_tup_fetch
      FROM pg_stat_user_indexes
      WHERE schemaname = 'public'
        AND indexname LIKE 'idx_%'
      ORDER BY idx_scan DESC
      LIMIT 20
    `);

    logger.info('\n📊 Index Statistics:');
    console.table(indexStats.rows);

  } catch (error) {
    logger.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runMigration();
