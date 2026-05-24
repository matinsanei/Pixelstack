import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';

const PRIMARY_DB_URL = process.env.SALEOR_DB_URL_WRITE || 
  `postgres://saleor:${process.env.SALEOR_DB_PASSWORD}@saleor-db:5432/saleor`;

export async function ensureSaleorViews() {
  const pool = new Pool({ connectionString: PRIMARY_DB_URL, max: 1 });

  try {
    // چک کن که View اصلی وجود دارد یا نه
    const checkResult = await pool.query(`
      SELECT EXISTS (
        SELECT FROM pg_matviews WHERE matviewname = 'products_search_view'
      )
    `);
    const viewsExist = checkResult.rows[0].exists;

    if (!viewsExist) {
      logger.info('🔧 Materialized Views not found. Applying dump file...');

      // دامپ را بخوان و اجرا کن
      const dumpFilePath = path.join(__dirname, 'init-scripts', 'saleor-views.sql');
      const sqlDump = fs.readFileSync(dumpFilePath, 'utf-8');
      await pool.query(sqlDump);

      logger.info('✅ Views restored successfully from dump.');
    } else {
      logger.info('✅ Materialized Views already exist. Skipping dump.');
    }
  } catch (error) {
    logger.error('❌ Failed to ensure Saleor views:', error);
    // می‌توانی تصمیم بگیری که برنامه متوقف شود یا ادامه دهد
  } finally {
    await pool.end();
  }
}