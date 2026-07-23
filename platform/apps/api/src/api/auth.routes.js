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
    handleVerifyPhoneOtpAndLogin,
    handleCompleteProfile,
    handleLogout,
    handleGetUserProfile,
    handleAuthenticationInitiation,
    handleCreateFirstAdmin,
} from './auth.controller.js';
import { strictLimiter, codeRequestLimiter } from '../middlewares/rateLimit.middleware.js';
// Update this line:
import { authMiddleware } from '../middlewares/auth.middleware.js'; // now using the originally exported name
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
router.post('/verify-email', handleVerifyEmail);
router.post('/refresh', handleRefreshToken);
router.get('/google', handleGoogleAuthRedirect);
router.get('/google/callback', handleGoogleCallback);
router.post('/phone/register', handleRegisterWithPhone);

// --- Route for retrieving the user's profile information ---
// Now use the imported `authMiddleware` here.
router.get('/me', authMiddleware, handleGetUserProfile); // the name `protect` was changed to `authMiddleware`

router.post('/initiate', codeRequestLimiter, handleAuthenticationInitiation);

// --- New route for completing the user profile ---
router.post('/complete-profile', profileCompletionAuth, handleCompleteProfile);

// --- First admin setup (no auth required, only works when no admin exists) ---
// Strict rate limit: 3 attempts per 15 minutes per IP
router.post('/first-admin', strictLimiter, handleCreateFirstAdmin);








export default router;