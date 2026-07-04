import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import { logger } from '../utils/logger.js';
import * as schema from '../db/schema.js';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.SQLITE_DB_PATH || path.join(process.cwd(), 'data', 'pixelstack.db');

// Ensure data directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlite = new Database(DB_PATH);

// Enable WAL mode for better concurrent performance
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

const db = drizzle(sqlite, { schema });

// Add .execute() compatibility for code that uses it
(db as any).execute = (sql: string, params?: any[]) => {
  try {
    const stmt = sqlite.prepare(sql);
    if (params && params.length > 0) {
      return { rows: stmt.all(...params) };
    }
    return { rows: stmt.all() };
  } catch (error) {
    return { rows: [] };
  }
};

// Create tables on first run
function initializeDatabase() {
  try {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE,
        phone TEXT UNIQUE,
        password_hash TEXT,
        first_name TEXT,
        last_name TEXT,
        profile_image TEXT,
        is_active INTEGER DEFAULT 1,
        is_verified INTEGER DEFAULT 0,
        role TEXT DEFAULT 'customer',
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        last_login TEXT,
        saleor_id TEXT,
        strapi_id TEXT
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token TEXT NOT NULL UNIQUE,
        refresh_token TEXT UNIQUE,
        device_info TEXT DEFAULT '{}',
        ip_address TEXT,
        user_agent TEXT,
        expires_at TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        last_activity TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS addresses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT DEFAULT 'shipping',
        is_default INTEGER DEFAULT 0,
        label TEXT,
        full_name TEXT,
        phone TEXT,
        country TEXT,
        province TEXT,
        city TEXT,
        district TEXT,
        postal_code TEXT,
        address_line1 TEXT,
        address_line2 TEXT,
        latitude REAL,
        longitude REAL,
        notes TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS wallets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        balance TEXT DEFAULT '0',
        locked_balance TEXT DEFAULT '0',
        currency TEXT DEFAULT 'IRR',
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS wallet_transactions (
        id TEXT PRIMARY KEY,
        wallet_id TEXT NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        category TEXT NOT NULL,
        amount TEXT NOT NULL,
        balance_before TEXT NOT NULL,
        balance_after TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        description TEXT,
        reference_id TEXT,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        completed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        order_number TEXT NOT NULL UNIQUE,
        saleor_order_id TEXT,
        status TEXT DEFAULT 'pending',
        payment_status TEXT DEFAULT 'unpaid',
        shipping_address_id TEXT REFERENCES addresses(id),
        billing_address_id TEXT REFERENCES addresses(id),
        subtotal TEXT DEFAULT '0',
        tax_amount TEXT DEFAULT '0',
        shipping_cost TEXT DEFAULT '0',
        discount_amount TEXT DEFAULT '0',
        total_amount TEXT DEFAULT '0',
        paid_amount TEXT DEFAULT '0',
        currency TEXT DEFAULT 'IRR',
        notes TEXT,
        tracking_number TEXT,
        estimated_delivery TEXT,
        delivered_at TEXT,
        cancelled_at TEXT,
        cancel_reason TEXT,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT,
        variant_id TEXT,
        product_name TEXT,
        variant_name TEXT,
        sku TEXT,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price TEXT NOT NULL,
        total_price TEXT NOT NULL,
        tax_rate TEXT DEFAULT '0',
        discount_amount TEXT DEFAULT '0',
        metadata TEXT DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS tickets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        assigned_to TEXT REFERENCES users(id) ON DELETE SET NULL,
        subject TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT DEFAULT 'open',
        priority TEXT DEFAULT 'medium',
        category TEXT,
        sla_deadline TEXT,
        resolved_at TEXT,
        closed_at TEXT,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS ticket_comments (
        id TEXT PRIMARY KEY,
        ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        is_internal INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        author_name TEXT NOT NULL,
        comment TEXT NOT NULL,
        rating INTEGER NOT NULL,
        ip_address TEXT,
        user_agent TEXT,
        status TEXT DEFAULT 'pending',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS carts (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        guest_id TEXT UNIQUE,
        items TEXT DEFAULT '[]' NOT NULL,
        last_activity TEXT DEFAULT (datetime('now')),
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        event_type TEXT NOT NULL,
        page_url TEXT NOT NULL,
        payload TEXT DEFAULT '{}',
        timestamp TEXT DEFAULT (datetime('now')),
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS product_metadata (
        id TEXT PRIMARY KEY,
        saleor_id TEXT NOT NULL UNIQUE,
        attributes TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);
    logger.info('SQLite database initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize database:', error);
  }
}

initializeDatabase();

export { db };

// For backward compatibility - readDb is same as db in SQLite (no replicas)
export const readDb = db;

// Pool-compatible interface for code that uses pool.query()
export const pool = {
  query: (sql: string, params?: any[]) => {
    try {
      const result = sqlite.prepare(sql).all(params || []);
      return { rows: result };
    } catch (error) {
      return { rows: [] };
    }
  },
  end: async () => { sqlite.close(); },
  totalCount: 1,
  idleCount: 0,
  waitingCount: 0,
};

export async function checkDatabaseHealth() {
  try {
    const result = sqlite.prepare("SELECT datetime('now') as now").get();
    return { healthy: true, timestamp: (result as any)?.now };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { healthy: false, error: message };
  }
}
