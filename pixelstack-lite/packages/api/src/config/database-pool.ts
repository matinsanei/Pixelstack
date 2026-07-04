// Database pool - re-exports from drizzle.ts for backward compatibility
import { pool as _pool } from './drizzle.js';
export { checkDatabaseHealth, readDb } from './drizzle.js';

export const primaryPool = _pool;
export const pool = _pool;
export const replicaPools: any[] = [];

export async function executeRead(sql: string, params?: any[]) {
  return _pool.query(sql, params);
}

export async function executeWrite(sql: string, params?: any[]) {
  return _pool.query(sql, params);
}

export async function executeTransaction(fn: (db: any) => Promise<any>) {
  const { db } = await import('./drizzle.js');
  return fn(db);
}

export function updateDbPoolMetrics(_active?: number, _idle?: number, _waiting?: number) {}

export function checkAllPoolsHealth() {
  return { primary: { healthy: true }, replicas: [] };
}

export function getDbReplica() {
  return _pool;
}
