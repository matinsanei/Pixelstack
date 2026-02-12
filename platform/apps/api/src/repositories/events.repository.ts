/**
 * Events Repository
 * جایگزین MongoDB Event و ClickEvent Models با Drizzle ORM
 * با Read/Write Splitting برای horizontal scaling
 */

import { executeRead, executeWrite } from '../config/database-pool.js';
import { events, clickEvents } from '../db/schema.js';
import { eq, and, gte, lte, desc, sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

export class EventsRepository {
  /**
   * ذخیره یک event عمومی
   */
  async createEvent(data: {
    sessionId: string;
    userId?: string;
    eventType: string;
    pageUrl: string;
    payload?: Record<string, any>;
  }) {
    try {
      return await executeWrite(async (db) => {
        const inserted = await db
          .insert(events)
          .values({
            sessionId: data.sessionId,
            userId: data.userId || null,
            eventType: data.eventType,
            pageUrl: data.pageUrl,
            payload: data.payload || {},
            timestamp: new Date(),
          })
          .returning();

        return inserted[0];
      });
    } catch (error) {
      logger.error('Failed to create event:', error);
      throw error;
    }
  }

  /**
   * ذخیره click event
   */
  async createClickEvent(data: {
    elementId: string;
    pageUrl: string;
    userId?: string;
    sessionId: string;
    relativeX?: number;
    relativeY?: number;
  }) {
    try {
      return await executeWrite(async (db) => {
        const inserted = await db
          .insert(clickEvents)
          .values({
            elementId: data.elementId,
            pageUrl: data.pageUrl,
            eventType: 'click',
            userId: data.userId || null,
            sessionId: data.sessionId,
            relativeX: data.relativeX,
            relativeY: data.relativeY,
          })
          .returning();

        return inserted[0];
      });
    } catch (error) {
      logger.error('Failed to create click event:', error);
      throw error;
    }
  }

  /**
   * دریافت events بر اساس sessionId
   */
  async findBySession(sessionId: string, limit = 100) {
    try {
      return await executeRead(async (db) => {
        return await db
          .select()
          .from(events)
          .where(eq(events.sessionId, sessionId))
          .orderBy(desc(events.timestamp))
          .limit(limit);
      });
    } catch (error) {
      logger.error(`Failed to fetch events for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * دریافت click events بر اساس pageUrl و elementId
   */
  async findClickEventsByElement(pageUrl: string, elementId: string, limit = 100) {
    try {
      return await executeRead(async (db) => {
        return await db
          .select()
          .from(clickEvents)
          .where(
            and(
              eq(clickEvents.pageUrl, pageUrl),
              eq(clickEvents.elementId, elementId)
            )
          )
          .orderBy(desc(clickEvents.createdAt))
          .limit(limit);
      });
    } catch (error) {
      logger.error('Failed to fetch click events:', error);
      throw error;
    }
  }

  /**
   * آمار کلیک‌ها بر اساس صفحه
   */
  async getClickStatsByPage(pageUrl: string) {
    try {
      return await executeRead(async (db) => {
        const result = await db
          .select({
            elementId: clickEvents.elementId,
            count: sql<number>`count(*)::int`,
          })
          .from(clickEvents)
          .where(eq(clickEvents.pageUrl, pageUrl))
          .groupBy(clickEvents.elementId)
          .orderBy(desc(sql`count(*)`));

        return result;
      });
    } catch (error) {
      logger.error(`Failed to get click stats for ${pageUrl}:`, error);
      throw error;
    }
  }

  /**
   * حذف events قدیمی (cleanup)
   */
  async deleteOldEvents(daysOld = 90) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      return await executeWrite(async (db) => {
        const deletedEvents = await db
          .delete(events)
          .where(lte(events.createdAt, cutoffDate))
          .returning({ id: events.id });

        const deletedClicks = await db
          .delete(clickEvents)
          .where(lte(clickEvents.createdAt, cutoffDate))
          .returning({ id: clickEvents.id });

        logger.info(`Deleted ${deletedEvents.length} events and ${deletedClicks.length} click events older than ${daysOld} days`);

        return {
          events: deletedEvents.length,
          clickEvents: deletedClicks.length,
        };
      });
    } catch (error) {
      logger.error('Failed to delete old events:', error);
      throw error;
    }
  }

  /**
   * Bulk insert برای بهینه‌سازی (برای data migration)
   */
  async bulkInsertEvents(eventData: Array<any>) {
    try {
      if (eventData.length === 0) return [];

      return await executeWrite(async (db) => {
        const inserted = await db
          .insert(events)
          .values(eventData)
          .returning();

        return inserted;
      });
    } catch (error) {
      logger.error('Failed to bulk insert events:', error);
      throw error;
    }
  }

  async bulkInsertClickEvents(clickData: Array<any>) {
    try {
      if (clickData.length === 0) return [];

      return await executeWrite(async (db) => {
        const inserted = await db
          .insert(clickEvents)
          .values(clickData)
          .returning();

        return inserted;
      });
    } catch (error) {
      logger.error('Failed to bulk insert click events:', error);
      throw error;
    }
  }
}

export const eventsRepository = new EventsRepository();
