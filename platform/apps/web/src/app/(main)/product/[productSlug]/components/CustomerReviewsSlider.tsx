import React, { useState, useCallback } from 'react';
import Icon from '@/components/AppIcon';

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

  if (!reviews || reviews.length === 0) {
    return null;
  }

  const currentReview = reviews[currentIndex];

  return (
    <div className="py-6">
      <h2 className="text-lg font-bold text-gray-900 mb-4">نظرات مشتریان</h2>
      <div className="relative bg-white rounded-xl shadow-md p-6">
        {/* Review Card */}
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center mb-2">
            {[...Array(5)].map((_, i) => (
              <Icon
                key={i}
                name={i < currentReview.rating ? "Star" : "StarOutline"}
                size={20}
                className={i < currentReview.rating ? "text-yellow-400" : "text-gray-300"}
              />
            ))}
          </div>
          <p className="text-gray-600 text-sm mb-2">{currentReview.comment}</p>
          <p className="text-gray-800 font-medium">{currentReview.userName}</p>
          <p className="text-gray-500 text-xs">{currentReview.date}</p>
          <p className="text-gray-500 text-xs mt-1">
            {currentReview.helpful} نفر این نظر را مفید یافتند
          </p>
        </div>

        {/* Navigation Arrows */}
        {reviews.length > 1 && (
          <div className="flex justify-between mt-4">
            <button
              onClick={handlePrev}
              className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
              aria-label="نظریه قبلی"
            >
              <Icon name="ChevronRight" size={20} className="text-gray-600" />
            </button>
            <button
              onClick={handleNext}
              className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
              aria-label="نظریه بعدی"
            >
              <Icon name="ChevronLeft" size={20} className="text-gray-600" />
            </button>
          </div>
        )}

        {/* Dots for navigation */}
        {reviews.length > 1 && (
          <div className="flex justify-center mt-4 space-x-2">
            {reviews.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`w-2 h-2 rounded-full ${
                  index === currentIndex ? 'bg-gray-800' : 'bg-gray-300'
                }`}
                aria-label={`نمایش نظر ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

CustomerReviewsSlider.displayName = 'CustomerReviewsSlider';

export default CustomerReviewsSlider;