import Review from '@ghaem-plastic/identity-logic/core/Review.model.js';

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

  // ==================== شروع تغییرات ====================
  // ۱. گارد امنیتی: چک می‌کنیم که آیا اسلاگ محصول ارسال شده است یا نه
  if (!productSlug) {
    logger.error('Attempted to create a review without a productSlug.');
    // یک خطای واضح با کد 400 برمی‌گردانیم
    const error = new Error('productSlug is required to submit a review.');
    error.statusCode = 400; // 400 Bad Request
    throw error;
  }
  // ==================== پایان تغییرات ====================

  try {
    // ۲. حالا که مطمئنیم اسلاگ وجود دارد، آیدی را از Saleor می‌گیریم
    const saleorProductId = await getSaleorProductIdBySlug(productSlug);

    const newReview = new Review({
      productId: saleorProductId,
      userId,
      authorName,
      comment,
      rating,
      ipAddress,
      userAgent,
      status: 'pending',
    });

    await newReview.save();
    logger.info(`New review submitted for product ${saleorProductId} by ${authorName}.`);
    return newReview;

  } catch (error) {
    // اگر خطایی از getSaleorProductIdBySlug یا save رخ دهد، آن را به کنترلر پاس می‌دهیم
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
  return Review.find({ productId: saleorProductId, status: 'approved' })
    .sort({ createdAt: -1 })
    .select('-ipAddress -userAgent');
};

/**
 * گرفتن نظرات بر اساس وضعیت (برای پنل ادمین)
 */
export const getReviewsByStatus = async (status) => {
  return Review.find({ status })
    .sort({ createdAt: 'asc' })
    .populate('userId', 'username email');
};

/**
 * تغییر وضعیت یک نظر توسط ادمین
 */
export const updateReviewStatus = async (reviewId, newStatus) => {
  const validStatuses = ['approved', 'rejected'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error('Invalid status provided.');
  }

  const review = await Review.findByIdAndUpdate(
    reviewId,
    { status: newStatus },
    { new: true }
  );

  if (!review) throw new Error('Review not found.');
  
  logger.info(`Review ${reviewId} status updated to ${newStatus}.`);
  return review;
};

/**
 * حذف یک نظر توسط ادمین
 */
export const deleteReview = async (reviewId) => {
    const result = await Review.findByIdAndDelete(reviewId);
    if (!result) throw new Error('Review not found.');
    logger.info(`Review ${reviewId} has been deleted.`);
    return { message: 'Review successfully deleted.' };
};