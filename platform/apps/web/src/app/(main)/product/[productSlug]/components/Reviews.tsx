"use client";

import React, { useState, useEffect } from "react";
import type { Review } from "@/features/reviews/services/review.api.service";
import { getReviewsBySlug } from "@/features/reviews/services/review.api.service";
import ReviewForm from "./ReviewForm";
import { AppIcon } from "@/shared/ui/common/AppIcon";

interface ReviewsProps {
  productSlug: string;
}

const Reviews: React.FC<ReviewsProps> = ({ productSlug }) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  useEffect(() => {
    if (productSlug) {
      const fetchReviews = async () => {
        setIsLoading(true);
        try {
          const response = await getReviewsBySlug(productSlug);
          setReviews(response || []);
        } catch (error) {
          console.error("Failed to fetch reviews:", error);
          setReviews([]);
        } finally {
          setIsLoading(false);
        }
      };
      fetchReviews();
    } else {
      setIsLoading(false);
      setReviews([]);
    }
  }, [productSlug, refreshKey]);

  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : "0";

  const ratingDistribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
    percent:
      reviews.length > 0
        ? Math.round(
            (reviews.filter((r) => r.rating === star).length / reviews.length) *
              100
          )
        : 0,
  }));

  return (
    <div className="space-y-8">
      {/* Rating Summary */}
      {!isLoading && reviews.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-8 p-6 bg-gray-50 rounded-2xl">
          {/* Average Score */}
          <div className="flex flex-col items-center justify-center min-w-[120px]">
            <span className="text-5xl font-extrabold text-gray-900">
              {averageRating}
            </span>

            <div className="flex items-center gap-0.5 mt-2">
              {[...Array(5)].map((_, i) => (
                <AppIcon
                  key={i}
                  icon="Star"
                  size={16}
                  className={
                    i < Math.round(Number(averageRating))
                      ? "text-amber-400"
                      : "text-gray-200"
                  }
                />
              ))}
            </div>

            <span className="text-xs text-gray-500 mt-1.5">
              Based on {reviews.length} reviews
            </span>
          </div>

          {/* Rating Distribution */}
          <div className="flex-1 space-y-2">
            {ratingDistribution.map(({ star, count, percent }) => (
              <div key={star} className="flex items-center gap-3">
                <span className="text-xs font-medium text-gray-500 w-4 text-center">
                  {star}
                </span>

                <AppIcon icon="Star" size={12} className="text-amber-400" />

                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <span className="text-xs text-gray-400 w-8 text-left">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reviews List */}
      <div>
        <h3 className="text-lg font-bold text-gray-900 mb-5">
          Customer Reviews
        </h3>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse flex gap-4 p-4">
                <div className="w-10 h-10 bg-gray-100 rounded-full flex-shrink-0" />

                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-100 rounded w-24" />
                  <div className="h-3 bg-gray-100 rounded w-full" />
                  <div className="h-3 bg-gray-100 rounded w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : reviews.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {reviews.map((review) => (
              <div key={review.id} className="py-5 first:pt-0">
                <div className="flex items-start gap-3.5">
                  {/* Avatar */}
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-gray-500">
                      {review.authorName?.charAt(0)?.toUpperCase() || "?"}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Name & Rating */}
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-semibold text-gray-900">
                        {review.authorName}
                      </span>

                      <div className="flex items-center gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <AppIcon
                            key={i}
                            icon="Star"
                            size={13}
                            className={
                              i < review.rating
                                ? "text-amber-400"
                                : "text-gray-200"
                            }
                          />
                        ))}
                      </div>
                    </div>

                    {/* Comment */}
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {review.comment}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 bg-gray-50 rounded-2xl">
            <AppIcon
              icon="MessageSquare"
              size={32}
              className="text-gray-300 mx-auto mb-3"
            />

            <p className="text-sm text-gray-500 mb-1">
              No reviews have been submitted yet
            </p>

            <p className="text-xs text-gray-400">
              Be the first to leave a review
            </p>
          </div>
        )}
      </div>

      {/* Review Form */}
      <ReviewForm
        productSlug={productSlug}
        onReviewSubmitted={() => setRefreshKey((prev) => prev + 1)}
      />
    </div>
  );
};

export default Reviews;