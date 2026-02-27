// Event model (file: src/models/event.model.js)

import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    index: true, // Index for faster lookups by session
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Assumes your User model is named 'User'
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
  // payload is a flexible object for storing extra event data
  payload: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

// To help prevent duplicate events (optional but useful)
eventSchema.index({ sessionId: 1, eventType: 1, pageUrl: 1, timestamp: 1 });

const Event = mongoose.model('Event', eventSchema);

export default Event;