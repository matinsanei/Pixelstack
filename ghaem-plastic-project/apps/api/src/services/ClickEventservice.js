import mongoose from 'mongoose';

const clickEventSchema = new mongoose.Schema({
  // ... محتوای اسکیمای ClickEvent بدون تغییر باقی می‌ماند ...
  elementId: { type: String, required: true, index: true },
  pageUrl: { type: String, required: true, index: true },
  eventType: { type: String, required: true, default: 'click' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false, index: true },
  sessionId: { type: String, required: true, index: true },
  relativeX: { type: Number },
  relativeY: { type: Number },
}, {
  timestamps: { createdAt: true, updatedAt: false } 
});

clickEventSchema.index({ pageUrl: 1, elementId: 1 });

export const ClickEvent = mongoose.model('ClickEvent', clickEventSchema);