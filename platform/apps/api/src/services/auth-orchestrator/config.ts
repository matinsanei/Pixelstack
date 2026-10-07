// apps/api/src/services/auth-orchestrator/config.ts
import { eq, and, sql } from 'drizzle-orm';
import { db } from '../../config/drizzle.js';
import { users, sessions } from '../../db/schema.js';
import { RequestContextStore } from '../../core/request-context.js';

export const SALT_ROUNDS = 12;

export { db, users, sessions, eq, and, sql };
// 'or' is available from drizzle-orm directly if needed

/**
 * Phase-1 multi-tenancy: every customer-auth lookup/insert is scoped to the
 * request shop. A phone/email registered on shop A is INVISIBLE on shop B
 * (separate row, separate login) — cross-shop login is impossible by query
 * construction, with RLS as the backstop, not the mechanism.
 */
export function currentShopId(): string {
  return RequestContextStore.get().shopId || 'default';
}