// src/services/review.service.js
import { db } from '../config/drizzle.js';
import { reviews, users } from '../db/schema.js';
import { eq, desc, and, asc, sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { getSaleorProductIdBySlug } from './reviewProductHelper.js';

/**
 * ثبت یک نظر جدید
 */
export const createReview = async (reviewData, requestInfo) => {
  const { productSlug, userId, authorName, comment, rating } = reviewData;
  const { ipAddress, userAgent } = requestInfo;

  if (!productSlug) {
    const error = new Error('productSlug is required to submit a review.');
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    const error = new Error('Rating must be an integer between 1 and 5.');
    error.statusCode = 400;
    throw error;
  }

  try {
    const saleorProductId = await getSaleorProductIdBySlug(productSlug);

    const [newReview] = await db.insert(reviews).values({
      productId: saleorProductId,
      userId,
      authorName,
      comment,
      rating,
      ipAddress,
      userAgent,
      status: 'pending',
    }).returning();

    logger.info(`New review submitted for product ${saleorProductId} by ${authorName}.`);
    return newReview;
  } catch (error) {
    logger.error(`Error in createReview service: ${error.message}`);
    throw error;
  }
};

/**
 * گرفتن نظرات تایید شده (با شناسه یا اسلاگ)
 */
export const getApprovedReviews = async (productIdOrSlug, limit = 20, offset = 0) => {
  // ابتدا فرض می‌کنیم شناسه Global داده شده
  let query = db.select()
    .from(reviews)
    .where(and(eq(reviews.productId, productIdOrSlug), eq(reviews.status, 'approved')))
    .orderBy(desc(reviews.createdAt))
    .limit(limit)
    .offset(offset);

  let reviewsList = await query;

  // اگر نتیجه‌ای نداشت و ورودی شبیه اسلاگ بود، تبدیل کنیم
  if (reviewsList.length === 0 && !productIdOrSlug.match(/^[A-Za-z0-9+/=]+$/)) {
    try {
      const saleorProductId = await getSaleorProductIdBySlug(productIdOrSlug);
      reviewsList = await db.select()
        .from(reviews)
        .where(and(eq(reviews.productId, saleorProductId), eq(reviews.status, 'approved')))
        .orderBy(desc(reviews.createdAt))
        .limit(limit)
        .offset(offset);
    } catch (e) {
      logger.warn(`Slug lookup failed for "${productIdOrSlug}": ${e.message}`);
    }
  }

  return reviewsList;
};

/**
 * گرفتن نظرات یک کاربر
 */
export const getReviewsByUser = async (userId) => {
  return db.select()
    .from(reviews)
    .where(eq(reviews.userId, userId))
    .orderBy(desc(reviews.createdAt));
};

/**
 * به‌روزرسانی یک نظر (فقط توسط صاحب آن)
 */
export const updateReview = async (reviewId, userId, updateData) => {
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, reviewId));
  if (!existing) {
    const error = new Error('Review not found.');
    error.statusCode = 404;
    throw error;
  }
  if (existing.userId !== userId) {
    const error = new Error('You can only update your own reviews.');
    error.statusCode = 403;
    throw error;
  }

  const setData = {};
  if (updateData.comment) setData.comment = updateData.comment;
  if (updateData.rating) setData.rating = updateData.rating;
  setData.updatedAt = new Date();
  setData.status = 'pending'; // بازگشت به صف بررسی

  const [updated] = await db.update(reviews).set(setData).where(eq(reviews.id, reviewId)).returning();
  return updated;
};

/**
 * حذف یک نظر (توسط کاربر یا ادمین)
 */
export const deleteReview = async (reviewId, userId = null) => {
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, reviewId));
  if (!existing) {
    const error = new Error('Review not found.');
    error.statusCode = 404;
    throw error;
  }

  // اگر userId مشخص شده، یعنی کاربر عادی است و فقط می‌تواند نظر خودش را حذف کند
  if (userId && existing.userId !== userId) {
    const error = new Error('You can only delete your own reviews.');
    error.statusCode = 403;
    throw error;
  }

  await db.delete(reviews).where(eq(reviews.id, reviewId));
  return { message: 'Review successfully deleted.' };
};

/**
 * علامت‌گذاری یک نظر به عنوان مفید (with dedup)
 */
export const markHelpful = async (reviewId, userId) => {
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, reviewId));
  if (!existing) {
    const error = new Error('Review not found.');
    error.statusCode = 404;
    throw error;
  }

  // Dedup: check if this user already marked this review as helpful
  const metadata = existing.metadata || {};
  const helpfulVoters = metadata.helpfulVoters || [];
  if (helpfulVoters.includes(userId)) {
    const error = new Error('You have already marked this review as helpful.');
    error.statusCode = 409;
    throw error;
  }

  // Record the vote and increment counter
  helpfulVoters.push(userId);
  await db.update(reviews)
    .set({
      helpfulCount: sql`COALESCE(helpful_count, 0) + 1`,
      metadata: { ...metadata, helpfulVoters },
    })
    .where(eq(reviews.id, reviewId));

  logger.info(`Review ${reviewId} marked as helpful by user ${userId}.`);
  return { message: 'Marked as helpful.' };
};

/**
 * گرفتن نظرات بر اساس وضعیت (برای پنل ادمین)
 */
export const getReviewsByStatus = async (status) => {
  return db.select({
    id: reviews.id,
    productId: reviews.productId,
    userId: reviews.userId,
    authorName: reviews.authorName,
    comment: reviews.comment,
    rating: reviews.rating,
    status: reviews.status,
    createdAt: reviews.createdAt,
    updatedAt: reviews.updatedAt,
    user: {
      userId: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
    },
  })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(eq(reviews.status, status))         // <-- فیلتر status ورودی
    .orderBy(desc(reviews.createdAt));
};

/**
 * تغییر وضعیت یک نظر توسط ادمین
 */
export const updateReviewStatus = async (reviewId, newStatus) => {
  const validStatuses = ['approved', 'rejected'];
  if (!validStatuses.includes(newStatus)) {
    const error = new Error('Invalid status provided.');
    error.statusCode = 400;
    throw error;
  }

  const [review] = await db.update(reviews)
    .set({ status: newStatus, updatedAt: new Date() })
    .where(eq(reviews.id, reviewId))
    .returning();

  if (!review) {
    const error = new Error('Review not found.');
    error.statusCode = 404;
    throw error;
  }

  logger.info(`Review ${reviewId} status updated to ${newStatus}.`);
  return review;
};



export const getAllReviews = async () => {
  return db.select({
    id: reviews.id,
    productId: reviews.productId,
    userId: reviews.userId,
    authorName: reviews.authorName,
    comment: reviews.comment,
    rating: reviews.rating,
    status: reviews.status,
    createdAt: reviews.createdAt,
    updatedAt: reviews.updatedAt,
    // اطلاعات کاربر (در صورت نیاز)
    user: {
      userId: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
    },
  })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .orderBy(desc(reviews.createdAt));
};