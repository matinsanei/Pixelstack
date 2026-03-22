// Declare the API service and custom error type.
// We assume 'api' is an instance of a service like Axios, configured with base URL, headers, etc.
import api from '@/services/api'; // Assuming '@/services/api' exports the configured API instance
import { ApiError } from '@/types'; // Assuming '@/types' exports the ApiError interface

/**
 * Interface representing a product review.
 * - id: Unique identifier for the review.
 * - productSlug: The unique identifier (slug) of the product the review is for.
 * - authorName: The name of the person who submitted the review.
 * - comment: The text content of the review.
 * - rating: The numerical rating given to the product (e.g., 1-5).
 * - createdAt: The timestamp when the review was created.
 */
export interface Review {
  id: string;
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
  createdAt: Date; // Use Date object for better type safety
}

/**
 * Interface representing the data payload required to submit a new review.
 * This excludes fields like `id` and `createdAt` which are generated server-side.
 * - productSlug: The unique identifier (slug) of the product to review.
 * - authorName: The name of the reviewer.
 * - comment: The text of the review.
 * - rating: The numerical rating for the product.
 */
export interface ReviewData {
  productSlug: string;
  authorName: string;
  comment: string;
  rating: number;
}

/**
 * Custom error class to encapsulate API-related errors,
 * allowing for richer error handling on the client-side.
 */
export class AppApiError extends Error {
  public readonly response?: any; // The raw response object from the API call
  public readonly status?: number; // The HTTP status code

  constructor(message: string, response?: any) {
    super(message);
    this.name = "AppApiError";
    this.response = response;
    this.status = response?.status;

    // Maintain a stack trace for better debugging (especially in Node.js)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppApiError);
    }
  }
}

/**
 * Fetches reviews for a specific product using its slug.
 *
 * @param productSlug - The slug of the product to retrieve reviews for.
 * @returns A Promise that resolves to an array of `Review` objects.
 * @throws {AppApiError} If the API request fails or returns an error.
 */
export const getReviewsBySlug = async (productSlug: string): Promise<Review[]> => {
  try {
    // Construct the API endpoint URL dynamically.
    const endpoint = `/reviews/product/${encodeURIComponent(productSlug)}`;
    const response = await api.get(endpoint);

    // Assuming the API returns data in a `data` property and it's an array of reviews.
    // We should also validate the structure if possible, or at least type it correctly.
    // For example, ensure `createdAt` is parsed into a Date object if it comes as a string.
    const reviews = response.data.map((review: Review) => ({
      ...review,
      createdAt: new Date(review.createdAt), // Ensure createdAt is a Date object
    }));

    return reviews;
  } catch (error: unknown) {
    // Centralized error handling logic to format API errors consistently.
    const formattedError = formatApiError(error);
    console.error(`Failed to fetch reviews for slug "${productSlug}":`, formattedError);

    // Throw a custom AppApiError to allow upstream handlers to access status and response details.
    throw new AppApiError(
      formattedError.message || "An error occurred while fetching reviews.",
      formattedError.response
    );
  }
};

/**
 * Submits a new review for a product.
 *
 * @param reviewData - An object containing the review details (`ReviewData`).
 * @returns A Promise that resolves to the newly created `Review` object.
 * @throws {AppApiError} If the API request fails or returns an error.
 */
export const submitReview = async (reviewData: ReviewData): Promise<Review> => {
  try {
    const response = await api.post('/reviews', reviewData);

    // Ensure the createdAt field is parsed into a Date object upon successful submission.
    const createdReview: Review = {
      ...response.data,
      createdAt: new Date(response.data.createdAt),
    };

    return createdReview;
  } catch (error: unknown) {
    const formattedError = formatApiError(error);
    console.error("Failed to submit review:", formattedError);

    // Throw a custom AppApiError for consistent error handling.
    throw new AppApiError(
      formattedError.message || "Failed to submit review.",
      formattedError.response
    );
  }
};

/**
 * Helper function to consistently format various error types into a structured ApiError object.
 * This improves error handling by providing a predictable format for messages and responses.
 *
 * @param error - The caught error object, potentially of unknown type.
 * @returns A structured object with a clear message and the original response if available.
 */
const formatApiError = (error: unknown): { message: string; response?: any } => {
  // Handle Axios or similar HTTP client errors
  if (error && typeof error === 'object' && (error as any).isAxiosError) {
    const axiosError = error as any;
    return {
      message: axiosError.response?.data?.message || axiosError.message || "An unexpected API error occurred.",
      response: axiosError.response,
    };
  }
  // Handle standard JavaScript errors
  if (error instanceof Error) {
    return {
      message: error.message,
      response: undefined, // Standard Errors typically don't have an API response attached
    };
  }
  // Handle cases where the error might be a string or a plain object
  if (error && typeof error === 'object' && 'message' in error) {
    return {
      message: String(error.message),
      response: 'response' in error ? (error as any).response : undefined,
    };
  }
  // Fallback for unknown error types
  console.warn("Caught an error of unknown type:", error);
  return { message: "An unknown error occurred.", response: undefined };
};

// Exporting the helper function is optional, but can be useful for testing or internal use.
// export { formatApiError };
