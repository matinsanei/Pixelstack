// مسیر: src/services/dashboard.service.ts

import api from './api'; // کلاینت Axios شما
import type { DashboardData, Profile, Session } from '@/types';

// Simple logger utility
const logger = {
  info: (message: string, ...args: unknown[]) => console.log(message, ...args),
  success: (message: string, ...args: unknown[]) => console.log('✅', message, ...args),
  error: (message: string, ...args: unknown[]) => console.error('❌', message, ...args),
};

/**
 * داده‌های مورد نیاز برای صفحه داشبورد را از اندپوینت‌های مختلف واکشی می‌کند.
 * @param userId - شناسه کاربری برای لاگینگ
 * @param accessToken - توکن دسترسی برای احراز هویت درخواست‌ها
 * @returns آبجکتی شامل پروفایل و نشست‌های کاربر، یا null در صورت بروز خطای اساسی.
 */
export async function fetchDashboardData(
  userId: string,
  accessToken: string
): Promise<DashboardData | null> {
  const uniqueRequestId = crypto.randomUUID();
  logger.info(`[DashboardService:${uniqueRequestId}]: Starting to fetch data for user ${userId}.`);

  // ✅ ۱. هدر احراز هویت را یک بار تعریف می‌کنیم تا در تمام درخواست‌ها استفاده شود.
  const authHeader = {
    headers: { Authorization: `Bearer ${accessToken}` },
  };

  try {
    // ✅ ۲. استفاده از Promise.allSettled برای ارسال موازی درخواست‌ها
    // این متد منتظر می‌ماند تا تمام پرامیس‌ها تمام شوند، حتی اگر برخی از آنها با خطا مواجه شوند.
    const results = await Promise.allSettled([
      api.get<{ profile: Profile }>('/users/me/profile', authHeader), // اندپوینت فرضی برای پروفایل
      api.get<{ sessions: Session[] }>('/sessions/me', authHeader)     // اندپوینت فرضی برای نشست‌ها
    ]);

    // ✅ ۳. پردازش نتایج هر درخواست به صورت جداگانه
    let profile: Profile | null = null;
    let sessions: Session[] = [];

    // پردازش نتیجه درخواست پروفایل
    if (results[0].status === 'fulfilled') {
      profile = results[0].value.data.profile;
      logger.success(`[DashboardService:${uniqueRequestId}]: Successfully fetched profile data.`);
    } else {
      logger.error(`[DashboardService:${uniqueRequestId}]: Failed to fetch profile data.`, results[0].reason);
    }

    // پردازش نتیجه درخواست نشست‌ها
    if (results[1].status === 'fulfilled') {
      sessions = results[1].value.data.sessions;
      logger.success(`[DashboardService:${uniqueRequestId}]: Successfully fetched ${sessions.length} sessions.`);
    } else {
      logger.error(`[DashboardService:${uniqueRequestId}]: Failed to fetch sessions data.`, results[1].reason);
    }
    
    // ✅ ۴. تجمیع نتایج در یک آبجکت واحد و بازگرداندن آن
    const dashboardData: DashboardData = {
      profile,
      sessions,
    };

    logger.info(`[DashboardService:${uniqueRequestId}]: Finished fetching data.`);
    return dashboardData;

  } catch (error) {
    // این خطا فقط در صورتی رخ می‌دهد که مشکلی اساسی و پیش‌بینی‌نشده وجود داشته باشد.
    logger.error(`[DashboardService:${uniqueRequestId}]: A critical unexpected error occurred.`, error);
    return null;
  }
}