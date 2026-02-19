'use client';

import React, { useState, useCallback } from 'react';
import { AppIcon } from '@/components/common/AppIcon';

interface Review {
  id: string;
  userName: string;
  rating: number;
  date: string;
  comment: string;
  helpful: number;
}

interface CustomerReviewsSliderProps {
  reviews: Review[];
}

const CustomerReviewsSlider: React.FC<CustomerReviewsSliderProps> = React.memo(({ reviews }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  const handlePrev = useCallback(() => {
    setCurrentIndex((prev) => (prev === 0 ? reviews.length - 1 : prev - 1));
  }, [reviews.length]);

  const handleNext = useCallback(() => {
    setCurrentIndex((prev) => (prev === reviews.length - 1 ? 0 : prev + 1));
  }, [reviews.length]);

  if (!reviews || reviews.length === 0) return null;

  const currentReview = reviews[currentIndex];

  return (
    <div className="py-8">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-1 h-6 bg-gray-900 rounded-full" />
          <h2 className="text-lg font-bold text-gray-900">نظرات مشتریان</h2>
        </div>
        {reviews.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="w-8 h-8 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all"
              aria-label="نظر قبلی"
            >
              <AppIcon icon="ChevronRight" size={14} />
            </button>
            <span className="text-xs text-gray-400 min-w-[40px] text-center">
              {currentIndex + 1} / {reviews.length}
            </span>
            <button
              onClick={handleNext}
              className="w-8 h-8 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all"
              aria-label="نظر بعدی"
            >
              <AppIcon icon="ChevronLeft" size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Review Card */}
      <div className="bg-gray-50 rounded-2xl p-6">
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="w-11 h-11 bg-white rounded-full flex items-center justify-center flex-shrink-0 border border-gray-100">
            <span className="text-sm font-bold text-gray-600">
              {currentReview.userName?.charAt(0)?.toUpperCase() || '?'}
            </span>
          </div>

          <div className="flex-1 min-w-0">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <p className="text-sm font-semibold text-gray-900">{currentReview.userName}</p>
                <p className="text-xs text-gray-400 mt-0.5">{currentReview.date}</p>
              </div>
              <div className="flex items-center gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <AppIcon
                    key={i}
                    icon="Star"
                    size={14}
                    className={i < currentReview.rating ? 'text-amber-400' : 'text-gray-200'}
                  />
                ))}
              </div>
            </div>

            {/* Comment */}
            <p className="text-sm text-gray-600 leading-relaxed mb-3">{currentReview.comment}</p>

            {/* Helpful */}
            {currentReview.helpful > 0 && (
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <AppIcon icon="ThumbsUp" size={12} />
                <span>{currentReview.helpful} نفر مفید یافتند</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dots */}
      {reviews.length > 1 && (
        <div className="flex justify-center mt-4 gap-1.5">
          {reviews.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === currentIndex ? 'w-6 bg-gray-900' : 'w-1.5 bg-gray-200'
              }`}
              aria-label={`نمایش نظر ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
});

CustomerReviewsSlider.displayName = 'CustomerReviewsSlider';

export default CustomerReviewsSlider;
