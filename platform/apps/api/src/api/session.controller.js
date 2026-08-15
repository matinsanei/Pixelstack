// Session controller (file: apps/api/src/api/session.controller.js)
// ✅ REFACTORED TO USE DRIZZLE ORM - PostgreSQL with UUID support

import { db } from '../config/drizzle.js';
import { sessions } from '../db/schema.js';
import { eq, and, gt, desc, ne } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

/**
 * Get all active sessions for the authenticated user
 * @route GET /api/sessions
 */
export const getActiveSessions = async (req, res, next) => {
    try {
        const { userId, sid: currentSessionId } = req.user;

        // ✅ Query sessions table using Drizzle ORM with UUID
        const sessionsFromDb = await db
            .select({
                id: sessions.id,
                ipAddress: sessions.ipAddress,
                userAgent: sessions.userAgent,
                lastActivity: sessions.lastActivity,
                deviceInfo: sessions.deviceInfo,
                createdAt: sessions.createdAt,
                expiresAt: sessions.expiresAt,
            })
            .from(sessions)
            .where(
                and(
                    eq(sessions.userId, userId), // UUID comparison
                    gt(sessions.expiresAt, new Date()) // Only non-expired sessions
                )
            )
            .orderBy(sessions.lastActivity);

        // ✅ Format response
        const formattedSessions = sessionsFromDb.map(s => ({
            id: s.id, // Already UUID string from Drizzle
            ipAddress: s.ipAddress,
            userAgent: s.userAgent,
            lastUsedAt: s.lastActivity,
            authMethod: s.deviceInfo?.authMethod || 'unknown', // From deviceInfo JSON
            isCurrent: s.id === currentSessionId,
            createdAt: s.createdAt,
            expiresAt: s.expiresAt,
        }));

        logger.info(`✅ [Sessions] Retrieved ${formattedSessions.length} active sessions for user ${userId}`);
        res.status(200).json({ success: true, sessions: formattedSessions });
    } catch (error) {
        logger.error('❌ [Sessions] Error fetching active sessions:', error);
        next(error);
    }
};

/**
 * Revoke every session EXCEPT the current one. Called from the dashboard
 * "sign out of other devices" action — the user stays logged in here.
 * @route POST /api/sessions/revoke-all
 */
export const revokeAllSessions = async (req, res, next) => {
    try {
        const { userId, sid: currentSessionId } = req.user;

        let result;
        if (currentSessionId) {
            result = await db
                .delete(sessions)
                .where(
                    and(
                        eq(sessions.userId, userId),
                        ne(sessions.id, currentSessionId) // keep the current session
                    )
                )
                .returning({ id: sessions.id });
        } else {
            result = await db
                .delete(sessions)
                .where(eq(sessions.userId, userId))
                .returning({ id: sessions.id });
        }

        logger.info(`✅ [Sessions] Revoked ${result.length} session(s) for user ${userId} (kept current)`);
        res.status(200).json({
            success: true,
            message: 'All other sessions revoked successfully.',
            revoked: result.length,
        });
    } catch (error) {
        logger.error('❌ [Sessions] Error revoking all sessions:', error);
        next(error);
    }
};

/**
 * Revoke a specific session
 * @route DELETE /api/sessions/:sessionId
 */
export const revokeSession = async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        const { userId } = req.user;

        // ✅ Validate UUID format (basic check)
        if (!sessionId || sessionId.length !== 36) {
            const error = new Error('Invalid session ID format.');
            error.statusCode = 400;
            throw error;
        }

        // ✅ Delete session using Drizzle ORM (only if owned by user)
        const result = await db
            .delete(sessions)
            .where(
                and(
                    eq(sessions.id, sessionId),
                    eq(sessions.userId, userId) // Security: Only delete own sessions
                )
            )
            .returning({ id: sessions.id });

        if (result.length === 0) {
            const error = new Error('Session not found or already revoked.');
            error.statusCode = 404;
            throw error;
        }

        logger.info(`✅ [Sessions] Revoked session ${sessionId} for user ${userId}`);
        res.status(200).json({ success: true, message: 'Session successfully revoked.' });
    } catch (error) {
        logger.error('❌ [Sessions] Error revoking session:', error);
        next(error);
    }
};

/**
 * Associate device with latest session
 * @route POST /api/sessions/associate-device
 * @note This function updates deviceInfo in the most recent session
 */
export const associateDevice = async (req, res, next) => {
    try {
        const { deviceId } = req.body;
        const { userId } = req.user;

        if (!deviceId) {
            const error = new Error('deviceId is required.');
            error.statusCode = 400;
            throw error;
        }

        // ✅ Find the most recent session for this user
        const latestSession = await db
            .select({ id: sessions.id, deviceInfo: sessions.deviceInfo })
            .from(sessions)
            .where(eq(sessions.userId, userId))
            .orderBy(desc(sessions.createdAt))
            .limit(1);

        if (latestSession.length === 0) {
            const error = new Error('No active session found.');
            error.statusCode = 404;
            throw error;
        }

        // ✅ Update deviceInfo JSONB field with deviceId
        const currentDeviceInfo = latestSession[0].deviceInfo || {};
        const updatedDeviceInfo = {
            ...currentDeviceInfo,
            deviceId,
            associatedAt: new Date().toISOString(),
        };

        await db
            .update(sessions)
            .set({ deviceInfo: updatedDeviceInfo })
            .where(eq(sessions.id, latestSession[0].id));

        logger.info(`✅ [Sessions] Associated device ${deviceId} with session ${latestSession[0].id}`);
        res.status(200).json({ success: true, message: 'Device associated successfully.' });

    } catch (error) {
        logger.error('❌ [Sessions] Error associating device:', error);
        next(error);
    }
};