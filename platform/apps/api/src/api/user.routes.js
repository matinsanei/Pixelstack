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

// ۱. روتی برای گرفتن تمام اطلاعات پروفایل و تنظیمات کاربر
router.get('/settings', authMiddleware, userController.getUserSettings);

// ۲. روتی برای آپدیت کردن اطلاعات
router.patch('/settings', authMiddleware, userController.updateUserSettings);

// ۳. روت‌های ارسال و تایید کد پیامکی با Rate Limit
router.post('/phone/send-otp', authMiddleware, otpLimiter, userController.handleSendPhoneVerificationOtp);
router.post('/phone/verify-otp', authMiddleware, otpLimiter, userController.handleVerifyPhoneOtp);



export default router;