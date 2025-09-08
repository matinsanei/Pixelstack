import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema({
  // آیدی محصول از Saleor یا دیتابیس خودتان
  productId: {
    type: String,
    required: true,
    index: true, // برای جستجوی سریع‌تر نظرات یک محصول
  },
  // آیدی کاربری که نظر را ثبت کرده (اگر کاربر لاگین بوده)
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false, // ممکن است کاربر مهمان نظر بدهد
  },
  authorName: {
    type: String,
    required: [true, 'Author name is required.'],
    trim: true,
  },
  comment: {
    type: String,
    required: [true, 'Comment text is required.'],
    trim: true,
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required.'],
    min: 1,
    max: 5,
  },
  // فیلد کلیدی برای مدیریت نظرات
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  // اطلاعات اضافی برای مسائل امنیتی
  ipAddress: {
    type: String,
  },
  userAgent: {
    type: String,
  },
}, { timestamps: true }); // زمان ثبت و آپدیت خودکار اضافه می‌شود

const Review = mongoose.model('Review', reviewSchema);

export default Review;