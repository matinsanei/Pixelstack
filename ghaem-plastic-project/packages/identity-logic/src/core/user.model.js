// Path: packages/identity-logic/src/models/user.model.js

import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
    deviceId: { type: String, sparse: true },
    ipAddress: { type: String },
    userAgent: { type: String },
    authMethod: { type: String },
    refreshTokenHash: { type: String, required: true, unique: true, sparse: true },
    createdAt: { type: Date, default: Date.now },
    lastUsedAt: { type: Date, default: Date.now }
});

const userSchema = new mongoose.Schema({
    // --- Existing fields ---
    username: { 
      type: String, 
      unique: true, 
      sparse: true,
      trim: true 
    },
    avatarUrl: { 
      type: String, 
      default: '/assets/images/no_image.png' 
    },
    // Object to store personalization settings
    settings: {
      theme: { type: String, default: 'light' },
      language: { type: String, default: 'fa' },
    },
    
    // ✅=========== New field for recommender system ===========✅
    interestProfile: {
      type: Map,
      of: Number, // numeric values to store scores
      // Example: { "category:123": 10, "brand:456": 5, "tag:laptop": 20 }
      default: {}
    },
    // ✅=======================================================✅

    authMethods: {
        google: { googleId: String, email: String, verified: Boolean },
        email: { email: { type: String, unique: true, sparse: true }, verified: Boolean },
        phone: { number: String, verified: Boolean },
        password: { hash: String }
    },
    sessions: [sessionSchema],
    roles: { type: [String], default: ['user'] },
    status: { type: String, enum: ['active', 'inactive', 'locked'], default: 'inactive' },
    external: {
        saleorId: { type: String, required: true },
        saleorEmail: { type: String } 
    }
}, { timestamps: true });

export default mongoose.models.User || mongoose.model('User', userSchema);