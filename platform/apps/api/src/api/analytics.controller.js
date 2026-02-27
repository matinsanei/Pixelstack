// Path: apps/api/src/api/analytics.controller.js

import { EventsRepository } from '../repositories/events.repository.js';
import { logger } from '../utils/logger.js';
import { BadRequestError } from '../utils/customErrors.js';
// ✅ 1. Import the new service we created
import { updateUserInterestProfile } from '@ghaem-plastic/identity-logic/core/recommendation.service.js';

const eventsRepo = new EventsRepository();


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

    let eventsToInsert;

    // Support both batch format (events array) and single event format
    if (Array.isArray(req.body.events)) {
      // Batch format: { events: [...], sessionId }
      const { events, sessionId } = req.body;
      if (events.length === 0) {
        throw new BadRequestError('A non-empty events array is required.');
      }
      const resolvedSessionId = sessionId || `anon-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      eventsToInsert = events.map(event => ({
        ...event,
        sessionId: event.sessionId || event.session_id || resolvedSessionId,
        eventType: event.eventType || event.event_type,
        pageUrl: event.pageUrl || event.page_url || '/',
        payload: event.metadata || event.payload || {},
        userId,
      }));
    } else {
      // Single event format: { event_type, page_url, session_id?, metadata? }
      const { event_type, eventType, page_url, pageUrl, session_id, sessionId, metadata, payload, product_id, category_id } = req.body;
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
      }];
    }

    // Store events in the database
    const inserted = await eventsRepo.bulkInsertEvents(eventsToInsert);

    logger.info(`Tracked ${eventsToInsert.length} event(s) for user ${userId || 'anonymous'}`);
    
    // If the user is logged in, update their interest profile in the background
    if (userId) {
      updateUserInterestProfile(userId, eventsToInsert)
        .catch(err => logger.error(`[InterestProfile] Failed to update for user ${userId}:`, err));
    }
    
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
    
    const summary = await Event.aggregate([
      { $match: { pageUrl: pageUrl, eventType: 'click' } },
      { $group: { _id: '$payload.elementId', clickCount: { $sum: 1 } } },
      { $project: { _id: 0, elementId: '$_id', clickCount: 1 } },
      { $sort: { clickCount: -1 } }
    ]);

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

        const journey = await Event.find({ sessionId: sessionId }).sort({ timestamp: 1 });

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
        const popularPages = await Event.aggregate([
            { $match: { eventType: 'page_view' } },
            { $group: { _id: '$pageUrl', viewCount: { $sum: 1 } } },
            { $project: { _id: 0, pageUrl: '$_id', viewCount: 1 } },
            { $sort: { viewCount: -1 } },
            { $limit: 20 }
        ]);

        logger.info('Popular pages report generated.');
        res.status(200).json({ success: true, data: popularPages });

    } catch (error) {
        next(error);
    }
};