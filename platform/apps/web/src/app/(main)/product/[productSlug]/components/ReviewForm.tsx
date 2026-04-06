"use client";

import React, { useState, FormEvent } from "react";
import { submitReview } from "@/features/reviews/services/review.api.service";
import Button from "@/shared/ui/Button";
import { AppIcon } from "@/shared/ui/common/AppIcon";

interface StarRatingInputProps {
  rating: number;
  setRating: (rating: number) => void;
}

/**
 * Star rating selector component.
 * Allows users to choose a rating from 1–5 stars with hover preview.
 */
const StarRatingInput: React.FC<StarRatingInputProps> = ({ rating, setRating }) => {
  const [hovered, setHovered] = useState(0);

  return (
    <div className="flex flex-row-reverse justify-end gap-1">
      {[5, 4, 3, 2, 1].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => setRating(star)}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          className="transition-all duration-150 hover:scale-110"
          aria-label={`Rating ${star} stars`}
        >
          <AppIcon
            icon="Star"
            size={24}
            className={
              star <= (hovered || rating) ? "text-amber-400" : "text-gray-200"
            }
          />
        </button>
      ))}
    </div>
  );
};

interface ReviewFormProps {
  productSlug: string;
  onReviewSubmitted?: () => void;
}

/**
 * Product review submission form.
 *
 * Responsibilities:
 * - Collect reviewer name, rating, and comment
 * - Validate required fields
 * - Submit review to backend API
 * - Display success or error feedback
 */
const ReviewForm: React.FC<ReviewFormProps> = ({ productSlug, onReviewSubmitted }) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>("");
  const [authorName, setAuthorName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  /**
   * Handles review form submission.
   */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (rating === 0 || !comment.trim() || !authorName.trim()) {
      setError("Please complete all required fields.");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccess("");

    try {
      await submitReview({ productSlug, authorName, comment, rating });

      setSuccess("Your review has been submitted and will be visible after moderation.");

      setRating(0);
      setComment("");
      setAuthorName("");

      if (onReviewSubmitted) onReviewSubmitted();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="border-t border-gray-100 pt-8">
      <h3 className="text-lg font-bold text-gray-900 mb-5">
        Write a review
      </h3>

      <form onSubmit={handleSubmit} className="space-y-5 max-w-xl">
        {/* Reviewer name input */}
        <div>
          <label
            htmlFor="authorName"
            className="block text-sm font-medium text-gray-700 mb-1.5"
          >
            Your name
          </label>

          <input
            type="text"
            id="authorName"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Enter your name"
            className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-400 outline-none transition-all placeholder:text-gray-300"
            required
          />
        </div>

        {/* Rating selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Your rating
          </label>
          <StarRatingInput rating={rating} setRating={setRating} />
        </div>

        {/* Review comment */}
        <div>
          <label
            htmlFor="comment"
            className="block text-sm font-medium text-gray-700 mb-1.5"
          >
            Review
          </label>

          <textarea
            id="comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience with this product..."
            className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-400 outline-none transition-all resize-none placeholder:text-gray-300"
            required
          />
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl">
            <AppIcon icon="X" size={16} className="flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Success message */}
        {success && (
          <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 p-3 rounded-xl">
            <AppIcon icon="Check" size={16} className="flex-shrink-0" />
            {success}
          </div>
        )}

        {/* Submit button */}
        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={isLoading}
          disabled={isLoading}
          className="!rounded-xl !px-6"
        >
          Submit Review
        </Button>
      </form>
    </div>
  );
};

export default ReviewForm;
