"use client";

import React, { useState, useEffect } from 'react';
// ✅ مرحله ۲.۱: تایپ Review را از منبع اصلی آن وارد می‌کنیم
import type { Review } from '@/services/review.api.service'; 
import { getReviewsBySlug } from '@/services/review.api.service';
import ReviewForm from './ReviewForm';
import Icon from '@/components/AppIcon';

// ❌ مرحله ۲.۲: این تعریف تکراری و ناقص حذف می‌شود
// interface Review {
//   _id: string;
//   authorName: string;
//   rating: number;
//   comment: string;
// }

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

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-xl font-bold text-gray-800 mb-4">نظرات مشتریان</h3>
        {isLoading ? (
          <p>در حال بارگذاری نظرات...</p>
        ) : reviews.length > 0 ? (
          <div className="space-y-6">
            {reviews.map((review) => (
              <div key={review.id} className="border-b border-gray-200 pb-4">
                <div className="flex items-center mb-2">
                  <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center mr-3">
                    <Icon name="User" size={20} className="text-gray-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">{review.authorName}</p>
                    <div className="flex items-center">
                      {[...Array(5)].map((_, i) => (
                        <Icon
                          key={i}
                          name="Star"
                          size={16}
                          className={i < review.rating ? 'text-yellow-400' : 'text-gray-300'}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-gray-600 leading-relaxed">{review.comment}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 bg-gray-50 p-4 rounded-lg">
            هنوز نظری برای این محصول ثبت نشده است. شما اولین نفر باشید!
          </p>
        )}
      </div>

      <ReviewForm
        productSlug={productSlug}
        onReviewSubmitted={() => setRefreshKey((prevKey) => prevKey + 1)}
      />
    </div>
  );
};

export default Reviews;