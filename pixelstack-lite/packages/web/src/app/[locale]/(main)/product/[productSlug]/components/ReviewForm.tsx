"use client";

import React, { useState, FormEvent } from "react";
import { useTranslations } from "next-intl";
import { submitReview } from "@/features/reviews/services/review.api.service";
import Button from "@/shared/ui/Button";
import { AppIcon } from "@/shared/ui/common/AppIcon";

interface StarRatingInputProps {
  rating: number;
  setRating: (rating: number) => void;
}

/**
 * Star rating selector component – Enterprise theme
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
          className="transition-all duration-150 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500/50 rounded-full"
          aria-label={`Rating ${star} stars`}
        >
          <AppIcon
            icon="Star"
            size={24}
            className={
              star <= (hovered || rating)
                ? "text-amber-400 dark:text-amber-300"
                : "text-gray-200 dark:text-white/20"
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
 * Review submission form – Enterprise grade with full dark/light mode support.
 */
const ReviewForm: React.FC<ReviewFormProps> = ({ productSlug, onReviewSubmitted }) => {
  const t = useTranslations("product");
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>("");
  const [authorName, setAuthorName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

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
    <div className="border-t border-gray-200 dark:border-white/10 pt-8">
      <h3 className="text-lg font-bold text-gray-900 dark:text-[#E6E6E6] mb-5">
        Write a review
      </h3>

      <form onSubmit={handleSubmit} className="space-y-5 max-w-xl">
        {/* Reviewer name input */}
        <div>
          <label
            htmlFor="authorName"
            className="block text-sm font-medium text-gray-700 dark:text-[#BDBDBD] mb-1.5"
          >
            Your name
          </label>
          <input
            type="text"
            id="authorName"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder={t('enterName')}
            className="w-full px-4 py-2.5 text-sm bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-[#E6E6E6] placeholder:text-gray-400 dark:placeholder:text-[#6B7280] focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 dark:focus:border-purple-500 outline-none transition-all"
            required
          />
        </div>

        {/* Rating selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-[#BDBDBD] mb-1.5">
            Your rating
          </label>
          <StarRatingInput rating={rating} setRating={setRating} />
        </div>

        {/* Review comment */}
        <div>
          <label
            htmlFor="comment"
            className="block text-sm font-medium text-gray-700 dark:text-[#BDBDBD] mb-1.5"
          >
            Review
          </label>
          <textarea
            id="comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('shareExperience')}
            className="w-full px-4 py-2.5 text-sm bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-[#E6E6E6] placeholder:text-gray-400 dark:placeholder:text-[#6B7280] focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 dark:focus:border-purple-500 outline-none transition-all resize-none"
            required
          />
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-center gap-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 p-3 rounded-xl">
            <AppIcon icon="X" size={16} className="flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Success message */}
        {success && (
          <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 p-3 rounded-xl">
            <AppIcon icon="Check" size={16} className="flex-shrink-0" />
            {success}
          </div>
        )}

        {/* Submit button – Enterprise solid purple with hover effect */}
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] rounded-xl transition-all duration-200 shadow-md shadow-purple-600/20 dark:shadow-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Submitting...</span>
            </>
          ) : (
            "Submit Review"
          )}
        </button>
      </form>
    </div>
  );
};

export default ReviewForm;