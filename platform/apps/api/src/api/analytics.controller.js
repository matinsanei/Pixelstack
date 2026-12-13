// Path: apps/api/src/api/analytics.controller.js

import { eventsRepository } from '../repositories/events.repository.js';
import { RequestContextStore } from '../middleware/request-context.middleware.js';
import { logger } from '../utils/logger.js';
import { BadRequestError } from '../utils/ApiError.js';




/**
 * @description Events sent from the client are received and stored.
 * Supports both single event and batch event formats:
 *   Single: { event_type, page_url, session_id?, metadata? }
 *   Batch:  { events: [...], sessionId }
 * @route POST /api/analytics/track
 */
export const handleTrackEvents = async (req, res, next) => {
  try {
    // If the user is logged in, authMiddleware sets their info on `req.user`
    const userId = req.user ? req.user.userId : null;
    const shopId = RequestContextStore.get()?.shopId || 'default';

    let eventsToInsert;

    // Support both batch format (events array) and single event format
    if (Array.isArray(req.body.events)) {
      // Batch format: { events: [...], sessionId }
      const { events, sessionId } = req.body;
      if (events.length === 0 || events.length > 100) {
        throw new BadRequestError('events must contain between 1 and 100 items.');
      }
      const resolvedSessionId = sessionId || `anon-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      eventsToInsert = events.map((event) => {
        if (!event || typeof event !== 'object') {
          throw new BadRequestError('Each event must be an object.');
        }
        const eventType = event.eventType || event.event_type;
        if (!eventType || typeof eventType !== 'string') {
          throw new BadRequestError('Each event must include event_type.');
        }
        return {
          sessionId: String(event.sessionId || event.session_id || resolvedSessionId),
          eventType,
          pageUrl: String(event.pageUrl || event.page_url || '/'),
          payload: (event.metadata || event.payload) && typeof (event.metadata || event.payload) === 'object'
            ? (event.metadata || event.payload)
            : {},
          userId,
          shopId,
        };
      });
    } else {
      // Single event format: { event_type, page_url, session_id?, metadata? }
      const { event_type, eventType, page_url, pageUrl, session_id, sessionId, metadata, payload } = req.body;
      const resolvedEventType = event_type || eventType;
      const resolvedPageUrl = page_url || pageUrl;

      if (!resolvedEventType) {
        throw new BadRequestError('event_type is required.');
      }

      const resolvedSessionId = session_id || sessionId || `anon-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      eventsToInsert = [{
        sessionId: resolvedSessionId,
        eventType: resolvedEventType,
        pageUrl: resolvedPageUrl || '/',
        payload: metadata || payload || {},
        userId,
        shopId,
      }];
    }

    // Store events in the database
    const inserted = await eventsRepository.bulkInsertEvents(eventsToInsert);

    logger.info(`Tracked ${eventsToInsert.length} event(s) for user ${userId || 'anonymous'}`);
    

    
    res.status(200).json({
      success: true,
      message: 'Events accepted for tracking.',
      eventId: inserted && inserted[0] ? inserted[0].id : undefined,
    });

  } catch (error) {
    next(error);
  }
};

/**
 * @description Aggregates and returns a summary of click data for a specific page.
 * @route GET /api/analytics/summary/clicks?pageUrl=/example
 */
export const handleGetPageClickSummary = async (req, res, next) => {
  try {
    const { pageUrl } = req.query;

    if (!pageUrl) {
      throw new BadRequestError('pageUrl query parameter is required.');
    }
    
    const summary = await eventsRepository.getClickSummaryByPage(String(pageUrl));

    logger.info(`Click summary generated for page: ${pageUrl}`);
    res.status(200).json({ success: true, data: summary });

  } catch (error) {
    next(error);
  }
};

/**
 * @description Returns all events for a specific session, showing the user's journey.
 * @route GET /api/analytics/journey?sessionId=...
 */
export const handleGetUserJourney = async (req, res, next) => {
    try {
        const { sessionId } = req.query;
        if (!sessionId) {
            throw new BadRequestError('sessionId query parameter is required.');
        }

        const limit = Math.min(Math.max(parseInt(String(req.query.limit || ''), 10) || 1000, 1), 5000);
        const journey = await eventsRepository.findBySession(String(sessionId), limit);

        logger.info(`User journey retrieved for session: ${sessionId}`);
        res.status(200).json({ success: true, data: journey });

    } catch (error) {
        next(error);
    }
};

/**
 * @description Returns a list of the most visited pages.
 * @route GET /api/analytics/popular-pages
 */
export const handleGetPopularPages = async (req, res, next) => {
    try {
        const popularPages = await eventsRepository.getPopularPages(20);

        logger.info('Popular pages report generated.');
        res.status(200).json({ success: true, data: popularPages });

    } catch (error) {
        next(error);
    }
};