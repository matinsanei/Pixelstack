// مسیر: packages/identity-logic/src/core/recommendation.service.js

import User from './user.model.js';
import { logger } from '../utils/logger.js';
// ⚠️ نکته مهم: شما باید مدل Product خود را اینجا ایمپورت کنید
// import Product from '../../e-commerce-logic/src/models/product.model.js'; // مسیر فرضی

/**
 * بر اساس رویدادهای کاربر، پروفایل علاقه‌مندی او را آپدیت می‌کند.
 * @param {string} userId - شناسه‌ی کاربر
 * @param {Array<object>} events - آرایه‌ای از رویدادهای ثبت شده
 */
export const updateUserInterestProfile = async (userId, events) => {
  if (!userId || !events || events.length === 0) {
    return;
  }
  const user = await User.findById(userId);
  if (!user) {
    logger.warn(`[InterestProfile] User with ID ${userId} not found.`);
    return;
  }
  const scoreChanges = {};
  for (const event of events) {
    if (event.eventType === 'page_view' && event.pageUrl.includes('/product/')) {
      const key = 'interest:product_view';
      scoreChanges[key] = (scoreChanges[key] || 0) + 1;
    }
    if (event.eventType === 'click' && event.payload?.elementId === 'add-to-cart-button') {
      const key = 'interest:add_to_cart';
      scoreChanges[key] = (scoreChanges[key] || 0) + 5;
    }
  }
  if (Object.keys(scoreChanges).length > 0) {
    logger.info(`[InterestProfile] Updating profile for user ${userId} with changes:`, scoreChanges);
    for (const key in scoreChanges) {
      const currentScore = user.interestProfile.get(key) || 0;
      user.interestProfile.set(key, currentScore + scoreChanges[key]);
    }
    await user.save();
  }
};


/**
 * ✅ آپدیت شد: این تابع دیگر محصول برنمی‌گرداند، بلکه یک "برنامه پیشنهاد" برمی‌گرداند
 * @param {string} userId - شناسه‌ی کاربر
 * @returns {object} - یک آبجکت شامل نوع پیشنهاد
 */
export const getSuggestionsForUser = async (userId) => {
    const user = await User.findById(userId).lean();
    if (!user || !user.interestProfile) {
      logger.warn(`[Suggestions] No interest profile for user ${userId}. Recommending 'newest_products'.`);
      return { type: 'newest_products' };
    }
  
    const sortedInterests = Object.entries(user.interestProfile)
      .sort(([, scoreA], [, scoreB]) => scoreB - scoreA);
  
    if (sortedInterests.length === 0) {
      logger.info(`[Suggestions] Interest profile is empty for user ${userId}. Recommending 'newest_products'.`);
      return { type: 'newest_products' };
    }
  
    const topInterestKey = sortedInterests[0][0];
    logger.info(`[Suggestions] Top interest for user ${userId} is "${topInterestKey}"`);
  
    // در آینده اینجا منطق‌های پیچیده‌تری اضافه می‌شود
    // فعلاً اگر کاربر فعال بوده، جدیدترین‌ها را به او نشان می‌دهیم
    if (topInterestKey === 'interest:add_to_cart' || topInterestKey === 'interest:product_view') {
      return { type: 'newest_products' };
    }
    
    // حالت پیش‌فرض
    return { type: 'newest_products' };
  };