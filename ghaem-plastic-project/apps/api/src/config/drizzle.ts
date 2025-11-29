import { drizzle } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
import { logger } from '../utils/logger.js';

// For CommonJS compatibility
const { Pool } = pkg;

// Read connection details from env
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = parseInt(process.env.DB_PORT || '5432');
const DB_USER = process.env.POSTGRES_USER || 'ignitestack';
const DB_PASSWORD = process.env.POSTGRES_PASSWORD || 'ignitestack_secure_password_2025';
const DB_NAME = process.env.POSTGRES_DB || 'ignitestack_db';

const pool = new Pool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
});

pool.on('connect', () => {
  logger.info('📦 Postgres Pool Connected');
});

pool.on('error', (err) => {
  logger.error('❌ Postgres Pool Error:', err);
});

export const db = drizzle(pool);
