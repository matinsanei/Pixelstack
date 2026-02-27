import express from 'express';
import rateLimit from 'express-rate-limit';
import * as userController from './user.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = express.Router();

const otpLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // Limit each IP to 5 OTP requests per `window` (here, per hour)
    message: { success: false, message: 'Too many requests, please try again later.' }
});

// 1. Route to fetch the full user profile and settings
router.get('/settings', authMiddleware, userController.getUserSettings);

// 2. Route to update user profile information
router.patch('/settings', authMiddleware, userController.updateUserSettings);

// 3. Routes for sending and verifying SMS OTPs with rate limiting
//    (protected by authentication and rate limiter)
router.post('/phone/send-otp', authMiddleware, otpLimiter, userController.handleSendPhoneVerificationOtp);
router.post('/phone/verify-otp', authMiddleware, otpLimiter, userController.handleVerifyPhoneOtp);



export default router;