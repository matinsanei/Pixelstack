// src/services/hub-inbox.service.ts
//
// In-app notifications (GitHub-style inbox) for hub users.
// Admin-triggered (moderation, decisions, broadcasts); users read/clear.
// Complements hub-notify.service.ts (email) — critical events fan out to
// BOTH channels at the call site.

import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { hubNotifications, users } from "../db/schema.js";
import { logger } from "../utils/logger.js";

export type NoticeKind = "info" | "warning" | "critical" | "success";

export interface Notice {
  kind?: NoticeKind;
  title: string;
  body?: string;
  link?: string;
}

const KINDS = new Set(["info", "warning", "critical", "success"]);

/** All hub accounts (platform surface users) — broadcast audience. */
async function hubUserIds(): Promise<string[]> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.shopId, "hub"), eq(users.isActive, true)));
  return rows.map((r) => r.id);
}

async function idsForEmails(emails: string[]): Promise<string[]> {
  const clean = [...new Set(emails.map((e) => String(e || "").trim().toLowerCase()).filter(Boolean))];
  if (clean.length === 0) return [];
  // email match in JS (per-shop rows share emails; hub scope is what matters).
  const wanted = new Set(clean);
  const out: string[] = [];
  const withEmail = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(and(eq(users.shopId, "hub"), eq(users.isActive, true)));
  for (const r of withEmail) {
    if (r.email && wanted.has(r.email.toLowerCase())) out.push(r.id);
  }
  return [...new Set(out)];
}

export async function notifyUsers(userIds: string[], n: Notice): Promise<number> {
  const kind = n.kind && KINDS.has(n.kind) ? n.kind : "info";
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return 0;
  await db.insert(hubNotifications).values(
    ids.map((userId) => ({
      userId,
      kind,
      title: n.title.slice(0, 200),
      body: (n.body || "").slice(0, 4000),
      link: n.link?.slice(0, 500) ?? null,
    })),
  );
  logger.info({ count: ids.length, kind }, "[inbox] notifications fanned out");
  return ids.length;
}

/** Broadcast to every active hub account. */
export async function broadcast(n: Notice): Promise<number> {
  return notifyUsers(await hubUserIds(), n);
}

/** Notify hub accounts by email (owner lookup). Unknown emails are skipped. */
export async function notifyEmails(emails: string[], n: Notice): Promise<number> {
  return notifyUsers(await idsForEmails(emails), n);
}

export async function listForUser(userId: string, limit = 50, unreadOnly = false) {
  const conds = [eq(hubNotifications.userId, userId)];
  if (unreadOnly) conds.push(isNull(hubNotifications.readAt));
  return db
    .select()
    .from(hubNotifications)
    .where(and(...conds))
    .orderBy(desc(hubNotifications.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200));
}

export async function unreadCount(userId: string): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(hubNotifications)
    .where(and(eq(hubNotifications.userId, userId), isNull(hubNotifications.readAt)));
  return rows[0]?.n ?? 0;
}

/** Single notification owned by the user (detail view). Null when missing/foreign. */
export async function getForUser(userId: string, id: string) {
  const rows = await db
    .select()
    .from(hubNotifications)
    .where(and(eq(hubNotifications.id, id), eq(hubNotifications.userId, userId)))
    .limit(1);
  return rows[0] || null;
}

export async function markRead(userId: string, id: string): Promise<boolean> {  const rows = await db
    .update(hubNotifications)
    .set({ readAt: new Date() })
    .where(and(eq(hubNotifications.id, id), eq(hubNotifications.userId, userId), isNull(hubNotifications.readAt)))
    .returning({ id: hubNotifications.id });
  return rows.length > 0;
}

export async function markAllRead(userId: string): Promise<number> {
  const rows = await db
    .update(hubNotifications)
    .set({ readAt: new Date() })
    .where(and(eq(hubNotifications.userId, userId), isNull(hubNotifications.readAt)))
    .returning({ id: hubNotifications.id });
  return rows.length;
}
