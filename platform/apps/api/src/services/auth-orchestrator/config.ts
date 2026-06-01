// apps/api/src/services/auth-orchestrator/config.ts
import { eq, and, or, sql } from 'drizzle-orm';
import { db } from '../../config/drizzle.js';
import { users, sessions } from '../../db/schema.js';

export const SALT_ROUNDS = 12;

export { db, users, sessions, eq, and, or, sql };