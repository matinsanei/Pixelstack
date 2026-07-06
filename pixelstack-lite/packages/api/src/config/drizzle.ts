import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { logger } from '../utils/logger.js';
import * as schema from '../db/schema.js';

const connectionString = process.env.DATABASE_URL || 'postgresql://pixelstack:pixelstack@localhost:5432/pixelstack_db';

const client = postgres(connectionString, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  onnotice: () => {},
});

const db = drizzle(client, { schema });

export { db };

// For backward compatibility - readDb is same as db (no replicas)
export const readDb = db;

// Pool-compatible interface for code that uses pool.query()
export const pool = {
  query: async (sql: string, params?: any[]) => {
    try {
      const result = await client.unsafe(sql, params || []);
      return { rows: result };
    } catch (error) {
      logger.error({ error }, 'Pool query failed');
      return { rows: [] };
    }
  },
  end: async () => { await client.end(); },
  totalCount: 10,
  idleCount: 0,
  waitingCount: 0,
};

export async function checkDatabaseHealth() {
  try {
    await client`SELECT 1 as check`;
    return { healthy: true, timestamp: new Date().toISOString() };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { healthy: false, error: message };
  }
}
