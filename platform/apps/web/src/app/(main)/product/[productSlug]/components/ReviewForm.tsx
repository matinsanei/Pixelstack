"use client";

import React, { useState, FormEvent } from 'react';
import { submitReview } from '@/services/review.api.service';
import Button from '@/components/ui/Button';
import { AppIcon } from '@/components/common/AppIcon';

interface StarRatingInputProps {
  rating: number;
  setRating: (rating: number) => void;
}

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
          aria-label={`امتیاز ${star} ستاره`}
        >
          <AppIcon
            icon="Star"
            size={24}
            className={
              star <= (hovered || rating) ? 'text-amber-400' : 'text-gray-200'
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
      setError('لطفاً تمام فیلدها را پر کنید.');
      return;
    }

    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      await submitReview({ productSlug, authorName, comment, rating });
      setSuccess('نظر شما با موفقیت ثبت شد و پس از تأیید نمایش داده خواهد شد.');
      setRating(0);
      setComment('');
      setAuthorName('');
      if (onReviewSubmitted) onReviewSubmitted();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('خطایی رخ داد. لطفاً دوباره تلاش کنید.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="border-t border-gray-100 pt-8">
      <h3 className="text-lg font-bold text-gray-900 mb-5">نظر خود را بنویسید</h3>
      <form onSubmit={handleSubmit} className="space-y-5 max-w-xl">
        {/* Name */}
        <div>
          <label htmlFor="authorName" className="block text-sm font-medium text-gray-700 mb-1.5">
            نام شما
          </label>
          <input
            type="text"
            id="authorName"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="نام خود را وارد کنید"
            className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-400 outline-none transition-all placeholder:text-gray-300"
            required
          />
        </div>

        {/* Rating */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">امتیاز شما</label>
          <StarRatingInput rating={rating} setRating={setRating} />
        </div>

        {/* Comment */}
        <div>
          <label htmlFor="comment" className="block text-sm font-medium text-gray-700 mb-1.5">
            متن نظر
          </label>
          <textarea
            id="comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="تجربه خود از این محصول را بنویسید..."
            className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-400 outline-none transition-all resize-none placeholder:text-gray-300"
            required
          />
        </div>

        {/* Messages */}
        {error && (
          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl">
            <AppIcon icon="X" size={16} className="flex-shrink-0" />
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 p-3 rounded-xl">
            <AppIcon icon="Check" size={16} className="flex-shrink-0" />
            {success}
          </div>
        )}

        {/* Submit */}
        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={isLoading}
          disabled={isLoading}
          className="!rounded-xl !px-6"
        >
          ارسال نظر
        </Button>
      </form>
    </div>
  );
};

export default ReviewForm;
