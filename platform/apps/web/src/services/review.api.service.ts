import api from "./api";
import { ApiError } from "@/types";

/**
 * Represents a product review returned from the API.
 */
export interface Review {
  id: string | number;
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
  createdAt: string;
}

/**
 * Payload used when submitting a new review.
 */
export interface ReviewData {
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
}

/**
 * Fetch all approved reviews for a product using its slug.
 */
export const getReviewsBySlug = async (productSlug: string): Promise<Review[]> => {
  try {
    const response = await api.get(`/reviews/product/${productSlug}`);
    return response.data;
  } catch (error: unknown) {
    const apiError: ApiError =
      error instanceof Error
        ? { message: error.message, response: undefined }
        : {
            message:
              (error as ApiError).response?.data?.message ||
              "Failed to fetch reviews.",
            response: (error as ApiError).response,
          };

    console.error("Failed to fetch reviews:", apiError.message);
    throw new Error(apiError.message);
  }
};

/**
 * Submit a new review for a product.
 */
export const submitReview = async (reviewData: ReviewData): Promise<Review> => {
  try {
    const response = await api.post("/reviews", reviewData);
    return response.data;
  } catch (error: unknown) {
    const apiError: ApiError =
      error instanceof Error
        ? { message: error.message, response: undefined }
        : {
            message:
              (error as ApiError).response?.data?.message ||
              "Failed to submit review.",
            response: (error as ApiError).response,
          };

    console.error("Failed to submit review:", apiError.message);
    throw new Error(apiError.message);
  }
};