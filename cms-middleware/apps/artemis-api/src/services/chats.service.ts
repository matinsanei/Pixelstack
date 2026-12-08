/**
 * @fileoverview Server-side chat sessions (multitenancy v1).
 * @module services/chats.service
 *
 * Source of truth for AI builder conversations. The browser keeps a
 * localStorage cache only. Every row is owner-scoped — users can only
 * ever list/read/write their own sessions.
 */

import { randomBytes } from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db, isDbReady } from '../db/connection.js';
import { artemisChatSessions, type ArtemisChatSession } from '../db/schema.js';
import { logger } from '../config/logger.js';

export interface ChatSummary {
  id: string;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

function summarize(row: ArtemisChatSession): ChatSummary {
  const messages = Array.isArray(row.messages) ? row.messages : [];
  return {
    id: row.id,
    title: row.title,
    messageCount: messages.length,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function needDb() {
  if (!isDbReady()) throw new Error('Database unavailable — chat persistence offline');
}

export async function listChats(owner: string): Promise<ChatSummary[]> {
  needDb();
  const rows = await db
    .select()
    .from(artemisChatSessions)
    .where(eq(artemisChatSessions.owner, owner))
    .orderBy(desc(artemisChatSessions.updatedAt))
    .limit(100);
  return rows.map(summarize);
}

export async function createChat(owner: string, title?: string): Promise<ArtemisChatSession> {
  needDb();
  const now = new Date().toISOString();
  const row: ArtemisChatSession = {
    id: `chat_${randomBytes(8).toString('hex')}`,
    owner,
    title: (title || 'New Conversation').slice(0, 120),
    messages: [],
    files: [],
    generatedCode: '',
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(artemisChatSessions).values(row);
  return row;
}

export async function getChat(owner: string, id: string): Promise<ArtemisChatSession | null> {
  needDb();
  const rows = await db
    .select()
    .from(artemisChatSessions)
    .where(and(eq(artemisChatSessions.id, id), eq(artemisChatSessions.owner, owner)));
  return rows[0] ?? null;
}

export async function saveChat(
  owner: string,
  id: string,
  patch: { title?: string; messages?: unknown[]; files?: unknown[]; generatedCode?: string }
): Promise<ArtemisChatSession | null> {
  needDb();
  const existing = await getChat(owner, id);
  if (!existing) return null;
  const update: Partial<ArtemisChatSession> = { updatedAt: new Date().toISOString() };
  if (typeof patch.title === 'string') update.title = patch.title.slice(0, 120);
  if (Array.isArray(patch.messages)) update.messages = patch.messages.slice(-500);
  if (Array.isArray(patch.files)) update.files = patch.files.slice(-200);
  if (typeof patch.generatedCode === 'string') update.generatedCode = patch.generatedCode.slice(0, 500_000);
  await db
    .update(artemisChatSessions)
    .set(update)
    .where(and(eq(artemisChatSessions.id, id), eq(artemisChatSessions.owner, owner)));
  return { ...existing, ...update } as ArtemisChatSession;
}

export async function deleteChat(owner: string, id: string): Promise<boolean> {
  needDb();
  await db
    .delete(artemisChatSessions)
    .where(and(eq(artemisChatSessions.id, id), eq(artemisChatSessions.owner, owner)));
  logger.info({ owner, id }, 'Chat session deleted');
  return true;
}
