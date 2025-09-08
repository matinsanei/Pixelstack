import api from './api';
import { ApiError } from '@/types';

// نوع دیتای یک نظر
export interface Review {
  id: string | number;
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
  createdAt: string;
}

// نوع دیتای ارسالی برای ثبت یک نظر جدید
export interface ReviewData {
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
}

/**
 * گرفتن نظرات تأیید شده برای یک محصول بر اساس اسلاگ آن
 */
export const getReviewsBySlug = async (productSlug: string): Promise<Review[]> => {
  try {
    const response = await api.get(`/reviews/product/${productSlug}`);
    return response.data;
  } catch (error: unknown) {
    const apiError: ApiError = error instanceof Error 
      ? { message: error.message, response: undefined } 
      : { message: (error as ApiError).response?.data?.message || 'Failed to fetch reviews.', response: (error as ApiError).response };
    console.error("Failed to fetch reviews:", apiError.message);
    throw new Error(apiError.message);
  }
};

/**
 * ثبت یک نظر جدید برای یک محصول
 */
export const submitReview = async (reviewData: ReviewData): Promise<Review> => {
  try {
    const response = await api.post('/reviews', reviewData);
    return response.data;
  } catch (error: unknown) {
    const apiError: ApiError = error instanceof Error 
      ? { message: error.message, response: undefined } 
      : { message: (error as ApiError).response?.data?.message || 'خطا در ثبت نظر.', response: (error as ApiError).response };
    console.error("Failed to submit review:", apiError.message);
    throw new Error(apiError.message);
  }
};