import express from 'express';
import rateLimit from 'express-rate-limit';
import * as userController from './user.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = express.Router();

const otpLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: { success: false, message: 'Too many requests, please try again later.' },
    validate: { trustProxy: false },
});

// 1. Route to fetch the full user profile and settings
router.get('/settings', authMiddleware, userController.getUserSettings);

// 2. Route to update user profile information
router.patch('/settings', authMiddleware, userController.updateUserSettings);

// 3. Routes for sending and verifying SMS OTPs with rate limiting
//    (protected by authentication and rate limiter)
router.post('/phone/send-otp', authMiddleware, otpLimiter, userController.handleSendPhoneVerificationOtp);
router.post('/phone/verify-otp', authMiddleware, otpLimiter, userController.handleVerifyPhoneOtp);

// 4. Account security flows — password / email / phone changes.
//    Email & phone changes are two-step (send-code → verify) so a new contact
//    channel is always proven owned before it is committed. Password changes
//    revoke every other session. All write paths are transactional and rely on
//    the unique indexes (not client-side checks) as the final race guard.
router.post('/password/send-code', authMiddleware, otpLimiter, userController.handleSendPasswordRecoveryCode);
router.post('/password', authMiddleware, otpLimiter, userController.handleChangePassword);
router.post('/email/send-code', authMiddleware, otpLimiter, userController.handleSendEmailChangeCode);
router.post('/email/verify', authMiddleware, otpLimiter, userController.handleVerifyEmailChange);
router.post('/secondary-email/send-code', authMiddleware, otpLimiter, userController.handleSendSecondaryEmailCode);
router.post('/secondary-email/verify', authMiddleware, otpLimiter, userController.handleVerifySecondaryEmail);
router.post('/phone/send-code', authMiddleware, otpLimiter, userController.handleSendPhoneChangeCode);
router.post('/phone/verify', authMiddleware, otpLimiter, userController.handleVerifyPhoneChange);

// 5. GDPR / account lifecycle
router.get('/data-export', authMiddleware, userController.exportUserData);
router.delete('/delete-account', authMiddleware, userController.deleteOwnAccount);



export default router;
