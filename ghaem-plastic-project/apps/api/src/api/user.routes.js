import express from 'express';
import * as userController from './user.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = express.Router();

// ۱. روتی برای گرفتن تمام اطلاعات پروفایل و تنظیمات کاربر
router.get('/settings', authMiddleware, userController.getUserSettings);

// ۲. روتی برای آپدیت کردن اطلاعات
router.patch('/settings', authMiddleware, userController.updateUserSettings);

router.post('/phone/send-otp', authMiddleware, userController.handleSendPhoneVerificationOtp);
router.post('/phone/verify-otp', authMiddleware, userController.handleVerifyPhoneOtp);



export default router;