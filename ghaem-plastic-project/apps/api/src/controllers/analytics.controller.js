// مسیر: apps/api/src/api/analytics.controller.js

import { eventsRepository } from '../repositories/events.repository.js';
import { logger } from '../utils/logger.js';
import { BadRequestError } from '../utils/customErrors.js';
// ✅ 1. سرویس جدیدی که ساختیم رو ایمپورت می‌کنیم
import { updateUserInterestProfile } from '@ghaem-plastic/identity-logic/core/recommendation.service.js';


/**
 * @description Events sent from the client are received and stored in batches.
 * @route POST /api/analytics/track
 */
export const handleTrackEvents = async (req, res, next) => {
  try {
    const { events, sessionId } = req.body;

    if (!sessionId || !Array.isArray(events) || events.length === 0) {
      throw new BadRequestError('Session ID and a non-empty events array are required.');
    }

    // اگر کاربر لاگین کرده باشد، authMiddleware اطلاعات او را در req.user قرار می‌دهد
    const userId = req.user ? req.user.userId : null;

    // مرحله ۱: رویدادها را در PostgreSQL ذخیره کن
    const insertPromises = events.map(event => 
      eventsRepository.createEvent({
        sessionId,
        userId: userId || undefined,
        eventType: event.eventType,
        pageUrl: event.pageUrl,
        payload: event.payload || {}
      })
    );
    
    await Promise.allSettled(insertPromises);

    logger.info(`Tracked ${events.length} events for session ${sessionId}`);
    
    // ✅ 2. مرحله جدید: اگر کاربر لاگین کرده بود، پروفایل علاقه‌مندی او را آپدیت کن
    if (userId) {
      // این تابع را به صورت پس‌زمینه اجرا می‌کنیم تا پاسخ به کاربر سریع ارسال شود
      // و منتظر محاسبات داخلی ما نماند (Fire-and-forget)
      updateUserInterestProfile(userId, events)
        .catch(err => logger.error(`[InterestProfile] Failed to update for user ${userId}:`, err));
    }
    
    // پاسخ را سریعاً برای کلاینت ارسال می‌کنیم
    res.status(202).json({ success: true, message: 'Events accepted for tracking.' });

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
    
    // استفاده از click events repository برای آمار
    const summary = await eventsRepository.getClickStatsByPage(pageUrl);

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