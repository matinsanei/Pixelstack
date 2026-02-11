"use client";

import React, { useState, FormEvent } from 'react';
import { submitReview } from '@/services/review.api.service';
import Button from '@/components/ui/Button';

interface StarRatingInputProps {
  rating: number;
  setRating: (rating: number) => void;
}

const StarRatingInput: React.FC<StarRatingInputProps> = ({ rating, setRating }) => (
  <div className="flex flex-row-reverse justify-end gap-1 mb-4">
    {[5, 4, 3, 2, 1].map((star) => (
      <button
        key={star}
        type="button"
        onClick={() => setRating(star)}
        className="text-3xl text-gray-300 transition-all duration-200 hover:scale-125 hover:text-yellow-400"
        style={{ color: star <= rating ? '#FFC107' : '' }}
        aria-label={`Rate ${star} stars`}
      >
        ★
      </button>
    ))}
  </div>
);

interface ReviewFormProps {
  productSlug: string;
  onReviewSubmitted?: () => void;
}

const ReviewForm: React.FC<ReviewFormProps> = ({ productSlug, onReviewSubmitted }) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [authorName, setAuthorName] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (rating === 0 || !comment.trim() || !authorName.trim()) {
          setError('لطفاً تمام فیلدها را به درستی پر کنید.');
          return;
        }
    
        setIsLoading(true);
        setError('');
        setSuccess('');
    
        try {
          await submitReview({ productSlug, authorName, comment, rating });
          setSuccess('نظر شما ثبت شد و پس از تأیید نمایش داده خواهد شد.');
          setRating(0);
          setComment('');
          setAuthorName('');
          if (onReviewSubmitted) onReviewSubmitted();
        } catch (err) { // ✅ اصلاح ۱: حذف تایپ :Error
            // ✅ اصلاح ۲: بررسی نوع خطا قبل از استفاده
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError('یک خطای ناشناخته رخ داد.');
            }
        } finally {
          setIsLoading(false);
        }
      };

  return (
    <div className="mt-8 border-t border-gray-200 pt-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">نظر خود را بنویسید</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="authorName" className="block text-sm font-medium text-gray-700 mb-1">
            نام شما
          </label>
          <input
            type="text"
            id="authorName"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-primary-500 focus:border-primary-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">امتیاز شما</label>
          <StarRatingInput rating={rating} setRating={setRating} />
        </div>
        <div>
          <label htmlFor="comment" className="block text-sm font-medium text-gray-700 mb-1">
            متن نظر
          </label>
          <textarea
            id="comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-primary-500 focus:border-primary-500"
            required
          ></textarea>
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
        {success && <p className="text-sm text-green-600 bg-green-50 p-3 rounded-md">{success}</p>}

        <Button type="submit" variant="primary" disabled={isLoading}>
          {isLoading ? 'در حال ارسال...' : 'ارسال نظر'}
        </Button>
      </form>
    </div>
  );
};

export default ReviewForm;