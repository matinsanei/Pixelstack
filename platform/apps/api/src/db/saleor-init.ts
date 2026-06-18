import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { logger } from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PRIMARY_DB_URL = process.env.SALEOR_DB_URL_WRITE ||
  `postgres://saleor:${process.env.SALEOR_DB_PASSWORD || 'strongSaleorPassword123'}@${process.env.SALEOR_DB_HOST || 'saleor-db'}:${process.env.SALEOR_DB_PORT || '5432'}/saleor`;

const VIEWS = ['product_details_view', 'products_search_view'] as const;

export async function ensureSaleorViews(): Promise<void> {
  const pool = new Pool({ connectionString: PRIMARY_DB_URL, max: 1 });

  try {
    // Check which views are missing
    const { rows } = await pool.query<{ matviewname: string }>(
      `SELECT matviewname FROM pg_matviews WHERE matviewname = ANY($1)`,
      [VIEWS],
    );
    const existing = new Set(rows.map(r => r.matviewname));
    const missing = VIEWS.filter(v => !existing.has(v));

    if (missing.length > 0) {
      logger.info(`🔧 Missing Saleor views: ${missing.join(', ')}. Applying dump…`);
      const dumpPath = path.join(__dirname, 'init-scripts', 'saleor-views.sql');
      const sql = fs.readFileSync(dumpPath, 'utf-8');
      await pool.query(sql);
      logger.info('✅ Saleor views created and refreshed from dump.');
    } else {
      // Views exist — refresh to pick up any product changes since last restart
      for (const view of VIEWS) {
        await pool.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY public.${view}`);
      }
      logger.info('✅ Saleor materialized views refreshed.');
    }
  } catch (error) {
    logger.error('❌ Failed to ensure Saleor views:', error);
    // Non-fatal: app continues without enriched product data
  } finally {
    await pool.end();
  }
}
