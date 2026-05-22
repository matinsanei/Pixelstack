// src/config/saleor-db.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { logger } from '../utils/logger.js';

const saleorPool = new Pool({
  host: process.env.SALEOR_DB_HOST || 'saleor-db',
  port: parseInt(process.env.SALEOR_DB_PORT || '5432'),
  user: process.env.SALEOR_DB_USER || 'saleor',
  password: process.env.SALEOR_DB_PASSWORD || 'strongSaleorPassword123',
  database: process.env.SALEOR_DB_NAME || 'saleor',
  max: 10, // تعداد کم چون فقط Read می‌کنیم
  idleTimeoutMillis: 30000,
});

saleorPool.on('error', (err) => {
  logger.error('❌ Saleor DB pool error', err);
});

export const saleorDb = drizzle(saleorPool);