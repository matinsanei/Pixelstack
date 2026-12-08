// src/features/reviews/services/review.api.service.ts
import api from '@/services/api';

export interface Review {
  id: string;
  productId: string;        // Saleor global ID
  userId?: string;
  authorName: string;
  comment: string;
  rating: number;
  ipAddress?: string;
  userAgent?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewData {
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
}

export class AppApiError extends Error {
  public readonly response?: any;
  public readonly status?: number;

  constructor(message: string, response?: any) {
    super(message);
    this.name = 'AppApiError';
    this.response = response;
    this.status = response?.status;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppApiError);
    }
  }
}

export const getReviewsBySlug = async (productSlug: string): Promise<Review[]> => {
  try {
    const endpoint = `/api/reviews/product/${encodeURIComponent(productSlug)}`;
    const res = await api.get(endpoint);          // Axios response
    const payload = res.data;                     // { success, data, total, page }
    const reviews: Review[] = payload.data ?? []; // one level deeper: payload.data
    return reviews;
  } catch (error: unknown) {
    const formattedError = formatApiError(error);
    console.error(`Failed to fetch reviews for slug "${productSlug}":`, formattedError);
    throw new AppApiError(
      formattedError.message || 'An error occurred while fetching reviews.',
      formattedError.response,
    );
  }
};

export const submitReview = async (reviewData: ReviewData): Promise<Review> => {
  try {
    const res = await api.post('/api/reviews', reviewData);
    // api.post returns the response inside res.data, which is the Review object itself
    const createdReview: Review = res.data;
    return createdReview;
  } catch (error: unknown) {
    const formattedError = formatApiError(error);
    console.error('Failed to submit review:', formattedError);
    throw new AppApiError(
      formattedError.message || 'Failed to submit review.',
      formattedError.response,
    );
  }
};

const formatApiError = (error: unknown): { message: string; response?: any } => {
  if (error && typeof error === 'object' && (error as any).isAxiosError) {
    const axiosError = error as any;
    return {
      message: axiosError.response?.data?.message || axiosError.message || 'An unexpected API error occurred.',
      response: axiosError.response,
    };
  }
  if (error instanceof Error) {
    return { message: error.message, response: undefined };
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return {
      message: String((error as any).message),
      response: 'response' in error ? (error as any).response : undefined,
    };
  }
  return { message: 'An unknown error occurred.', response: undefined };
};
