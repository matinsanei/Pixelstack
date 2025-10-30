/**
 * Authentication Routes with Validation
 * Refactored to use Clean Architecture
 */

import express from 'express';
import * as authController from '../api/auth.controller.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  emailVerificationSchema,
  phoneLoginSchema,
  otpVerificationSchema,
  passwordResetRequestSchema,
  passwordResetSchema
} from '../validators/auth.validators.js';

const router = express.Router();

// Email & Password Authentication
router.post('/register', 
  validateBody(registerSchema), 
  authController.handleRegister
);

router.post('/login', 
  validateBody(loginSchema), 
  authController.handleLogin
);

router.post('/logout', 
  authController.handleLogout
);

router.post('/refresh', 
  validateBody(refreshTokenSchema), 
  authController.handleRefreshToken
);

// Email Verification
router.post('/verify-email', 
  validateBody(emailVerificationSchema), 
  authController.handleVerifyEmail
);

router.post('/resend-verification', 
  validateBody({ email: z.string().email() }), 
  authController.handleResendVerification
);

// Password Reset
router.post('/forgot-password', 
  validateBody(passwordResetRequestSchema), 
  authController.handleForgotPassword
);

router.post('/reset-password', 
  validateBody(passwordResetSchema), 
  authController.handleResetPassword
);

// Phone Authentication
router.post('/phone/request-otp', 
  validateBody(phoneLoginSchema), 
  authController.handlePhoneOTPRequest
);

router.post('/phone/verify-otp', 
  validateBody(otpVerificationSchema), 
  authController.handlePhoneOTPVerify
);

// OAuth
router.get('/google', 
  authController.handleGoogleAuthRedirect
);

router.get('/google/callback', 
  authController.handleGoogleCallback
);

// Magic Link
router.post('/magic-link/request', 
  validateBody({ email: z.string().email() }), 
  authController.handleMagicLinkRequest
);

router.get('/magic-link/verify', 
  authController.handleMagicLinkVerify
);

export default router;
