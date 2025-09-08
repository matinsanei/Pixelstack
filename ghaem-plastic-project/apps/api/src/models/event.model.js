// src/models/event.model.js

import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    index: true, // برای جستجوی سریع‌تر بر اساس سشن، ایندکس می‌سازیم
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // فرض می‌کنیم مدل User شما به این نام است
    default: null,
  },
  eventType: {
    type: String,
    required: true,
    enum: ['click', 'page_view', 'scroll_depth', 'form_submission'], // فقط این مقادیر مجاز هستن
  },
  pageUrl: {
    type: String,
    required: true,
  },
  // payload یک آبجکت انعطاف‌پذیر برای ذخیره داده‌های اضافی هر رویداد است
  payload: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

// برای جلوگیری از ثبت رویدادهای تکراری (اختیاری ولی بسیار مفید)
eventSchema.index({ sessionId: 1, eventType: 1, pageUrl: 1, timestamp: 1 });

const Event = mongoose.model('Event', eventSchema);

export default Event;