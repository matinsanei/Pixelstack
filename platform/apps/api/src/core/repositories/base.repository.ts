import { db } from '../../config/drizzle.js';
import { logger } from '../../utils/logger.js';
import { eq, and, desc, asc, count, SQL } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';

export interface PaginationOptions {
  limit?: number;
  offset?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Base Repository providing generic CRUD operations using Drizzle ORM
 */
export class BaseRepository<T extends PgTable> {
  constructor(protected readonly table: T) {}

  protected get db() {
    return db;
  }
}
