import { db } from '../config/drizzle.js';
import { adminAuditLog } from '../db/schema.js';
import { logger } from '../utils/logger.js';

/**
 * Platform-admin audit trail (append-only).
 * One row per guarded /api/admin/* mutation (non-GET) + denial spikes —
 * who did what, from where, with which HTTP outcome. Never throws:
 * auditing must not break or block the guarded request it records.
 */
export interface AdminAuditEntry {
  actorId?: string | null;
  method: string;
  route: string;
  path: string;
  status: number;
  ip?: string | null;
  userAgent?: string | null;
}

export function recordAdminAudit(entry: AdminAuditEntry): void {
  db.insert(adminAuditLog)
    .values({
      actorId: entry.actorId || null,
      method: entry.method.slice(0, 8),
      route: entry.route.slice(0, 200),
      path: entry.path.slice(0, 600),
      status: entry.status,
      ip: entry.ip?.slice(0, 64) ?? null,
      userAgent: entry.userAgent?.slice(0, 300) ?? null,
    })
    .catch((error) => {
      logger.warn(`[admin-audit] insert failed: ${(error as Error).message}`);
    });
}
