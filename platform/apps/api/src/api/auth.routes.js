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
    handleClaimUsername,
    handleChangeUsername,
    handleUsernameAvailable,
    handleLogout,
    handleGetUserProfile,
    handleAuthenticationInitiation,
    handleCreateFirstAdmin,
    handleMobileAuthExchange,
} from './auth.controller.js';
import { strictLimiter, codeRequestLimiter } from '../middlewares/rateLimit.middleware.js';
// Update this line:
import { authMiddleware } from '../middlewares/auth.middleware.js'; // now using the originally exported name
import { profileCompletionAuth } from '../middlewares/profileCompletionAuth.middleware.js';
import { handleShopLogin } from './auth-controller/handlers/shop.handlers.js';
const router = express.Router();

router.post('/logout', handleLogout);

// --- Routes with strict rate limiting (login and verification) ---
router.post('/login', strictLimiter, handleLogin);
router.post('/phone/login', strictLimiter, handleLoginWithPhone);
// Tenant-staff login: names the shop explicitly, requires shop_members
// membership with an admin-grade role. See shop.handlers.js.
router.post('/shop/login', strictLimiter, handleShopLogin);
// OTP verify routes rely on the Redis-backed otpVerifyLimiter + authIpLimiter +
// authRateLimit mounted at /auth — the in-memory strictLimiter here is redundant
// AND worker-local, and it made a legit user hit 429 after only a few verifies.
router.post('/phone/magic-code/verify', handleVerifyPhoneOtpAndLogin);
router.get('/magic-link/verify', handleMagicLinkVerify);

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
// External-browser OAuth hand-off: one-time ticket → cookies.
router.post('/mobile/exchange', strictLimiter, handleMobileAuthExchange);

// --- Route for retrieving the user's profile information ---
// Now use the imported `authMiddleware` here.
router.get('/me', authMiddleware, handleGetUserProfile); // the name `protect` was changed to `authMiddleware`

router.post('/initiate', codeRequestLimiter, handleAuthenticationInitiation);

// --- New route for completing the user profile ---
router.post('/complete-profile', profileCompletionAuth, handleCompleteProfile);

// Handle claim for logged-in session users (Google OAuth / password login
// land here with a session but no completion token). Atomic: the UNIQUE
// index decides under race, 409 on TAKEN/ALREADY_CLAIMED.
router.post('/profile/username', authMiddleware, handleClaimUsername);

// Handle CHANGE for users that already own one (settings flow). Same
// atomic guard + 30-day cooldown (429 COOLDOWN) — never silent.
router.patch('/profile/username', authMiddleware, handleChangeUsername);

// Read-only availability probe for live UI validation (debounced client).
// Advisory only — the claim endpoints are authoritative under race.
router.get('/username/available', handleUsernameAvailable);

// --- First admin setup (no auth required, only works when no admin exists) ---
// Strict rate limit: 3 attempts per 15 minutes per IP
router.post('/first-admin', strictLimiter, handleCreateFirstAdmin);








export default router;