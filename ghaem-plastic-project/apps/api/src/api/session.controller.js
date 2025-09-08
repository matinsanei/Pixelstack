// مسیر: apps/api/src/api/session.controller.js

// ✅ ایمپورت مدل User حذف شد
import * as userService from '@ghaem-plastic/identity-logic/core/user.service.js';

export const getActiveSessions = async (req, res, next) => {
    try {
        const { userId, sid: currentSessionId } = req.user;

        // ✅ تمام منطق به سرویس منتقل شد
        const sessionsFromDb = await userService.getActiveSessionsForUser(userId);

        // ✅ کنترلر فقط مسئول آماده‌سازی پاسخ نهایی است
        const sessions = sessionsFromDb.map(s => ({
            id: s._id.toString(),
            ipAddress: s.ipAddress,
            userAgent: s.userAgent,
            lastUsedAt: s.lastUsedAt,
            authMethod: s.authMethod,
            isCurrent: s._id.toString() === currentSessionId,
        }));

        res.status(200).json({ success: true, sessions });
    } catch (error) {
        next(error);
    }
};

export const revokeSession = async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        const { userId } = req.user;

        // ✅ منطق حذف به سرویس منتقل شد
        await userService.revokeUserSession(userId, sessionId);

        res.status(200).json({ success: true, message: 'Session successfully revoked.' });
    } catch (error) {
        next(error);
    }
};

// تابع associateDevice از قبل صحیح بود و نیازی به تغییر ندارد
export const associateDevice = async (req, res, next) => {
    try {
        const { deviceId } = req.body;
        const { userId } = req.user;
        if (!deviceId) {
            throw new Error('deviceId is required.');
        }

        await userService.associateDeviceWithLatestSession(userId, deviceId);
        res.status(200).json({ success: true, message: 'Device associated successfully.' });

    } catch (error) {
        next(error);
    }
};