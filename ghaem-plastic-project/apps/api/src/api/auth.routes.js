import express from 'express';
import {
    handleRegister,
    handleLogin,
    handleGoogleAuthRedirect,
    handleGoogleCallback,
    handleRefreshToken,
    handleSendPhoneCode,
    handleRegisterWithPhone,
    handleLoginWithPhone,
    handleVerifyEmail,
    handleMagicLinkRequest,
    handleMagicLinkVerify,
    handleRequestPhoneOtp,
    handleCompleteProfile,
    handleVerifyPhoneOtpAndLogin,
    handleLogout,
    handleGetUserProfile,
    handleAuthenticationInitiation
} from './auth.controller.js';
import { strictLimiter, codeRequestLimiter } from '../middlewares/rateLimit.middleware.js';
// این خط رو تغییر بده:
import { authMiddleware } from '../middlewares/auth.middleware.js'; // حالا از نام اصلی export شده استفاده می‌کنیم
import { profileCompletionAuth } from '../middlewares/profileCompletionAuth.middleware.js';
const router = express.Router();

router.post('/logout', handleLogout);

// --- Routes with strict rate limiting (login and verification) ---
router.post('/login', strictLimiter, handleLogin);
router.post('/phone/login', strictLimiter, handleLoginWithPhone);
router.post('/phone/magic-code/verify', strictLimiter, handleVerifyPhoneOtpAndLogin);
router.get('/magic-link/verify', strictLimiter, handleMagicLinkVerify);

// --- Routes with code request rate limiting (prevent spam) ---
router.post('/phone/send-code', codeRequestLimiter, handleSendPhoneCode);
// router.post('/phone/magic-code/request', codeRequestLimiter, handleRequestPhoneOtp);
// router.post('/magic-link/request', codeRequestLimiter, handleMagicLinkRequest);

// --- Other routes ---
router.post('/register', handleRegister);
router.get('/verify-email', handleVerifyEmail);
router.post('/refresh', handleRefreshToken);
router.get('/google', handleGoogleAuthRedirect);
router.get('/google/callback', handleGoogleCallback);
router.post('/phone/register', handleRegisterWithPhone);

// --- روت برای دریافت اطلاعات پروفایل کاربر ---
// حالا از authMiddleware که ایمپورت کردی استفاده می‌کنیم.
router.get('/me', authMiddleware, handleGetUserProfile); // نام protect به authMiddleware تغییر کرد

router.post('/initiate', codeRequestLimiter, handleAuthenticationInitiation);

// --- روت جدید برای تکمیل پروفایل ---
router.post('/complete-profile', profileCompletionAuth, handleCompleteProfile);








export default router;