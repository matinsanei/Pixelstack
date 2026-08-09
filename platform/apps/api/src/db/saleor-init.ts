import { Pool } from 'pg';
import { logger } from '../utils/logger.js';
import { CREATE_VIEWS_SQL } from './view-ddl.js';

const PRIMARY_DB_URL = process.env.SALEOR_DB_URL_WRITE ||
  `postgres://saleor:${process.env.SALEOR_DB_PASSWORD}@${process.env.SALEOR_DB_HOST || 'saleor-db'}:${process.env.SALEOR_DB_PORT || '5432'}/saleor`;

const VIEWS = ['product_details_view', 'products_search_view'] as const;

// View DDL lives in ./view-ddl.ts (single source of truth).
// IF NOT EXISTS + REFRESH CONCURRENTLY makes this safe to run on every startup.
async function attempt(pool: Pool): Promise<void> {
  await pool.query(CREATE_VIEWS_SQL);

  // Refresh views separately with CONCURRENTLY (can't be inside DO block or transaction).
  // CONCURRENTLY allows reads during refresh — critical for zero-downtime.
  for (const view of VIEWS) {
    try {
      await pool.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY public.${view}`);
      logger.info(`✅ Refreshed ${view}`);
    } catch {
      // CONCURRENTLY requires unique index; fall back to non-concurrent
      try {
        await pool.query(`REFRESH MATERIALIZED VIEW public.${view}`);
        logger.info(`✅ Refreshed ${view} (non-concurrent fallback)`);
      } catch (err) {
        logger.error(`❌ Failed to refresh ${view}:`, err);
      }
    }
  }

  const { rows } = await pool.query<{ matviewname: string; ispopulated: boolean }>(
    `SELECT matviewname, ispopulated FROM pg_matviews WHERE matviewname = ANY($1)`,
    [VIEWS],
  );
  const populated = rows.filter(r => r.ispopulated).map(r => r.matviewname);
  const empty = rows.filter(r => !r.ispopulated).map(r => r.matviewname);

  if (populated.length) logger.info(`✅ Saleor views ready (populated): ${populated.join(', ')}`);
  if (empty.length) logger.warn(`⚠️  Saleor views exist but EMPTY: ${empty.join(', ')} — trigger a webhook or manual refresh`);
}

export async function ensureSaleorViews(): Promise<void> {
  const pool = new Pool({ connectionString: PRIMARY_DB_URL, max: 1 });
  const delays = [0, 5_000, 15_000];

  for (let i = 0; i < delays.length; i++) {
    if (delays[i]! > 0) {
      logger.info(`⏳ Retrying Saleor view init in ${delays[i]! / 1000}s… (attempt ${i + 1}/${delays.length})`);
      await new Promise(r => setTimeout(r, delays[i]));
    }
    try {
      await attempt(pool);
      await pool.end();
      return;
    } catch (err) {
      const msg = (err as Error).message;
      if (i < delays.length - 1) {
        logger.warn(`⚠️  Saleor view init failed (${msg}), will retry.`);
      } else {
        logger.error('❌ Saleor view init failed after all retries:', err);
      }
    }
  }
  await pool.end();
}
