import { db } from '../config/drizzle.js';
import { reviews, users } from '../db/schema.js';
import { eq, desc, and, asc } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';

// تابع کمکی برای گرفتن آیدی محصول از Saleor بر اساس اسلاگ
const getSaleorProductIdBySlug = async (slug) => {
  // لاگ برای دیباگ کردن مقدار ورودی
  logger.info(`[DEBUG] Attempting to find product ID for slug: "${slug}"`);

  // ۱. گارد امنیتی برای چک کردن وجود اسلاگ
  if (!slug) {
    logger.error("[ERROR] getSaleorProductIdBySlug was called with an empty or undefined slug.");
    throw new Error("A product slug must be provided to fetch reviews.");
  }

  const query = `
    query GetProductBySlug($slug: String!) {
      product(slug: $slug, channel: "default-channel") {
        id
      }
    }
  `;

  const variables = { slug }; // متغیرها را در یک آبجکت جدا تعریف می‌کنیم
  const response = await executeGraphQL(query, variables);

  // ۲. مدیریت بهتر خطاهای احتمالی از GraphQL
  if (response.errors || !response.data) {
    logger.error("[ERROR] GraphQL query failed when fetching product by slug.", {
      slug,
      errors: response.errors
    });
    throw new Error("Could not retrieve product information from the server.");
  }

  if (!response.data.product) {
    logger.warn(`[WARN] Product with slug "${slug}" not found in Saleor.`);
    throw new Error(`Product with slug "${slug}" could not be found.`);
  }

  // اگر همه چیز موفق بود، آیدی را برمی‌گردانیم
  return response.data.product.id;
};

/**
 * ثبت یک نظر جدید (حالا با اعتبارسنجی ورودی)
 */
export const createReview = async (reviewData, requestInfo) => {
  const { productSlug, userId, authorName, comment, rating } = reviewData;
  const { ipAddress, userAgent } = requestInfo;

  // ۱. گارد امنیتی: چک می‌کنیم که آیا اسلاگ محصول ارسال شده است یا نه
  if (!productSlug) {
    logger.error('Attempted to create a review without a productSlug.');
    // یک خطای واضح با کد 400 برمی‌گردانیم
    const error = new Error('productSlug is required to submit a review.');
    error.statusCode = 400; // 400 Bad Request
    throw error;
  }

  try {
    // ۲. حالا که مطمئنیم اسلاگ وجود دارد، آیدی را از Saleor می‌گیریم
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
    // اگر خطایی از getSaleorProductIdBySlug یا insert رخ دهد، آن را به کنترلر پاس می‌دهیم
    logger.error(`Error in createReview service: ${error.message}`);
    // برای اینکه خطاهای داخلی به صورت 500 مدیریت شوند، خطا را دوباره پرتاب می‌کنیم
    throw error;
  }
};

/**
 * گرفتن نظرات تایید شده (با productSlug کار می‌کند)
 */
export const getApprovedReviewsByProduct = async (productSlug) => {
  // ۱. گرفتن آیدی دائمی محصول از Saleor
  const saleorProductId = await getSaleorProductIdBySlug(productSlug);

  // ۲. گرفتن نظرات با آیدی دائمی
  return db.select({
    id: reviews.id,
    productId: reviews.productId,
    userId: reviews.userId,
    authorName: reviews.authorName,
    comment: reviews.comment,
    rating: reviews.rating,
    status: reviews.status,
    createdAt: reviews.createdAt,
    updatedAt: reviews.updatedAt
  })
    .from(reviews)
    .where(
      and(
        eq(reviews.productId, saleorProductId),
        eq(reviews.status, 'approved')
      )
    )
    .orderBy(desc(reviews.createdAt));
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
    user: {
      userId: users.id,
      username: users.email, // using email as username fallback
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName
    }
  })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(eq(reviews.status, status))
    .orderBy(asc(reviews.createdAt));
};

/**
 * تغییر وضعیت یک نظر توسط ادمین
 */
export const updateReviewStatus = async (reviewId, newStatus) => {
  const validStatuses = ['approved', 'rejected'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error('Invalid status provided.');
  }

  const [review] = await db.update(reviews)
    .set({ status: newStatus, updatedAt: new Date() })
    .where(eq(reviews.id, reviewId))
    .returning();

  if (!review) throw new Error('Review not found.');

  logger.info(`Review ${reviewId} status updated to ${newStatus}.`);
  return review;
};

/**
 * حذف یک نظر توسط ادمین
 */
export const deleteReview = async (reviewId) => {
  const [result] = await db.delete(reviews)
    .where(eq(reviews.id, reviewId))
    .returning();

  if (!result) throw new Error('Review not found.');
  logger.info(`Review ${reviewId} has been deleted.`);
  return { message: 'Review successfully deleted.' };
};